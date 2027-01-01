import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { getDb, uuid } from './db.ts';
import type { AuthUser, RoleCode } from '../shared/types.ts';

// Runtime signing key (from env or ephemeral secure random fallback; never hardcoded)
const SESSION_PEPPER =
  process.env.PPLA_SESSION_SECRET && process.env.PPLA_SESSION_SECRET.trim().length >= 16
    ? process.env.PPLA_SESSION_SECRET.trim()
    : crypto.randomBytes(32).toString('hex');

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

// RFC 6238 TOTP (SHA-1, 30-second window, 6-digit code) for privileged officer MFA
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

// Simple in-memory sliding-window rate limiter per IP + route bucket
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function rateLimit(bucket: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    // Allow automated unit tests running on loopback to opt out only when explicit test env is active
    if (process.env.PPLA_DISABLE_RATE_LIMIT_FOR_TEST === 'true') {
      next();
      return;
    }
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${bucket}:${ip}`;
    const now = Date.now();
    const existing = rateBuckets.get(key);
    if (!existing || existing.resetAt <= now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      next();
      return;
    }
    existing.count += 1;
    if (existing.count > maxRequests) {
      recordSecurityEvent('RATE_LIMIT_EXCEEDED', 'MEDIUM', null, ip, `Rate limit exceeded on bucket ${bucket}`);
      res.status(429).json({ error: 'Too many requests. Please pause and try again shortly.' });
      return;
    }
    next();
  };
}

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
    .prepare(
      `SELECT user_id, expires_at, revoked_at FROM sessions WHERE token_hash = ?`
    )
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

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in to access this resource.' });
    return;
  }
  next();
}

export function requirePermission(...requiredPermissions: string[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.authUser) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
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
