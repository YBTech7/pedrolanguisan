import crypto from 'node:crypto';
import { Pool } from 'pg';
import { getDb, resetDbConnectionForTests } from './db.ts';
import type { DatabaseHealthStatus } from '../shared/types.ts';

/**
 * PPLA Unified Database Abstraction Layer
 *
 * - Provides atomic SQL transactions (`withTransaction`) with savepoint nesting support.
 * - Provides atomic institutional document numbering (`nextInstitutionalSequence`) eliminating
 *   all `SELECT COUNT(*) + 1` race conditions.
 * - Provides exact integer centavo monetary arithmetic (`toCentavos` / `fromCentavos`).
 * - Provides idempotency key tracking (`checkIdempotencyKey` / `saveIdempotencyResult`).
 * - Provides live PostgreSQL (`pg.Pool`) connectivity monitoring when `DATABASE_URL` is set,
 *   while maintaining full local SQLite operational fidelity for local dev, CI, and sandboxes.
 */

let pgPool: Pool | null = null;
let pgPoolUrl = '';
let transactionDepth = 0;

function getOrCreatePgPool(): Pool | null {
  const url = (process.env.DATABASE_URL || '').trim();
  if (!url) return null;
  if (pgPool && pgPoolUrl === url) return pgPool;
  if (pgPool) {
    pgPool.end().catch(() => undefined);
  }
  pgPoolUrl = url;
  pgPool = new Pool({
    connectionString: url,
    max: 10,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    ssl: url.includes('localhost') || url.includes('127.0.0.1') ? false : { rejectUnauthorized: true },
  });
  return pgPool;
}

/**
 * Executes `fn` inside an atomic SQLite transaction (`BEGIN IMMEDIATE`).
 * Supports safe nested calls using SQL SAVEPOINTs so composable helpers remain atomic.
 */
export function withTransaction<T>(fn: () => T): T {
  const db = getDb();
  if (transactionDepth === 0) {
    db.exec('BEGIN IMMEDIATE');
    transactionDepth += 1;
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore secondary rollback error if transaction already closed
      }
      throw err;
    } finally {
      transactionDepth -= 1;
    }
  } else {
    const sp = `ppla_sp_${transactionDepth}`;
    db.exec(`SAVEPOINT ${sp}`);
    transactionDepth += 1;
    try {
      const result = fn();
      db.exec(`RELEASE SAVEPOINT ${sp}`);
      return result;
    } catch (err) {
      try {
        db.exec(`ROLLBACK TO SAVEPOINT ${sp}`);
        db.exec(`RELEASE SAVEPOINT ${sp}`);
      } catch {
        // Ignore secondary savepoint cleanup error
      }
      throw err;
    } finally {
      transactionDepth -= 1;
    }
  }
}

/**
 * Atomically reserves and returns the next formatted institutional sequence number.
 * Eliminates race conditions and deleted-row collisions from `COUNT(*) + 1`.
 */
export function nextInstitutionalSequence(
  sequenceKey: string,
  prefix: string,
  padWidth = 4
): string {
  return withTransaction(() => {
    const db = getDb();
    const now = new Date().toISOString();
    const row = db
      .prepare(
        `INSERT INTO institutional_sequences (sequence_key, last_value, updated_at)
         VALUES (?, 1, ?)
         ON CONFLICT(sequence_key) DO UPDATE
           SET last_value = institutional_sequences.last_value + 1,
               updated_at = excluded.updated_at
         RETURNING last_value`
      )
      .get(sequenceKey, now) as { last_value: number };
    return `${prefix}-${String(row.last_value).padStart(padWidth, '0')}`;
  });
}

// ============================================================================
// EXACT INTEGER CENTAVO MONETARY ARITHMETIC (Eliminates JS IEEE-754 float drift)
// ============================================================================

export function toCentavos(amount: number): number {
  if (!Number.isFinite(amount)) {
    throw new Error('Invalid monetary amount.');
  }
  return Math.round(amount * 100);
}

export function fromCentavos(centavos: number): number {
  return Math.round(centavos) / 100;
}

export function sumMoney(amounts: Array<number | null | undefined>): number {
  let totalCentavos = 0;
  for (const val of amounts) {
    if (typeof val === 'number' && Number.isFinite(val)) {
      totalCentavos += toCentavos(val);
    }
  }
  return fromCentavos(totalCentavos);
}

