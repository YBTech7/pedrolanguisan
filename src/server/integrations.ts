import crypto from 'node:crypto';
import { getDb } from './db.ts';
import type { IntegrationStatus, ServiceState } from '../shared/types.ts';

function uuid(): string {
  return crypto.randomUUID();
}

export function getIntegrationStatus(): IntegrationStatus {
  const db = getDb();
  const userCount = (db.prepare(`SELECT COUNT(*) as cnt FROM users`).get() as { cnt: number }).cnt;
  const settingsRows = db
    .prepare(
      `SELECT setting_key, setting_value FROM institutional_settings
       WHERE setting_key IN ('live_payments_enabled', 'binding_electronic_elections_enabled')`
    )
    .all() as Array<{ setting_key: string; setting_value: string }>;

  const settingsMap = new Map(settingsRows.map((r) => [r.setting_key, r.setting_value]));
  const databaseUrlConfigured = Boolean((process.env.DATABASE_URL || '').trim());
  const supabaseUrlConfigured = Boolean((process.env.SUPABASE_URL || '').trim());
  const supabaseKeyConfigured = Boolean((process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim());
  const supabaseConfigured = Boolean(databaseUrlConfigured || (supabaseUrlConfigured && supabaseKeyConfigured));
  const resendConfigured = Boolean((process.env.RESEND_API_KEY || '').trim());
  const paymentGatewayConfigured = Boolean(
    (process.env.PPLA_PAYMENT_GATEWAY_SECRET || '').trim() &&
      (process.env.PPLA_PAYMENT_GATEWAY_PROVIDER || '').trim()
  );
  const backupEncryptionConfigured = Boolean(
    (process.env.PPLA_BACKUP_ENCRYPTION_KEY || '').trim().length >= 16
  );

  // Check most recent Resend email attempt for honest operational/failed state
  let resendState: ServiceState = 'NOT CONFIGURED';
  if (resendConfigured) {
    const lastEmail = db
      .prepare(
        `SELECT delivery_status FROM email_logs
         WHERE delivery_status IN ('SENT_VIA_RESEND', 'RESEND_FAILED')
         ORDER BY created_at DESC LIMIT 1`
      )
      .get() as { delivery_status: string } | undefined;
    if (!lastEmail) resendState = 'CONFIGURED';
    else resendState = lastEmail.delivery_status === 'SENT_VIA_RESEND' ? 'OPERATIONAL' : 'FAILED';
  }

  return {
    localSqliteActive: true,
    databaseEngine: databaseUrlConfigured ? 'postgresql-configured' : 'sqlite-local',
    databaseState: databaseUrlConfigured ? 'CONFIGURED' : 'OPERATIONAL',
    supabaseConfigured,
    supabaseState: supabaseConfigured ? 'CONFIGURED' : 'NOT CONFIGURED',
    resendConfigured,
    resendState,
    paymentGatewayConfigured,
    paymentGatewayState: paymentGatewayConfigured ? 'CONFIGURED' : 'NOT CONFIGURED',
    backupEncryptionConfigured,
    backupEncryptionState: backupEncryptionConfigured ? 'CONFIGURED' : 'NOT CONFIGURED',
    adminPasscodeConfigured: Boolean((process.env.PPLA_ADMIN_PASSCODE || '').trim()),
    bootstrapRequired: userCount === 0,
    livePaymentsEnabled: paymentGatewayConfigured && settingsMap.get('live_payments_enabled') === 'true',
    bindingElectronicElectionsEnabled: settingsMap.get('binding_electronic_elections_enabled') === 'true',
  };
}

export type InstitutionalEmailTemplate =
  | 'EMAIL_VERIFICATION'
  | 'PASSWORD_RESET'
  | 'MEMBERSHIP_APPLICATION_SUBMITTED'
  | 'MEMBERSHIP_STAGE_UPDATED'
  | 'MEMBERSHIP_DECISION'
  | 'MEMBERSHIP_RENEWAL_NOTICE'
  | 'GOVERNANCE_MEETING_NOTICE'
  | 'ELECTION_NOTICE'
  | 'DONATION_OFFICIAL_RECEIPT'
  | 'OFFICER_SECURITY_ALERT';

export function buildInstitutionalEmailHtml(params: {
  heading: string;
  recipientName?: string;
  bodyLines: string[];
  highlightCode?: string;
  footerNote?: string;
}): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const greeting = params.recipientName ? `<p>Dear ${esc(params.recipientName)},</p>` : '';
  const body = params.bodyLines.map((l) => `<p style="margin:0 0 12px;line-height:1.6;">${esc(l)}</p>`).join('');
  const codeBlock = params.highlightCode
    ? `<div style="margin:18px 0;padding:14px 18px;background:#F2E8D5;border:1px solid #C6A15B;font-family:monospace;font-size:15px;letter-spacing:1px;color:#390B19;"><strong>${esc(params.highlightCode)}</strong></div>`
    : '';
  const footer = esc(
    params.footerNote ||
      'Pedro Perlas Languisan Association (PPLA) — Honoring Our Ancestors. Preserving Our Heritage. Empowering Future Generations.'
  );
  const baseUrl = (process.env.APP_URL || 'https://ybtech7.github.io/pedrolanguisan').replace(/\/+$/, '');
  const logoUrl = `${baseUrl}/assets/branding/ppla-official-emblem.png`;
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#FAF6EE;color:#242020;font-family:Georgia,serif;">
    <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border:1px solid #C6A15B;">
      <div style="background:#350D19;color:#F8F5EC;padding:20px 24px;border-bottom:3px solid #D4AF37;">
        <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="width:100%;">
          <tr>
            <td style="width:72px;vertical-align:middle;padding-right:16px;">
              <img src="${esc(logoUrl)}" alt="Official Pedro Perlas Languisan Association Heritage Emblem" width="64" height="64" style="display:block;width:64px;height:64px;object-fit:contain;" />
            </td>
            <td style="vertical-align:middle;">
              <div style="font-size:11px;letter-spacing:2px;color:#F3D373;text-transform:uppercase;">Pedro Perlas Languisan Association (PPLA)</div>
              <h2 style="margin:6px 0 0;font-size:20px;color:#F2E8D5;">${esc(params.heading)}</h2>
            </td>
          </tr>
        </table>
      </div>
      <div style="padding:24px;font-family:Arial,sans-serif;font-size:14px;">
        ${greeting}${body}${codeBlock}
      </div>
      <div style="padding:14px 24px;background:#F2E8D5;border-top:1px solid #C6A15B;font-family:Arial,sans-serif;font-size:11px;color:#79533C;">
        ${footer}
      </div>
    </div>
  </body></html>`;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Dispatches transactional email via Resend when `RESEND_API_KEY` is configured.
 * Includes duplicate-send suppression (`dedupeKey`) and exponential backoff retry (up to 3 attempts).
 * Never fabricates live email delivery when unconfigured; logs honestly as `NOT_CONFIGURED_LOCAL_LOG`.
 */
export async function dispatchInstitutionalEmail(params: {
  recipientEmail: string;
  templateName: InstitutionalEmailTemplate | string;
  subject: string;
  htmlBody: string;
  dedupeKey?: string;
}): Promise<{ delivered: boolean; deduplicated?: boolean; status: string; providerMessage: string }> {
  const db = getDb();

  if (params.dedupeKey) {
    const existing = db
      .prepare(
        `SELECT id, delivery_status FROM email_logs
         WHERE dedupe_key = ? AND delivery_status IN ('SENT_VIA_RESEND', 'NOT_CONFIGURED_LOCAL_LOG')
         LIMIT 1`
      )
      .get(params.dedupeKey) as { id: string; delivery_status: string } | undefined;
    if (existing) {
      return {
        delivered: existing.delivery_status === 'SENT_VIA_RESEND',
        deduplicated: true,
        status: 'DEDUPLICATED_SKIPPED',
        providerMessage: `Duplicate email suppressed for key ${params.dedupeKey}.`,
      };
    }
  }

  const apiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromAddress = (process.env.PPLA_EMAIL_FROM || 'notifications@ppla.org.ph').trim();

  if (!apiKey) {
    const status = 'NOT_CONFIGURED_LOCAL_LOG';
    const providerMessage = 'RESEND_API_KEY is not configured; transactional email logged locally only.';
    db.prepare(
      `INSERT INTO email_logs (id, recipient_email, template_name, subject, delivery_status, provider_response, dedupe_key, attempts)
       VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
    ).run(
      uuid(),
      params.recipientEmail,
      params.templateName,
      params.subject,
      status,
      providerMessage,
      params.dedupeKey || null
    );
    return { delivered: false, status, providerMessage };
  }

  const maxAttempts = 3;
  let lastError = 'Unknown delivery error';

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.recipientEmail],
          subject: params.subject,
          html: params.htmlBody,
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const responseText = await response.text();
      if (response.ok) {
        db.prepare(
          `INSERT INTO email_logs (id, recipient_email, template_name, subject, delivery_status, provider_response, dedupe_key, attempts)
           VALUES (?, ?, ?, ?, 'SENT_VIA_RESEND', ?, ?, ?)`
        ).run(
          uuid(),
          params.recipientEmail,
          params.templateName,
          params.subject,
          responseText.slice(0, 500),
          params.dedupeKey || null,
          attempt
        );
        return { delivered: true, status: 'SENT_VIA_RESEND', providerMessage: responseText.slice(0, 200) };
      }

      lastError = `HTTP ${response.status}: ${responseText.slice(0, 300)}`;
      // Retry only on transient rate-limit or 5xx server failures
      if (response.status !== 429 && response.status < 500) {
        break;
      }
    } catch (err: any) {
      lastError = String(err?.message || err);
    }

    if (attempt < maxAttempts) {
      await sleep(250 * Math.pow(2, attempt - 1));
    }
  }

  db.prepare(
    `INSERT INTO email_logs (id, recipient_email, template_name, subject, delivery_status, provider_response, dedupe_key, attempts)
     VALUES (?, ?, ?, ?, 'RESEND_FAILED', ?, ?, ?)`
  ).run(
    uuid(),
    params.recipientEmail,
    params.templateName,
    params.subject,
    lastError.slice(0, 500),
    params.dedupeKey || null,
    maxAttempts
  );

  return { delivered: false, status: 'RESEND_FAILED', providerMessage: lastError.slice(0, 200) };
}
