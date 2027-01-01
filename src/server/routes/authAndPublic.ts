import { Router } from 'express';
import crypto from 'node:crypto';
import { getDb, uuid } from '../db.ts';
import { withTransaction } from '../database.ts';
import {
  clearFailedLoginAttempts,
  consumeMfaRecoveryCode,
  decryptMfaSecret,
  encryptMfaSecret,
  generateMfaRecoveryCodes,
  generateSecureToken,
  generateTotpSecret,
  hashPassword,
  hashToken,
  isAccountLocked,
  issueSessionToken,
  isValidEmail,
  loadAuthUserById,
  PRIVILEGED_OFFICER_ROLES,
  rateLimit,
  recordAuditLog,
  recordFailedLoginAttempt,
  recordSecurityEvent,
  requireAuth,
  requireAuthAllowUnverified,
  revokeAllUserSessions,
  rotateUserSession,
  sanitizeText,
  verifyPassword,
  verifyTotpCode,
  type AuthedRequest,
} from '../security.ts';
import {
  buildInstitutionalEmailHtml,
  dispatchInstitutionalEmail,
  getIntegrationStatus,
} from '../integrations.ts';
import type { RoleCode } from '../../shared/types.ts';

export const authAndPublicRouter = Router();

// ----------------------------------------------------------------------------
// PUBLIC INSTITUTIONAL DATA (Approved public records only — zero private PII)
// ----------------------------------------------------------------------------