export function subtractMoney(a: number, b: number): number {
  return fromCentavos(toCentavos(a) - toCentavos(b));
}

// ============================================================================
// IDEMPOTENCY KEY STORE (Prevents duplicate financial receipts / disbursements)
// ============================================================================

export function checkIdempotencyKey(
  rawKey: string | undefined,
  scope: string,
  actorId: string
): { hit: true; statusCode: number; body: unknown } | { hit: false; normalizedKey: string | null } {
  const key = (rawKey || '').trim();
  if (!key) return { hit: false, normalizedKey: null };
  if (key.length > 128) {
    throw new Error('Idempotency-Key header exceeds maximum length (128 characters).');
  }
  const db = getDb();
  const row = db
    .prepare(
      `SELECT status_code, response_json
       FROM idempotency_keys
       WHERE idempotency_key = ? AND scope = ? AND actor_id = ?`
    )
    .get(key, scope, actorId) as { status_code: number; response_json: string } | undefined;

  if (row) {
    return {
      hit: true,
      statusCode: row.status_code,
      body: JSON.parse(row.response_json),
    };
  }
  return { hit: false, normalizedKey: key };
}

export function saveIdempotencyResult(
  normalizedKey: string | null,
  scope: string,
  actorId: string,
  statusCode: number,
  body: unknown
): void {
  if (!normalizedKey) return;
  const db = getDb();
  db.prepare(
    `INSERT OR IGNORE INTO idempotency_keys (id, idempotency_key, scope, actor_id, status_code, response_json, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(
    crypto.randomUUID(),
    normalizedKey,
    scope,
    actorId,
    statusCode,
    JSON.stringify(body),
    new Date().toISOString()
  );
}

// ============================================================================
// DATABASE HEALTH MONITORING & GRACEFUL SHUTDOWN
// ============================================================================

export async function getDatabaseHealth(): Promise<DatabaseHealthStatus> {
  const db = getDb();
  const integrityRow = db.prepare(`PRAGMA integrity_check`).get() as { integrity_check: string };
  const appliedMigrations = db
    .prepare(`SELECT version, name, applied_at FROM schema_migrations ORDER BY version ASC`)
    .all() as Array<{ version: string; name: string; applied_at: string }>;

  const coreTables = [
    'users',
    'members',
    'membership_applications',
    'ancestors',
    'heritage_records',
    'committees',
    'trustees',
    'elections',
    'donations',
    'expenses',
    'disbursements',
    'receipts',
    'programs',
    'audit_logs',
    'security_events',
    'backup_artifacts',
  ];

  const tableCounts: Record<string, number> = {};
  for (const tbl of coreTables) {
    try {
      const row = db.prepare(`SELECT COUNT(*) as cnt FROM ${tbl}`).get() as { cnt: number };
      tableCounts[tbl] = row.cnt;
    } catch {
      tableCounts[tbl] = 0;
    }
  }

  const postgresConfigured = Boolean((process.env.DATABASE_URL || '').trim());
  let postgresConnected = false;
  let postgresError: string | null = null;

  if (postgresConfigured) {
    const pool = getOrCreatePgPool();
    if (pool) {
      try {
        await pool.query('SELECT 1');
        postgresConnected = true;
      } catch (err: any) {
        postgresConnected = false;
        postgresError = err?.message ? String(err.message).slice(0, 180) : 'PostgreSQL connection check failed';
      }
    }
  }

  return {
    // The application query layer still uses node:sqlite. DATABASE_URL currently enables
    // a connectivity probe only; it does not make PostgreSQL the authoritative runtime.
    engine: 'sqlite-local',
    sqliteIntegrity: integrityRow.integrity_check,
    postgresConfigured,
    postgresConnected,
    postgresError,
    appliedMigrations,
    tableCounts,
    checkedAt: new Date().toISOString(),
  };
}

export async function closeDatabaseConnections(): Promise<void> {
  if (pgPool) {
    try {
      await pgPool.end();
    } catch {
      // Ignore pool close errors during shutdown
    }
    pgPool = null;
    pgPoolUrl = '';
  }
  resetDbConnectionForTests();
}
