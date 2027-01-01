import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb, uuid } from './db.ts';
import type { AuthUser, RoleCode } from '../shared/types.ts';

// Runtime signing key (from env or ephemeral secure random fallback in non-production; never hardcoded)
const SESSION_PEPPER =
  process.env.PPLA_SESSION_SECRET && process.env.PPLA_SESSION_SECRET.trim().length >= 16
    ? process.env.PPLA_SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

export const PRIVILEGED_OFFICER_ROLES: ReadonlySet<RoleCode> = new Set<RoleCode>([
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
  'SYSTEM_ADMINISTRATOR',
]);

// Roles strictly segregated from pure SYSTEM_ADMINISTRATOR (Part 11 Separation of Authority)
export const RESTRICTED_GOVERNANCE_ROLES: ReadonlySet<RoleCode> = new Set<RoleCode>([
  'PRESIDENT',
  'VICE_PRESIDENT',
  'TRUSTEE',
  'SECRETARY',
  'TREASURER',
  'AUDIT_COMMITTEE',
  'ELECTION_COMMITTEE',
  'ETHICS_COMMITTEE',
  'MED_CON_COMMITTEE',
  'DATA_PROTECTION_OFFICER',
  'REGULAR_MEMBER',
]);

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexKey] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hexKey, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function hashToken(rawToken: string): string {
  return crypto.createHmac('sha256', SESSION_PEPPER).update(rawToken).digest('hex');
}

export function generateSecureToken(): { raw: string; hash: string } {
  const raw = crypto.randomBytes(32).toString('hex');
  return { raw, hash: hashToken(raw) };
}

// ============================================================================
// AES-256-GCM ENCRYPTION (MFA SECRETS AT REST & CUSTODIAN BACKUP ARTIFACTS)
// ============================================================================

function deriveAesKey(rawSecret: string, context: string): Buffer {
  return crypto.createHash('sha256').update(`${context}:${rawSecret}`).digest();
}

export function encryptMfaSecret(plaintextSecret: string): string {
  const key = deriveAesKey(SESSION_PEPPER, 'ppla-mfa-secret-v1');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintextSecret, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

export function decryptMfaSecret(storedValue: string): string {
  if (!storedValue.startsWith('enc:v1:')) {
    // Graceful backward compatibility for pre-existing base32 secrets
    return storedValue;
  }
  const parts = storedValue.split(':');
  if (parts.length !== 5) throw new Error('Malformed encrypted MFA secret.');
  const [, , ivHex, tagHex, dataHex] = parts;
  const key = deriveAesKey(SESSION_PEPPER, 'ppla-mfa-secret-v1');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
  return decrypted.toString('utf8');
}

export function encryptBackupPayload(plaintext: string): {
  ciphertext: string;
  algorithm: 'AES-256-GCM';
} {
  const rawKey = (process.env.PPLA_BACKUP_ENCRYPTION_KEY || '').trim();
  if (rawKey.length < 16) {
    const err = new Error(
      'PPLA_BACKUP_ENCRYPTION_KEY (minimum 16 characters) must be configured on the server before creating encrypted full custodian backups.'
    ) as Error & { code?: string };
    err.code = 'BACKUP_KEY_NOT_CONFIGURED';
    throw err;
  }
  const key = deriveAesKey(rawKey, 'ppla-custodian-backup-v1');
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return {
    algorithm: 'AES-256-GCM',
    ciphertext: `ppla-bak-v1:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`,
  };
}

export function decryptBackupPayload(ciphertext: string): string {
  const rawKey = (process.env.PPLA_BACKUP_ENCRYPTION_KEY || '').trim();
  if (rawKey.length < 16) {
    const err = new Error(
      'PPLA_BACKUP_ENCRYPTION_KEY must be configured to decrypt custodian backup artifacts.'
    ) as Error & { code?: string };
    err.code = 'BACKUP_KEY_NOT_CONFIGURED';
    throw err;
  }
  const parts = ciphertext.split(':');
  if (parts.length !== 4 || parts[0] !== 'ppla-bak-v1') {
    throw new Error('Invalid encrypted backup artifact format.');
  }
  const [, ivHex, tagHex, dataHex] = parts;
  const key = deriveAesKey(rawKey, 'ppla-custodian-backup-v1');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'));
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()]);
  return decrypted.toString('utf8');
}

