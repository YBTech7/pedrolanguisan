import { Router } from 'express';
import crypto from 'node:crypto';
import { getDb, uuid } from '../db.ts';
import {
  generateSecureToken,
  generateTotpSecret,
  hashPassword,
  hashToken,
  isValidEmail,
  loadAuthUserById,
  rateLimit,
  recordAuditLog,
  recordSecurityEvent,
  requireAuth,
  sanitizeText,
  verifyPassword,
  verifyTotpCode,
  type AuthedRequest,
} from '../security.ts';
import { dispatchInstitutionalEmail, getIntegrationStatus } from '../integrations.ts';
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
// AUTHENTICATION, FIRST-RUN BOOTSTRAP, VERIFICATION, PASSWORD RESET & MFA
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
    const db = getDb();
    const existingUsers = (db.prepare(`SELECT COUNT(*) AS cnt FROM users`).get() as { cnt: number }).cnt;
    const configuredPasscode = process.env.PPLA_ADMIN_PASSCODE?.trim();

    if (existingUsers > 0) {
      if (!configuredPasscode) {
        res.status(403).json({
          error: 'Initial institutional bootstrap is already completed and locked.',
        });
        return;
      }
      const supplied = typeof req.body?.adminPasscode === 'string' ? req.body.adminPasscode.trim() : '';
      const a = Buffer.from(supplied);
      const b = Buffer.from(configuredPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        recordSecurityEvent('BOOTSTRAP_PASSCODE_FAILED', 'HIGH', null, req.ip || null, 'Invalid admin passcode during institutional setup');
        res.status(403).json({ error: 'Invalid institutional administrator passcode.' });
        return;
      }
    }

    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const firstName = sanitizeText(req.body?.firstName, 100);
    const lastName = sanitizeText(req.body?.lastName, 100);
    const requestedInitialRoles: RoleCode[] = Array.isArray(req.body?.initialRoles)
      ? req.body.initialRoles
      : ['SYSTEM_ADMINISTRATOR', 'PRESIDENT', 'SECRETARY', 'TREASURER', 'HERITAGE_OFFICER', 'ELECTION_COMMITTEE', 'DATA_PROTECTION_OFFICER'];

    if (!isValidEmail(email) || password.length < 10 || !firstName || !lastName) {
      res.status(400).json({
        error: 'Provide a valid email, full name, and a strong password (minimum 10 characters).',
      });
      return;
    }

    const dup = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
    if (dup) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const userId = uuid();
    const passwordHash = hashPassword(password);
    db.prepare(
      `INSERT INTO users (id, email, password_hash, email_verified, is_active) VALUES (?, ?, ?, 1, 1)`
    ).run(userId, email, passwordHash);

    db.prepare(
      `INSERT INTO user_profiles (id, user_id, first_name, last_name, directory_consent) VALUES (?, ?, ?, ?, 0)`
    ).run(uuid(), userId, firstName, lastName);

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
    const roleLookup = db.prepare(`SELECT id FROM roles WHERE code = ?`);
    const insertUR = db.prepare(
      `INSERT OR IGNORE INTO user_roles (id, user_id, role_id, granted_by, appointment_reference) VALUES (?, ?, ?, ?, ?)`
    );
    const rolesToAssign = requestedInitialRoles.filter((r) => allowedBootstrapRoles.has(r));
    if (rolesToAssign.length === 0) rolesToAssign.push('SYSTEM_ADMINISTRATOR');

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

    const { raw, hash } = generateSecureToken();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString();
    db.prepare(
      `INSERT INTO sessions (id, user_id, token_hash, ip_address, expires_at) VALUES (?, ?, ?, ?, ?)`
    ).run(uuid(), userId, hash, req.ip || null, expiresAt);

    recordAuditLog(
      userId,
      email,
      'INSTITUTIONAL_BOOTSTRAP_COMPLETED',
      'users',
      userId,
      `Commissioned initial officer account with roles: ${rolesToAssign.join(', ')}`,
      req.ip || null
    );
    recordSecurityEvent('BOOTSTRAP_CLAIMED', 'INFO', userId, req.ip || null, `Initial commissioning completed by ${email}`);

    res.status(201).json({
      token: raw,
      user: loadAuthUserById(userId),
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

    const db = getDb();
    const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    const userId = uuid();
    db.prepare(
      `INSERT INTO users (id, email, password_hash, email_verified, is_active) VALUES (?, ?, ?, 0, 1)`
    ).run(userId, email, hashPassword(password));

    db.prepare(
      `INSERT INTO user_profiles (id, user_id, first_name, middle_name, last_name, phone, municipality, province, directory_consent)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
    ).run(uuid(), userId, firstName, middleName, lastName, phone, municipality, province);

    const applicantRole = db.prepare(`SELECT id FROM roles WHERE code = 'APPLICANT'`).get() as { id: string } | undefined;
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

    const emailDispatch = await dispatchInstitutionalEmail({
      to: email,
      templateName: 'EMAIL_VERIFICATION',
      subject: 'PPLA — Verify Your Institutional Account Email',
      textBody: `Welcome to the Pedro Perlas Languisan Association (PPLA). Your email verification code is: ${verifyTok.raw}`,
    });

    const sessTok = generateSecureToken();
    const sessExp = new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString();
    db.prepare(
      `INSERT INTO sessions (id, user_id, token_hash, ip_address, expires_at) VALUES (?, ?, ?, ?, ?)`
    ).run(uuid(), userId, sessTok.hash, req.ip || null, sessExp);

    db.prepare(
      `INSERT INTO notifications (id, user_id, title, message) VALUES (?, ?, ?, ?)`
    ).run(
      uuid(),
      userId,
      'Account Created — Email Verification Required',
      'Your PPLA applicant account has been created. Please verify your email address and complete your membership application.'
    );

    recordAuditLog(userId, email, 'USER_REGISTERED', 'users', userId, 'New applicant registered with RA 10173 consent', req.ip || null);

    res.status(201).json({
      token: sessTok.raw,
      user: loadAuthUserById(userId),
      emailDeliveryStatus: emailDispatch.status,
      // When Resend is not yet configured in local/staging preview, return verification code so user can complete verification workflow cleanly
      verificationCodePreview: emailDispatch.delivered ? undefined : verifyTok.raw,
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to complete registration.' });
  }
});

authAndPublicRouter.post('/auth/verify-email', rateLimit('auth-verify', 15, 60_000), (req, res) => {
  try {
    const code = sanitizeText(req.body?.code, 200);
    if (!code) {
      res.status(400).json({ error: 'Verification code is required.' });
      return;
    }
    const db = getDb();
    const tokHash = hashToken(code);
    const row = db
      .prepare(
        `SELECT id, user_id, expires_at, used_at FROM verification_tokens
         WHERE token_type = 'EMAIL_VERIFY' AND token_hash = ?`
      )
      .get(tokHash) as { id: string; user_id: string; expires_at: string; used_at: string | null } | undefined;

    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      res.status(400).json({ error: 'Verification code is invalid or has expired.' });
      return;
    }

    db.prepare(`UPDATE verification_tokens SET used_at = datetime('now') WHERE id = ?`).run(row.id);
    db.prepare(`UPDATE users SET email_verified = 1, updated_at = datetime('now') WHERE id = ?`).run(row.user_id);

    recordAuditLog(row.user_id, null, 'EMAIL_VERIFIED', 'users', row.user_id, 'Email address verified', req.ip || null);
    res.json({ verified: true, user: loadAuthUserById(row.user_id) });
  } catch (err) {
    console.error('Verify email error:', err);
    res.status(500).json({ error: 'Unable to verify email.' });
  }
});

authAndPublicRouter.post('/auth/login', rateLimit('auth-login', 15, 60_000), (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 254).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const totpCode = sanitizeText(req.body?.totpCode, 12);

    if (!isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const db = getDb();
    const userRow = db
      .prepare(`SELECT id, email, password_hash, mfa_enabled, mfa_secret, is_active FROM users WHERE email = ?`)
      .get(email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          mfa_enabled: number;
          mfa_secret: string | null;
          is_active: number;
        }
      | undefined;

    if (!userRow || !userRow.is_active || !verifyPassword(password, userRow.password_hash)) {
      recordSecurityEvent('LOGIN_FAILED', 'LOW', userRow?.id || null, req.ip || null, `Failed login attempt for ${email}`);
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    if (userRow.mfa_enabled && userRow.mfa_secret) {
      if (!totpCode) {
        res.status(200).json({ mfaRequired: true, message: 'Enter your 6-digit authenticator MFA code.' });
        return;
      }
      if (!verifyTotpCode(userRow.mfa_secret, totpCode)) {
        recordSecurityEvent('MFA_FAILED', 'MEDIUM', userRow.id, req.ip || null, `Invalid MFA code for ${email}`);
        res.status(401).json({ error: 'Invalid 6-digit MFA verification code.' });
        return;
      }
    }

    const sessTok = generateSecureToken();
    const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString();
    db.prepare(
      `INSERT INTO sessions (id, user_id, token_hash, ip_address, expires_at) VALUES (?, ?, ?, ?, ?)`
    ).run(uuid(), userRow.id, sessTok.hash, req.ip || null, expiresAt);
    db.prepare(`UPDATE users SET last_login_at = datetime('now') WHERE id = ?`).run(userRow.id);

    recordAuditLog(userRow.id, userRow.email, 'USER_LOGIN', 'sessions', null, 'Authenticated session started', req.ip || null);
    res.json({
      token: sessTok.raw,
      user: loadAuthUserById(userRow.id),
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in.' });
  }
});

authAndPublicRouter.post('/auth/logout', requireAuth, (req: AuthedRequest, res) => {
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
      // Do not enumerate accounts
      res.json({ message: 'If an account matches this email, password recovery instructions have been recorded.' });
      return;
    }
    const tok = generateSecureToken();
    const exp = new Date(Date.now() + 1000 * 60 * 30).toISOString();
    db.prepare(
      `INSERT INTO verification_tokens (id, user_id, token_type, token_hash, expires_at) VALUES (?, ?, 'PASSWORD_RESET', ?, ?)`
    ).run(uuid(), userRow.id, tok.hash, exp);

    const dispatch = await dispatchInstitutionalEmail({
      to: userRow.email,
      templateName: 'PASSWORD_RESET',
      subject: 'PPLA — Password Recovery Token',
      textBody: `Your PPLA password recovery token (valid 30 minutes): ${tok.raw}`,
    });

    recordSecurityEvent('PASSWORD_RESET_REQUESTED', 'INFO', userRow.id, req.ip || null, `Password reset requested for ${email}`);
    res.json({
      message: 'If an account matches this email, password recovery instructions have been recorded.',
      resetTokenPreview: dispatch.delivered ? undefined : tok.raw,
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
    const db = getDb();
    const row = db
      .prepare(
        `SELECT id, user_id, expires_at, used_at FROM verification_tokens
         WHERE token_type = 'PASSWORD_RESET' AND token_hash = ?`
      )
      .get(hashToken(token)) as { id: string; user_id: string; expires_at: string; used_at: string | null } | undefined;

    if (!row || row.used_at || new Date(row.expires_at).getTime() <= Date.now()) {
      res.status(400).json({ error: 'Recovery token is invalid or has expired.' });
      return;
    }

    db.prepare(`UPDATE verification_tokens SET used_at = datetime('now') WHERE id = ?`).run(row.id);
    db.prepare(`UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?`).run(
      hashPassword(newPassword),
      row.user_id
    );
    // Revoke active sessions on password change
    db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL`).run(row.user_id);

    recordSecurityEvent('PASSWORD_RESET_COMPLETED', 'INFO', row.user_id, req.ip || null, 'User reset password and active sessions were revoked');
    res.json({ reset: true, message: 'Password updated. Please sign in with your new credentials.' });
  } catch (err) {
    console.error('Password reset confirm error:', err);
    res.status(500).json({ error: 'Unable to update password.' });
  }
});