authAndPublicRouter.get('/public/overview', (_req, res) => {
  try {
    const db = getDb();
    const settingsRows = db
      .prepare(`SELECT setting_key, setting_value FROM institutional_settings`)
      .all() as Array<{ setting_key: string; setting_value: string }>;
    const settings = Object.fromEntries(settingsRows.map((r) => [r.setting_key, r.setting_value]));

    const announcements = db
      .prepare(
        `SELECT id, title, category, summary, body, event_date, event_location, published_at, created_at
         FROM announcements
         WHERE is_public = 1
         ORDER BY COALESCE(event_date, published_at, created_at) DESC
         LIMIT 25`
      )
      .all();

    const committees = db
      .prepare(
        `SELECT id, code, name, mandate, chairperson_name, meeting_schedule
         FROM committees WHERE is_active = 1 ORDER BY name ASC`
      )
      .all();

    const trustees = db
      .prepare(
        `SELECT t.id, t.seat_number, t.full_name, t.officer_title, t.stagger_class, t.status,
                bt.term_label, bt.start_date, bt.end_date
         FROM trustees t
         LEFT JOIN board_terms bt ON bt.id = t.term_id
         WHERE t.status IN ('ACTIVE', 'VACANT')
         ORDER BY t.seat_number ASC`
      )
      .all();

    const programs = db
      .prepare(
        `SELECT p.id, p.title, p.program_area, p.description, p.objectives, p.implementation_schedule,
                p.status, c.name AS committee_name
         FROM programs p
         LEFT JOIN committees c ON c.id = p.committee_id
         WHERE p.is_public = 1
         ORDER BY p.created_at DESC`
      )
      .all();

    const partnerships = db
      .prepare(
        `SELECT id, organization_name, partner_type, scope_summary, status
         FROM partnerships WHERE is_public = 1 ORDER BY created_at DESC`
      )
      .all();

    const branches = db
      .prepare(`SELECT id, name, progenitor_name, region_origin, description FROM family_branches ORDER BY name ASC`)
      .all();

    const publicStats = {
      publishedPublicAncestors: (
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM ancestors WHERE is_published = 1 AND visibility = 'PUBLIC' AND is_living = 0`)
          .get() as { cnt: number }
      ).cnt,
      publishedPublicArchiveItems: (
        db
          .prepare(`SELECT COUNT(*) AS cnt FROM heritage_records WHERE is_published = 1 AND classification = 'PUBLIC'`)
          .get() as { cnt: number }
      ).cnt,
      activeCommittees: committees.length,
      publicPrograms: programs.length,
      activeTrustees: (
        db.prepare(`SELECT COUNT(*) AS cnt FROM trustees WHERE status = 'ACTIVE'`).get() as { cnt: number }
      ).cnt,
    };

    res.json({
      settings,
      announcements,
      committees,
      trustees,
      programs,
      partnerships,
      branches,
      publicStats,
      integrations: getIntegrationStatus(),
    });
  } catch (err) {
    console.error('Public overview error:', err);
    res.status(500).json({ error: 'Unable to load public institutional overview.' });
  }
});

authAndPublicRouter.post('/public/contact', rateLimit('public-contact', 10, 60_000), (req, res) => {
  try {
    const senderName = sanitizeText(req.body?.senderName, 140);
    const senderEmail = sanitizeText(req.body?.senderEmail, 254).toLowerCase();
    const subject = sanitizeText(req.body?.subject, 200);
    const message = sanitizeText(req.body?.message, 3000);
    const privacyAcknowledged = Boolean(req.body?.privacyAcknowledged);

    if (!senderName || !isValidEmail(senderEmail) || !subject || !message) {
      res.status(400).json({ error: 'Please provide your full name, valid email address, subject, and message.' });
      return;
    }
    if (!privacyAcknowledged) {
      res.status(400).json({ error: 'Please acknowledge the Republic Act 10173 Privacy Notice before submitting.' });
      return;
    }

    const db = getDb();
    const id = uuid();
    db.prepare(
      `INSERT INTO contact_inquiries (id, sender_name, sender_email, subject, message, privacy_acknowledged)
       VALUES (?, ?, ?, ?, ?, 1)`
    ).run(id, senderName, senderEmail, subject, message);

    recordAuditLog(null, senderEmail, 'CONTACT_INQUIRY_SUBMITTED', 'contact_inquiries', id, `Subject: ${subject}`, req.ip || null);
    res.status(201).json({ id, message: 'Your inquiry has been recorded by the PPLA Secretariat.' });
  } catch (err) {
    console.error('Contact inquiry error:', err);
    res.status(500).json({ error: 'Unable to submit inquiry at this time.' });
  }
});

// ----------------------------------------------------------------------------
// AUTHENTICATION, ATOMIC ONE-TIME BOOTSTRAP, EMAIL VERIFICATION, RESET & MFA
// ----------------------------------------------------------------------------

authAndPublicRouter.get('/auth/bootstrap-status', (_req, res) => {
  const status = getIntegrationStatus();
  res.json({
    bootstrapRequired: status.bootstrapRequired,
    adminPasscodeConfigured: status.adminPasscodeConfigured,
  });
});

authAndPublicRouter.post('/auth/bootstrap', rateLimit('auth-bootstrap', 5, 60_000), (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const firstName = sanitizeText(req.body?.firstName, 100);
    const lastName = sanitizeText(req.body?.lastName, 100);

    if (!isValidEmail(email) || password.length < 10 || !firstName || !lastName) {
      res.status(400).json({
        error: 'Provide a valid email, full name, and a strong password (minimum 10 characters).',
      });
      return;
    }

    const configuredPasscode = (process.env.PPLA_ADMIN_PASSCODE || '').trim();
    if (process.env.NODE_ENV === 'production' && configuredPasscode.length < 12) {
      res.status(503).json({
        error: 'PPLA_ADMIN_PASSCODE (minimum 12 characters) must be configured in production before initial commissioning.',
      });
      return;
    }

    if (configuredPasscode) {
      const supplied = typeof req.body?.adminPasscode === 'string' ? req.body.adminPasscode.trim() : '';
      const a = Buffer.from(supplied);
      const b = Buffer.from(configuredPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        recordSecurityEvent(
          'BOOTSTRAP_PASSCODE_FAILED',
          'HIGH',
          null,
          req.ip || null,
          'Invalid admin passcode during initial institutional commissioning'
        );
        res.status(403).json({ error: 'Invalid institutional administrator passcode.' });
        return;
      }
    }

    // Commission exactly ONE initial role. Bootstrap must never combine technical administration
    // with governance, financial, election, ethics, or privacy authority.
    const allowedBootstrapRoles = new Set<RoleCode>([
      'SYSTEM_ADMINISTRATOR',
      'PRESIDENT',
      'VICE_PRESIDENT',
      'TRUSTEE',
      'SECRETARY',
      'TREASURER',
      'AUDIT_COMMITTEE',
      'ELECTION_COMMITTEE',
      'ETHICS_COMMITTEE',
      'MED_CON_COMMITTEE',
      'HERITAGE_OFFICER',
      'DATA_PROTECTION_OFFICER',
    ]);
    const requestedInitialRoles: RoleCode[] = Array.isArray(req.body?.initialRoles)
      ? req.body.initialRoles
      : ['PRESIDENT'];
    if (
      requestedInitialRoles.length !== 1 ||
      !allowedBootstrapRoles.has(requestedInitialRoles[0])
    ) {
      res.status(400).json({
        error: 'Initial commissioning must assign exactly one authorized role. Additional roles require a separate, documented appointment.',
        code: 'BOOTSTRAP_SINGLE_ROLE_REQUIRED',
      });
      return;
    }

    const result = withTransaction(() => {
      const db = getDb();
      // Atomic strict one-time lock: once ANY user exists, bootstrap is permanently closed.
      const existingUsers = (db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number }).cnt;
      if (existingUsers > 0) {
        return { locked: true as const };
      }

      const userId = uuid();
      const passwordHash = hashPassword(password);
      db.prepare(
        `INSERT INTO users (id, email, password_hash, email_verified, is_active) VALUES (?, ?, ?, 1, 1)`
      ).run(userId, email, passwordHash);

      db.prepare(
        `INSERT INTO user_profiles (id, user_id, first_name, last_name, directory_consent) VALUES (?, ?, ?, ?, 0)`
      ).run(uuid(), userId, firstName, lastName);

      const roleLookup = db.prepare(`SELECT id FROM roles WHERE code = ?`);
      const insertUR = db.prepare(
        `INSERT OR IGNORE INTO user_roles (id, user_id, role_id, granted_by, appointment_reference) VALUES (?, ?, ?, ?, ?)`
      );
      const rolesToAssign = requestedInitialRoles;

      for (const rCode of rolesToAssign) {
        const rRow = roleLookup.get(rCode) as { id: string } | undefined;
        if (rRow) {
          insertUR.run(uuid(), userId, rRow.id, userId, 'INITIAL_COMMISSIONING_BOOTSTRAP');
        }
      }

      db.prepare(
        `INSERT INTO privacy_consents (id, user_id, consent_type, policy_version, granted, ip_address)
         VALUES (?, ?, 'RA_10173_ACCOUNT_CREATION', '2027.1', 1, ?)`
      ).run(uuid(), userId, req.ip || null);

      const rawToken = issueSessionToken(userId, req.ip || null, req.headers['user-agent'] || null);

      recordAuditLog(
        userId,
        email,
        'INSTITUTIONAL_BOOTSTRAP_COMPLETED',
        'users',
        userId,
        `Commissioned initial officer account with roles: ${rolesToAssign.join(', ')}`,
        req.ip || null
      );
      recordSecurityEvent(
        'BOOTSTRAP_CLAIMED',
        'INFO',
        userId,
        req.ip || null,
        `One-time initial commissioning completed by ${email}; bootstrap permanently locked`
      );

      return { locked: false as const, token: rawToken, user: loadAuthUserById(userId) };
    });

    if (result.locked) {
      recordSecurityEvent(
        'BOOTSTRAP_REPLAY_BLOCKED',
        'HIGH',
        null,
        req.ip || null,
        `Blocked repeat bootstrap attempt for ${email}`
      );
      res.status(403).json({
        error: 'Initial institutional bootstrap is already completed and permanently locked.',
      });
      return;
    }

    res.status(201).json({
      token: result.token,
      user: result.user,
    });
  } catch (err) {
    console.error('Bootstrap error:', err);
    res.status(500).json({ error: 'Unable to complete initial institutional setup.' });
  }
});

authAndPublicRouter.post('/auth/register', rateLimit('auth-register', 10, 60_000), async (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const firstName = sanitizeText(req.body?.firstName, 100);
    const middleName = sanitizeText(req.body?.middleName, 100) || null;
    const lastName = sanitizeText(req.body?.lastName, 100);
    const phone = sanitizeText(req.body?.phone, 40) || null;
    const municipality = sanitizeText(req.body?.municipality, 100) || null;
    const province = sanitizeText(req.body?.province, 100) || null;
    const privacyConsent = Boolean(req.body?.privacyConsent);

    if (!isValidEmail(email) || password.length < 8 || !firstName || !lastName) {
      res.status(400).json({
        error: 'Provide a valid email address, first and last name, and a password of at least 8 characters.',
      });
      return;
    }
    if (!privacyConsent) {
      res.status(400).json({
        error: 'Explicit consent under Republic Act No. 10173 (Data Privacy Act) is required to register.',
      });
      return;
    }

    const created = withTransaction(() => {
      const db = getDb();
      const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
      if (existing) {
        return { duplicate: true as const };
      }

      const userId = uuid();
      db.prepare(
        `INSERT INTO users (id, email, password_hash, email_verified, is_active) VALUES (?, ?, ?, 0, 1)`
      ).run(userId, email, hashPassword(password));

      db.prepare(
        `INSERT INTO user_profiles (id, user_id, first_name, middle_name, last_name, phone, municipality, province, directory_consent)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
      ).run(uuid(), userId, firstName, middleName, lastName, phone, municipality, province);

      const applicantRole = db.prepare(`SELECT id FROM roles WHERE code = 'APPLICANT'`).get() as
        | { id: string }
        | undefined;
      if (applicantRole) {
        db.prepare(
          `INSERT INTO user_roles (id, user_id, role_id, appointment_reference) VALUES (?, ?, ?, 'SELF_REGISTRATION')`
        ).run(uuid(), userId, applicantRole.id);
      }

      db.prepare(
        `INSERT INTO privacy_consents (id, user_id, consent_type, policy_version, granted, ip_address)
         VALUES (?, ?, 'RA_10173_REGISTRATION', '2027.1', 1, ?)`
      ).run(uuid(), userId, req.ip || null);

      const verifyTok = generateSecureToken();
      const verifyExp = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
      db.prepare(
        `INSERT INTO verification_tokens (id, user_id, token_type, token_hash, expires_at) VALUES (?, ?, 'EMAIL_VERIFY', ?, ?)`
      ).run(uuid(), userId, verifyTok.hash, verifyExp);

      db.prepare(`INSERT INTO notifications (id, user_id, title, message) VALUES (?, ?, ?, ?)`).run(
        uuid(),
        userId,
        'Account Created — Email Verification Required',
        'Your PPLA applicant account has been created. Please verify your email address before signing in to submit your membership application.'
      );

      recordAuditLog(
        userId,
        email,
        'USER_REGISTERED',
        'users',
        userId,
        'New applicant registered with RA 10173 consent (pending email verification; no session issued yet)',
        req.ip || null
      );

      return {
        duplicate: false as const,
        userId,
        verifyRaw: verifyTok.raw,
        user: loadAuthUserById(userId),
      };
    });

    if (created.duplicate) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const emailDispatch = await dispatchInstitutionalEmail({
      recipientEmail: email,
      templateName: 'EMAIL_VERIFICATION',
      subject: 'PPLA — Verify Your Institutional Account Email',
      dedupeKey: `verify:${created.userId}:${created.verifyRaw.slice(0, 12)}`,
      htmlBody: buildInstitutionalEmailHtml({
        heading: 'Verify Your Institutional Account',
        recipientName: `${firstName} ${lastName}`,
        bodyLines: [
          'Thank you for registering with the Pedro Perlas Languisan Association (PPLA).',
          'Before your account can sign in or access institutional portals, confirm your email address using the one-time verification code below (valid for 24 hours).',
        ],
        highlightCode: created.verifyRaw,
      }),
    });

    const allowPreview = !emailDispatch.delivered && process.env.NODE_ENV !== 'production';

    // CRITICAL SECURITY FIX (F-002): Do NOT issue an active session token prior to email verification!
    res.status(201).json({
      registered: true,
      verificationRequired: true,
      user: created.user,
      emailDeliveryStatus: emailDispatch.status,
      verificationCodePreview: allowPreview ? created.verifyRaw : undefined,
      message: 'Account created. Please verify your email address to activate portal access.',
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to complete registration.' });
  }
});

authAndPublicRouter.post('/auth/resend-verification', rateLimit('auth-resend-verify', 5, 60_000), async (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Provide a valid email address.' });
      return;
    }
    const db = getDb();
    const userRow = db
      .prepare(`SELECT id, email, email_verified, is_active FROM users WHERE email = ?`)
      .get(email) as { id: string; email: string; email_verified: number; is_active: number } | undefined;

    if (!userRow || !userRow.is_active || userRow.email_verified) {
      res.json({
        message: 'If an unverified account matches this email, a fresh verification code has been issued.',
      });
      return;
    }

    const verifyTok = generateSecureToken();
    const verifyExp = new Date(Date.now() + 1000 * 60 * 60 * 24).toISOString();
    withTransaction(() => {
      db.prepare(
        `UPDATE verification_tokens SET used_at = datetime('now')
         WHERE user_id = ? AND token_type = 'EMAIL_VERIFY' AND used_at IS NULL`
      ).run(userRow.id);
      db.prepare(
        `INSERT INTO verification_tokens (id, user_id, token_type, token_hash, expires_at) VALUES (?, ?, 'EMAIL_VERIFY', ?, ?)`
      ).run(uuid(), userRow.id, verifyTok.hash, verifyExp);
    });

    const emailDispatch = await dispatchInstitutionalEmail({
      recipientEmail: userRow.email,
      templateName: 'EMAIL_VERIFICATION',
      subject: 'PPLA — New Email Verification Code',
      htmlBody: buildInstitutionalEmailHtml({
        heading: 'Email Verification Code',
        bodyLines: ['Use the verification code below to confirm your PPLA account email address (valid for 24 hours).'],
        highlightCode: verifyTok.raw,
      }),
    });

    const allowPreview = !emailDispatch.delivered && process.env.NODE_ENV !== 'production';
    res.json({
      message: 'If an unverified account matches this email, a fresh verification code has been issued.',
      verificationCodePreview: allowPreview ? verifyTok.raw : undefined,
    });
  } catch (err) {
    console.error('Resend verification error:', err);
    res.status(500).json({ error: 'Unable to reissue verification code.' });
  }
});