// ============================================================================
// RFC 6238 TOTP & SINGLE-USE MFA RECOVERY CODES
// ============================================================================

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(): string {
  const bytes = crypto.randomBytes(20);
  let bits = '';
  for (const b of bytes) bits += b.toString(2).padStart(8, '0');
  let secret = '';
  for (let i = 0; i < bits.length; i += 5) {
    const chunk = bits.slice(i, i + 5).padEnd(5, '0');
    secret += BASE32_ALPHABET[parseInt(chunk, 2)];
  }
  return secret;
}

function base32ToBuffer(secret: string): Buffer {
  const clean = secret.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = '';
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx >= 0) bits += idx.toString(2).padStart(5, '0');
  }
  const bytes: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) {
    bytes.push(parseInt(bits.slice(i, i + 8), 2));
  }
  return Buffer.from(bytes);
}

export function generateTotpCode(secret: string, windowOffset = 0): string {
  const key = base32ToBuffer(secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + windowOffset;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binary =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binary % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secret: string, code: string): boolean {
  const normalized = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(normalized)) return false;
  for (const offset of [-1, 0, 1]) {
    const expected = generateTotpCode(secret, offset);
    if (crypto.timingSafeEqual(Buffer.from(normalized), Buffer.from(expected))) {
      return true;
    }
  }
  return false;
}

export function generateMfaRecoveryCodes(userId: string, count = 8): string[] {
  const db = getDb();
  db.prepare(`DELETE FROM mfa_recovery_codes WHERE user_id = ?`).run(userId);
  const insert = db.prepare(
    `INSERT INTO mfa_recovery_codes (id, user_id, code_hash) VALUES (?, ?, ?)`
  );
  const plainCodes: string[] = [];
  for (let i = 0; i < count; i += 1) {
    const p1 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const p2 = crypto.randomBytes(2).toString('hex').toUpperCase();
    const code = `PPLA-${p1}-${p2}`;
    plainCodes.push(code);
    insert.run(uuid(), userId, hashToken(`mfa-recovery:${userId}:${code}`));
  }
  return plainCodes;
}

export function consumeMfaRecoveryCode(userId: string, rawCode: string): boolean {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) return false;
  const db = getDb();
  const expectedHash = hashToken(`mfa-recovery:${userId}:${normalized}`);
  const row = db
    .prepare(
      `SELECT id FROM mfa_recovery_codes
       WHERE user_id = ? AND code_hash = ? AND used_at IS NULL
       LIMIT 1`
    )
    .get(userId, expectedHash) as { id: string } | undefined;
  if (!row) return false;
  db.prepare(`UPDATE mfa_recovery_codes SET used_at = datetime('now') WHERE id = ?`).run(row.id);
  return true;
}

// ============================================================================
// SHARED DATABASE-BACKED RATE LIMITER (WITH AUTOMATIC EXPIRED-BUCKET CLEANUP)
// ============================================================================

let lastRateLimitCleanup = 0;