authAndPublicRouter.post('/auth/mfa/setup', requireAuth, (req: AuthedRequest, res) => {
  try {
    const db = getDb();
    const secret = generateTotpSecret();
    db.prepare(`UPDATE users SET mfa_secret = ?, updated_at = datetime('now') WHERE id = ?`).run(secret, req.authUser!.id);
    const otpauthUrl = `otpauth://totp/PPLA:${encodeURIComponent(req.authUser!.email)}?secret=${secret}&issuer=PPLA`;
    res.json({ secret, otpauthUrl });
  } catch {
    res.status(500).json({ error: 'Unable to initialize MFA setup.' });
  }
});

authAndPublicRouter.post('/auth/mfa/enable', requireAuth, (req: AuthedRequest, res) => {
  try {
    const code = sanitizeText(req.body?.code, 12);
    const db = getDb();
    const row = db.prepare(`SELECT mfa_secret FROM users WHERE id = ?`).get(req.authUser!.id) as { mfa_secret: string | null } | undefined;
    if (!row?.mfa_secret) {
      res.status(400).json({ error: 'Initialize MFA setup first.' });
      return;
    }
    if (!verifyTotpCode(row.mfa_secret, code)) {
      res.status(400).json({ error: 'Invalid 6-digit verification code.' });
      return;
    }
    db.prepare(`UPDATE users SET mfa_enabled = 1, updated_at = datetime('now') WHERE id = ?`).run(req.authUser!.id);
    recordSecurityEvent('MFA_ENABLED', 'INFO', req.authUser!.id, req.ip || null, 'User enabled TOTP multi-factor authentication');
    res.json({ mfaEnabled: true, user: loadAuthUserById(req.authUser!.id) });
  } catch {
    res.status(500).json({ error: 'Unable to verify and enable MFA.' });
  }
});

authAndPublicRouter.get('/auth/me', requireAuth, (req: AuthedRequest, res) => {
  const db = getDb();
  const profile = db
    .prepare(
      `SELECT first_name, middle_name, last_name, suffix, phone, address, municipality, province, country, birth_date, directory_consent, bio
       FROM user_profiles WHERE user_id = ?`
    )
    .get(req.authUser!.id);
  res.json({ user: req.authUser, profile });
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