authAndPublicRouter.post('/auth/verify-email', rateLimit('auth-verify', 15, 60_000), (req, res) => {
  try {
    const code = sanitizeText(req.body?.code, 200);
    if (!code) {
      res.status(400).json({ error: 'Verification code is required.' });
      return;
    }

    const outcome = withTransaction(() => {
      const db = getDb();
      const tokHash = hashToken(code);
      const row = db
        .prepare(
          `SELECT id, user_id, expires_at, used_at FROM verification_tokens
           WHERE token_type = 'EMAIL_VERIFY' AND token_hash = ?`
        )
        .get(tokHash) as { id: string; user_id: string; expires_at: string; used_at: string | null } | undefined;

      if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
        return { ok: false as const };
      }

      db.prepare(`UPDATE verification_tokens SET used_at = datetime('now') WHERE id = ?`).run(row.id);
      db.prepare(`UPDATE users SET email_verified = 1, updated_at = datetime('now') WHERE id = ?`).run(row.user_id);

      const user = loadAuthUserById(row.user_id);
      if (!user) return { ok: false as const };

      // Issue fresh authenticated session only AFTER email is verified
      const token = issueSessionToken(row.user_id, req.ip || null, req.headers['user-agent'] || null);
      recordAuditLog(row.user_id, user.email, 'EMAIL_VERIFIED', 'users', row.user_id, 'Email address verified and session activated', req.ip || null);
      return { ok: true as const, token, user };
    });

    if (!outcome.ok) {
      res.status(400).json({ error: 'Verification code is invalid or has expired.' });
      return;
    }

    res.json({ verified: true, token: outcome.token, user: outcome.user });
  } catch (err) {
    console.error('Verify email error:', err);
    res.status(500).json({ error: 'Unable to verify email.' });
  }
});