export function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const disabledForTest =
      process.env.PPLA_DISABLE_RATE_LIMIT_FOR_TEST === 'true' &&
      process.env.PPLA_FORCE_RATE_LIMIT_TEST !== 'true';
    if (disabledForTest) {
      next();
      return;
    }

    try {
      const db = getDb();
      const ip = req.ip || req.socket.remoteAddress || 'unknown';
      const key = `${bucket}:${ip}`;
      const now = Date.now();

      // Periodically prune expired buckets to guarantee bounded storage
      if (now - lastRateLimitCleanup > 60_000) {
        lastRateLimitCleanup = now;
        db.prepare(`DELETE FROM rate_limits WHERE reset_at <= ?`).run(now);
      }

      const existing = db
        .prepare(`SELECT attempt_count, reset_at FROM rate_limits WHERE bucket_key = ?`)
        .get(key) as { attempt_count: number; reset_at: number } | undefined;

      if (!existing || existing.reset_at <= now) {
        db.prepare(
          `INSERT INTO rate_limits (bucket_key, attempt_count, reset_at)
           VALUES (?, 1, ?)
           ON CONFLICT(bucket_key) DO UPDATE SET attempt_count = 1, reset_at = excluded.reset_at`
        ).run(key, now + windowMs);
        next();
        return;
      }

      const nextCount = existing.attempt_count + 1;
      db.prepare(`UPDATE rate_limits SET attempt_count = ? WHERE bucket_key = ?`).run(nextCount, key);

      if (nextCount > maxRequests) {
        const retryAfterSec = Math.max(1, Math.ceil((existing.reset_at - now) / 1000));
        res.setHeader('Retry-After', String(retryAfterSec));
        recordSecurityEvent(
          'RATE_LIMIT_EXCEEDED',
          'MEDIUM',
          null,
          ip,
          `Rate limit exceeded on bucket ${bucket} (${nextCount}/${maxRequests})`
        );
        res.status(429).json({
          error: 'Too many requests. Please pause and try again shortly.',
          retryAfterSeconds: retryAfterSec,
        });
        return;
      }

      next();
    } catch (err) {
      console.error('Rate limiter error:', err);
      next();
    }
  };
}

// ============================================================================
// BRUTE-FORCE ACCOUNT LOCKOUT CONTROLS
// ============================================================================

const MAX_CONSECUTIVE_LOGIN_FAILURES = 5;
const ACCOUNT_LOCKOUT_MS = 15 * 60 * 1000;

export function isAccountLocked(lockedUntil: string | null): boolean {
  if (!lockedUntil) return false;
  return new Date(lockedUntil).getTime() > Date.now();
}