authAndPublicRouter.post('/auth/login', rateLimit('auth-login', 15, 60_000), (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const totpCode = sanitizeText(req.body?.totpCode, 32);
    const recoveryCode = sanitizeText(req.body?.recoveryCode, 32);

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const userRow = db
      .prepare(
        `SELECT id, email, password_hash, email_verified, mfa_enabled, mfa_secret, is_active, locked_until
         FROM users WHERE email = ?`
      )
      .get(email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          email_verified: number;
          mfa_enabled: number;
          mfa_secret: string | null;
          is_active: number;
          locked_until: string | null;
        }
      | undefined;

    if (!userRow || !userRow.is_active) {
      recordSecurityEvent('LOGIN_FAILED', 'LOW', userRow?.id || null, req.ip || null, `Failed login attempt for ${email}`);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (isAccountLocked(userRow.locked_until)) {
      recordSecurityEvent('LOGIN_BLOCKED_LOCKED', 'MEDIUM', userRow.id, req.ip || null, `Blocked sign-in on locked account ${email}`);
      res.status(423).json({
        error: 'This account is temporarily locked due to repeated failed sign-in attempts. Try again in 15 minutes.',
        code: 'ACCOUNT_LOCKED',
      });
      return;
    }

    if (!verifyPassword(password, userRow.password_hash)) {
      const { locked } = recordFailedLoginAttempt(userRow.id, req.ip || null);
      recordSecurityEvent('LOGIN_FAILED', 'LOW', userRow.id, req.ip || null, `Failed login password for ${email}`);
      res.status(locked ? 423 : 401).json({
        error: locked
          ? 'Too many failed sign-in attempts. Account temporarily locked for 15 minutes.'
          : 'Invalid email or password.',
        code: locked ? 'ACCOUNT_LOCKED' : undefined,
      });
      return;
    }

    // CRITICAL SECURITY FIX (F-002): Block unverified accounts from obtaining an operational session
    if (!userRow.email_verified) {
      recordSecurityEvent('UNVERIFIED_LOGIN_BLOCKED', 'LOW', userRow.id, req.ip || null, `Unverified account blocked on login: ${email}`);
      res.status(403).json({
        error: 'Email verification is required before signing in. Please confirm your verification code first.',
        code: 'EMAIL_VERIFICATION_REQUIRED',
      });
      return;
    }

    if (userRow.mfa_enabled && userRow.mfa_secret) {
      if (!totpCode && !recoveryCode) {
        res.status(200).json({
          mfaRequired: true,
          message: 'Enter your 6-digit authenticator MFA code or a single-use recovery code.',
        });
        return;
      }

      let mfaValid = false;
      if (recoveryCode) {
        mfaValid = consumeMfaRecoveryCode(userRow.id, recoveryCode);
        if (mfaValid) {
          recordSecurityEvent('MFA_RECOVERY_CODE_USED', 'MEDIUM', userRow.id, req.ip || null, `Single-use MFA recovery code consumed for ${email}`);
        }
      } else {
        const plainSecret = decryptMfaSecret(userRow.mfa_secret);
        mfaValid = verifyTotpCode(plainSecret, totpCode);
      }

      if (!mfaValid) {
        recordFailedLoginAttempt(userRow.id, req.ip || null);
        recordSecurityEvent('MFA_FAILED', 'MEDIUM', userRow.id, req.ip || null, `Invalid MFA verification for ${email}`);
        res.status(401).json({ error: 'Invalid MFA verification code or recovery code.' });
        return;
      }
    }

    const token = withTransaction(() => {
      clearFailedLoginAttempts(userRow.id);
      const raw = issueSessionToken(userRow.id, req.ip || null, req.headers['user-agent'] || null);
      db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(userRow.id);
      recordAuditLog(userRow.id, userRow.email, 'USER_LOGIN', 'sessions', null, 'Authenticated session started', req.ip || null);
      return raw;
    });

    const user = loadAuthUserById(userRow.id);
    const mfaRecommended = Boolean(
      user && !user.mfaEnabled && user.roles.some((r) => PRIVILEGED_OFFICER_ROLES.has(r))
    );

    res.json({
      token,
      user,
      mfaRecommended,
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in.' });
  }
});

authAndPublicRouter.post('/auth/logout', requireAuthAllowUnverified, (req: AuthedRequest, res) => {
  try {
    if (req.sessionTokenHash) {
      const db = getDb();
      db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE token_hash = ?`).run(req.sessionTokenHash);
    }
    recordAuditLog(req.authUser!.id, req.authUser!.email, 'USER_LOGOUT', 'sessions', null, 'Session revoked', req.ip || null);
    res.json({ loggedOut: true });
  } catch {
    res.status(500).json({ error: 'Unable to sign out cleanly.' });
  }
});

authAndPublicRouter.post('/auth/password-reset/request', rateLimit('auth-reset', 8, 60_000), async (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Provide a valid email address.' });
      return;
    }
    const db = getDb();
    const userRow = db.prepare(`SELECT id, email FROM users WHERE email = ?`).get(email) as { id: string; email: string } | undefined;
    if (!userRow) {
      res.json({ message: 'If an account matches this email, password recovery instructions have been recorded.' });
      return;
    }
    const tok = generateSecureToken();
    const exp = new Date(Date.now() + 1000 * 60 * 30).toISOString();
    db.prepare(
      `INSERT INTO verification_tokens (id, user_id, token_type, token_hash, expires_at) VALUES (?, ?, 'PASSWORD_RESET', ?, ?)`
    ).run(uuid(), userRow.id, tok.hash, exp);

    const dispatch = await dispatchInstitutionalEmail({
      recipientEmail: userRow.email,
      templateName: 'PASSWORD_RESET',
      subject: 'PPLA — Password Recovery Token',
      htmlBody: buildInstitutionalEmailHtml({
        heading: 'Password Recovery Request',
        bodyLines: [
          'A password recovery request was initiated for your PPLA account.',
          'Use the single-use recovery token below within 30 minutes. All active sessions will be revoked upon completion.',
        ],
        highlightCode: tok.raw,
      }),
    });

    recordSecurityEvent('PASSWORD_RESET_REQUESTED', 'INFO', userRow.id, req.ip || null, `Password reset requested for ${email}`);
    const allowPreview = !dispatch.delivered && process.env.NODE_ENV !== 'production';
    res.json({
      message: 'If an account matches this email, password recovery instructions have been recorded.',
      resetTokenPreview: allowPreview ? tok.raw : undefined,
    });
  } catch (err) {
    console.error('Password reset request error:', err);
    res.status(500).json({ error: 'Unable to process password recovery request.' });
  }
});

authAndPublicRouter.post('/auth/password-reset/confirm', rateLimit('auth-reset-confirm', 8, 60_000), (req, res) => {
  try {
    const token = sanitizeText(req.body?.token, 200);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!token || newPassword.length < 8) {
      res.status(400).json({ error: 'Provide the recovery token and a new password of at least 8 characters.' });
      return;
    }

    const ok = withTransaction(() => {
      const db = getDb();
      const row = db
        .prepare(
          `SELECT id, user_id, expires_at, used_at FROM verification_tokens
           WHERE token_type = 'PASSWORD_RESET' AND token_hash = ?`
        )
        .get(hashToken(token)) as { id: string; user_id: string; expires_at: string; used_at: string | null } | undefined;

      if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
        return false;
      }

      db.prepare(`UPDATE verification_tokens SET used_at = datetime('now') WHERE id = ?`).run(row.id);
      db.prepare(
        `UPDATE users SET password_hash = ?, failed_login_attempts = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?`
      ).run(hashPassword(newPassword), row.user_id);
      revokeAllUserSessions(row.user_id);

      recordSecurityEvent('PASSWORD_RESET_COMPLETED', 'INFO', row.user_id, req.ip || null, 'User reset password and all active sessions were revoked');
      return true;
    });

    if (!ok) {
      res.status(400).json({ error: 'Recovery token is invalid or has expired.' });
      return;
    }

    res.json({ reset: true, message: 'Password updated. Please sign in with your new credentials.' });
  } catch (err) {
    console.error('Password reset confirm error:', err);
    res.status(500).json({ error: 'Unable to update password.' });
  }
});

authAndPublicRouter.post('/auth/mfa/setup', requireAuth, rateLimit('auth-mfa', 10, 60_000), (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const secret = generateTotpSecret();
    // Encrypt MFA secret at rest using AES-256-GCM before storing
    const encryptedSecret = encryptMfaSecret(secret);
    db.prepare(`UPDATE users SET mfa_secret = ?, updated_at = datetime('now') WHERE id = ?`).run(
      encryptedSecret,
      req.authUser!.id
    );
    const otpauthUrl = `otpauth://totp/PPLA:${encodeURIComponent(req.authUser!.email)}?secret=${secret}&issuer=PPLA`;
    res.json({ secret, otpauthUrl });
  } catch {
    res.status(500).json({ error: 'Unable to initialize MFA setup.' });
  }
});

authAndPublicRouter.post('/auth/mfa/enable', requireAuth, rateLimit('auth-mfa', 10, 60_000), (req: AuthedRequest, res) => {
  try {
    const code = sanitizeText(req.body?.code, 12);
    const db = getDb();
    const row = db.prepare(`SELECT mfa_secret FROM users WHERE id = ?`).get(req.authUser!.id) as
      | { mfa_secret: string | null }
      | undefined;
    if (!row?.mfa_secret) {
      res.status(400).json({ error: 'Initialize MFA setup first.' });
      return;
    }
    const plainSecret = decryptMfaSecret(row.mfa_secret);
    if (!verifyTotpCode(plainSecret, code)) {
      recordSecurityEvent('MFA_ENROLL_FAILED', 'LOW', req.authUser!.id, req.ip || null, 'Invalid TOTP code during MFA activation');
      res.status(400).json({ error: 'Invalid 6-digit verification code.' });
      return;
    }

    const result = withTransaction(() => {
      db.prepare(`UPDATE users SET mfa_enabled = 1, updated_at = datetime('now') WHERE id = ?`).run(req.authUser!.id);
      const recoveryCodes = generateMfaRecoveryCodes(req.authUser!.id, 8);
      const rotatedToken = rotateUserSession(
        req.authUser!.id,
        req.sessionTokenHash,
        req.ip || null,
        req.headers['user-agent'] || null
      );
      recordSecurityEvent('MFA_ENABLED', 'INFO', req.authUser!.id, req.ip || null, 'User enabled TOTP MFA with 8 hashed recovery codes and rotated session');
      return { recoveryCodes, rotatedToken };
    });

    res.json({
      mfaEnabled: true,
      recoveryCodes: result.recoveryCodes,
      token: result.rotatedToken,
      user: loadAuthUserById(req.authUser!.id),
    });
  } catch {
    res.status(500).json({ error: 'Unable to verify and enable MFA.' });
  }
});

authAndPublicRouter.post('/auth/mfa/disable', requireAuth, rateLimit('auth-mfa', 10, 60_000), (req: AuthedRequest, res) => {
  try {
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const totpCode = sanitizeText(req.body?.totpCode, 16);
    const recoveryCode = sanitizeText(req.body?.recoveryCode, 32);

    const db = getDb();
    const row = db
      .prepare(`SELECT password_hash, mfa_enabled, mfa_secret FROM users WHERE id = ?`)
      .get(req.authUser!.id) as { password_hash: string; mfa_enabled: number; mfa_secret: string | null } | undefined;

    if (!row || !row.mfa_enabled || !row.mfa_secret) {
      res.status(400).json({ error: 'MFA is not currently enabled on this account.' });
      return;
    }
    if (!verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Current password verification failed.' });
      return;
    }
    const validSecondFactor = recoveryCode
      ? consumeMfaRecoveryCode(req.authUser!.id, recoveryCode)
      : verifyTotpCode(decryptMfaSecret(row.mfa_secret), totpCode);
    if (!validSecondFactor) {
      res.status(401).json({ error: 'Provide a valid 6-digit MFA code or recovery code to disable MFA.' });
      return;
    }

    const rotatedToken = withTransaction(() => {
      db.prepare(`UPDATE users SET mfa_enabled = 0, mfa_secret = NULL, updated_at = datetime('now') WHERE id = ?`).run(req.authUser!.id);
      db.prepare(`DELETE FROM mfa_recovery_codes WHERE user_id = ?`).run(req.authUser!.id);
      recordSecurityEvent('MFA_DISABLED', 'MEDIUM', req.authUser!.id, req.ip || null, 'User disabled TOTP MFA');
      return rotateUserSession(req.authUser!.id, req.sessionTokenHash, req.ip || null, req.headers['user-agent'] || null);
    });

    res.json({ mfaEnabled: false, token: rotatedToken, user: loadAuthUserById(req.authUser!.id) });
  } catch {
    res.status(500).json({ error: 'Unable to disable MFA.' });
  }
});

authAndPublicRouter.post('/auth/mfa/recovery-codes/regenerate', requireAuth, rateLimit('auth-mfa', 5, 60_000), (req: AuthedRequest, res) => {
  try {
    const code = sanitizeText(req.body?.code, 12);
    const db = getDb();
    const row = db
      .prepare(`SELECT mfa_enabled, mfa_secret FROM users WHERE id = ?`)
      .get(req.authUser!.id) as { mfa_enabled: number; mfa_secret: string | null } | undefined;
    if (!row?.mfa_enabled || !row.mfa_secret) {
      res.status(400).json({ error: 'MFA must be enabled before regenerating recovery codes.' });
      return;
    }
    if (!verifyTotpCode(decryptMfaSecret(row.mfa_secret), code)) {
      res.status(401).json({ error: 'Invalid 6-digit TOTP code.' });
      return;
    }
    const recoveryCodes = withTransaction(() => {
      const codes = generateMfaRecoveryCodes(req.authUser!.id, 8);
      recordSecurityEvent('MFA_RECOVERY_CODES_REGENERATED', 'INFO', req.authUser!.id, req.ip || null, 'User regenerated single-use MFA recovery codes');
      return codes;
    });
    res.json({ recoveryCodes });
  } catch {
    res.status(500).json({ error: 'Unable to regenerate recovery codes.' });
  }
});

authAndPublicRouter.get('/auth/me', requireAuthAllowUnverified, (req: AuthedRequest, res) => {
  const db = getDb();
  const profile = db
    .prepare(
      `SELECT first_name, middle_name, last_name, suffix, phone, address, municipality, province, country, birth_date, directory_consent, bio
       FROM user_profiles WHERE user_id = ?`
    )
    .get(req.authUser!.id);
  const remainingRecoveryCodes = (
    db
      .prepare(`SELECT COUNT(*) AS cnt FROM mfa_recovery_codes WHERE user_id = ? AND used_at IS NULL`)
      .get(req.authUser!.id) as { cnt: number }
  ).cnt;
  res.json({ user: req.authUser, profile, remainingRecoveryCodes });
});

authAndPublicRouter.patch('/auth/profile', requireAuth, (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const firstName = sanitizeText(req.body?.firstName, 100);
    const middleName = sanitizeText(req.body?.middleName, 100) || null;
    const lastName = sanitizeText(req.body?.lastName, 100);
    const phone = sanitizeText(req.body?.phone, 40) || null;
    const address = sanitizeText(req.body?.address, 300) || null;
    const municipality = sanitizeText(req.body?.municipality, 100) || null;
    const province = sanitizeText(req.body?.province, 100) || null;
    const directoryConsent = req.body?.directoryConsent ? 1 : 0;
    const bio = sanitizeText(req.body?.bio, 1000) || null;

    if (!firstName || !lastName) {
      res.status(400).json({ error: 'First name and last name are required.' });
      return;
    }

    db.prepare(
      `UPDATE user_profiles
       SET first_name = ?, middle_name = ?, last_name = ?, phone = ?, address = ?, municipality = ?, province = ?,
           directory_consent = ?, bio = ?, updated_at = datetime('now')
       WHERE user_id = ?`
    ).run(firstName, middleName, lastName, phone, address, municipality, province, directoryConsent, bio, req.authUser!.id);

    recordAuditLog(req.authUser!.id, req.authUser!.email, 'PROFILE_UPDATED', 'user_profiles', req.authUser!.id, `Directory consent: ${Boolean(directoryConsent)}`, req.ip || null);
    res.json({ user: loadAuthUserById(req.authUser!.id) });
  } catch {
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

authAndPublicRouter.get('/notifications', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const rows = db
    .prepare(`SELECT id, title, message, is_read, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 30`)
    .all(req.authUser!.id);
  res.json({ notifications: rows });
});

authAndPublicRouter.post('/notifications/:id/read', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?`).run(req.params.id, req.authUser!.id);
  res.json({ updated: true });
});