export function recordFailedLoginAttempt(userId: string, ip: string | null): { locked: boolean } {
  const db = getDb();
  const row = db
    .prepare(`SELECT failed_login_attempts FROM users WHERE id = ?`)
    .get(userId) as { failed_login_attempts: number } | undefined;
  const attempts = (row?.failed_login_attempts ?? 0) + 1;
  if (attempts >= MAX_CONSECUTIVE_LOGIN_FAILURES) {
    const lockedUntil = new Date(Date.now() + ACCOUNT_LOCKOUT_MS).toISOString();
    db.prepare(
      `UPDATE users SET failed_login_attempts = ?, locked_until = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(attempts, lockedUntil, userId);
    recordSecurityEvent(
      'ACCOUNT_BRUTE_FORCE_LOCKED',
      'HIGH',
      userId,
      ip,
      `Account temporarily locked for 15 minutes after ${attempts} consecutive failed sign-in attempts`
    );
    return { locked: true };
  }
  db.prepare(
    `UPDATE users SET failed_login_attempts = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(attempts, userId);
  return { locked: false };
}

export function clearFailedLoginAttempts(userId: string): void {
  const db = getDb();
  db.prepare(
    `UPDATE users SET failed_login_attempts = 0, locked_until = NULL, updated_at = datetime('now') WHERE id = ?`
  ).run(userId);
}

// ============================================================================
// SESSION MANAGEMENT & ROTATION
// ============================================================================

export function issueSessionToken(userId: string, ipAddress: string | null, userAgent?: string | null): string {
  const db = getDb();
  const { raw, hash } = generateSecureToken();
  const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString();
  db.prepare(
    `INSERT INTO sessions (id, user_id, token_hash, ip_address, user_agent, expires_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(uuid(), userId, hash, ipAddress, userAgent || null, expiresAt);
  return raw;
}

export function rotateUserSession(
  userId: string,
  previousTokenHash: string | undefined,
  ipAddress: string | null,
  userAgent?: string | null
): string {
  const db = getDb();
  if (previousTokenHash) {
    db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE token_hash = ?`).run(previousTokenHash);
  }
  return issueSessionToken(userId, ipAddress, userAgent);
}

export function revokeAllUserSessions(userId: string): void {
  const db = getDb();
  db.prepare(`UPDATE sessions SET revoked_at = datetime('now') WHERE user_id = ? AND revoked_at IS NULL`).run(userId);
}

// ============================================================================
// AUDIT & SECURITY EVENT LOGGING
// ============================================================================

export function recordAuditLog(
  actorId: string | null,
  actorEmail: string | null,
  action: string,
  entityType: string,
  entityId: string | null,
  details: string,
  ipAddress: string | null = null
) {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO audit_logs (id, actor_id, actor_email, action, entity_type, entity_id, details, ip_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(uuid(), actorId, actorEmail, action, entityType, entityId, details, ipAddress);
  } catch (err) {
    console.error('Audit log write failed:', err);
  }
}

export function recordSecurityEvent(
  eventType: string,
  severity: 'INFO' | 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL',
  actorId: string | null,
  ipAddress: string | null,
  description: string
) {
  try {
    const db = getDb();
    db.prepare(
      `INSERT INTO security_events (id, event_type, severity, actor_id, ip_address, description)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(uuid(), eventType, severity, actorId, ipAddress, description);
  } catch (err) {
    console.error('Security event write failed:', err);
  }
}

// ============================================================================
// USER LOADING & AUTHENTICATION / AUTHORIZATION MIDDLEWARE
// ============================================================================

export function loadAuthUserById(userId: string): AuthUser | null {
  const db = getDb();
  const u = db
    .prepare(
      `SELECT u.id, u.email, u.email_verified, u.mfa_enabled, u.is_active,
              p.first_name, p.middle_name, p.last_name
       FROM users u
       LEFT JOIN user_profiles p ON p.user_id = u.id
       WHERE u.id = ?`
    )
    .get(userId) as
    | {
        id: string;
        email: string;
        email_verified: number;
        mfa_enabled: number;
        is_active: number;
        first_name: string | null;
        middle_name: string | null;
        last_name: string | null;
      }
    | undefined;

  if (!u || !u.is_active) return null;

  const roleRows = db
    .prepare(
      `SELECT r.code FROM user_roles ur
       JOIN roles r ON r.id = ur.role_id
       WHERE ur.user_id = ? AND ur.revoked_at IS NULL`
    )
    .all(userId) as Array<{ code: RoleCode }>;
  const roles = roleRows.map((r) => r.code);

  const permRows = db
    .prepare(
      `SELECT DISTINCT p.code
       FROM user_roles ur
       JOIN role_permissions rp ON rp.role_id = ur.role_id
       JOIN permissions p ON p.id = rp.permission_id
       WHERE ur.user_id = ? AND ur.revoked_at IS NULL`
    )
    .all(userId) as Array<{ code: string }>;
  const permissions = permRows.map((p) => p.code);

  const memberRow = db
    .prepare(
      `SELECT m.id, m.membership_number, m.category, m.status, m.good_standing,
              m.voting_eligible, m.joined_at, m.renewal_due_at,
              fb.name AS branch_name,
              mc.card_serial
       FROM members m
       LEFT JOIN family_branches fb ON fb.id = m.branch_id
       LEFT JOIN membership_cards mc ON mc.member_id = m.id AND mc.revoked = 0
       WHERE m.user_id = ?
       LIMIT 1`
    )
    .get(userId) as
    | {
        id: string;
        membership_number: string;
        category: 'REGULAR' | 'HONORARY' | 'YOUTH_PARTICIPANT';
        status: string;
        good_standing: number;
        voting_eligible: number;
        joined_at: string;
        renewal_due_at: string | null;
        branch_name: string | null;
        card_serial: string | null;
      }
    | undefined;

  return {
    id: u.id,
    email: u.email,
    emailVerified: Boolean(u.email_verified),
    mfaEnabled: Boolean(u.mfa_enabled),
    firstName: u.first_name || 'Member',
    middleName: u.middle_name,
    lastName: u.last_name || '',
    roles,
    permissions,
    membership: memberRow
      ? {
          id: memberRow.id,
          membershipNumber: memberRow.membership_number,
          category: memberRow.category,
          status: memberRow.status,
          goodStanding: Boolean(memberRow.good_standing),
          votingEligible: Boolean(memberRow.voting_eligible),
          joinedAt: memberRow.joined_at,
          renewalDueAt: memberRow.renewal_due_at,
          branchName: memberRow.branch_name,
          cardSerial: memberRow.card_serial,
        }
      : null,
  };
}

export interface AuthedRequest extends Request {
  authUser?: AuthUser;
  sessionTokenHash?: string;
}

export function attachOptionalAuth(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    next();
    return;
  }
  const rawToken = header.slice('Bearer '.length).trim();
  if (!rawToken) {
    next();
    return;
  }
  const tokenHash = hashToken(rawToken);
  const db = getDb();
  const sess = db
    .prepare(`SELECT user_id, expires_at, revoked_at FROM sessions WHERE token_hash = ?`)
    .get(tokenHash) as { user_id: string; expires_at: string; revoked_at: string | null } | undefined;

  if (!sess || sess.revoked_at || new Date(sess.expires_at).getTime() <= Date.now()) {
    next();
    return;
  }
  const user = loadAuthUserById(sess.user_id);
  if (user) {
    req.authUser = user;
    req.sessionTokenHash = tokenHash;
  }
  next();
}

export const attachSessionUser = attachOptionalAuth;

export function requireAuthAllowUnverified(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in to access this resource.' });
    return;
  }
  next();
}

function enforcePrivilegedOfficerMfa(req: AuthedRequest, res: Response): boolean {
  const enforcementEnabled =
    process.env.NODE_ENV === 'production' || process.env.PPLA_ENFORCE_OFFICER_MFA === 'true';
  if (!enforcementEnabled || !req.authUser) return true;

  const isPrivileged = req.authUser.roles.some((r) => PRIVILEGED_OFFICER_ROLES.has(r));
  const isMfaRoute =
    req.path.startsWith('/auth/mfa') || req.path === '/auth/me' || req.path === '/auth/logout';
  if (isPrivileged && !req.authUser.mfaEnabled && !isMfaRoute) {
    res.status(403).json({
      error: 'Multi-Factor Authentication (TOTP MFA) enrollment is mandatory for privileged officers.',
      code: 'MFA_ENROLLMENT_REQUIRED',
    });
    return false;
  }
  return true;
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in to access this resource.' });
    return;
  }
  if (!req.authUser.emailVerified) {
    res.status(403).json({
      error: 'Email verification is required before accessing PPLA institutional portals.',
      code: 'EMAIL_VERIFICATION_REQUIRED',
    });
    return;
  }
  if (!enforcePrivilegedOfficerMfa(req, res)) return;
  next();
}

export function requirePermission(...requiredPermissions: string[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!req.authUser.emailVerified) {
      res.status(403).json({
        error: 'Email verification is required before exercising institutional permissions.',
        code: 'EMAIL_VERIFICATION_REQUIRED',
      });
      return;
    }
    if (!enforcePrivilegedOfficerMfa(req, res)) return;
    const allowed = requiredPermissions.some((p) => req.authUser!.permissions.includes(p));
    if (!allowed) {
      recordSecurityEvent(
        'AUTHORIZATION_DENIED',
        'LOW',
        req.authUser.id,
        req.ip || null,
        `Denied access requiring [${requiredPermissions.join(', ')}] on ${req.method} ${req.path} for roles [${req.authUser.roles.join(', ')}]`
      );
      res.status(403).json({
        error: 'Insufficient institutional authority. This action requires an authorized governance or committee role.',
      });
      return;
    }
    next();
  };
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && email.length <= 254;
}

export function sanitizeText(value: unknown, maxLen = 2000): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}
