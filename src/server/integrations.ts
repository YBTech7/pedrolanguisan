import { getDb, uuid } from './db.ts';
import type { IntegrationStatus } from '../shared/types.ts';

export function getIntegrationStatus(): IntegrationStatus {
  const db = getDb();
  const userCount = (db.prepare(`SELECT COUNT(*) as cnt FROM users`).get() as { cnt: number }).cnt;
  const settingsRows = db
    .prepare(`SELECT setting_key, setting_value FROM institutional_settings`)
    .all() as Array<{ setting_key: string; setting_value: string }>;
  const settingsMap = Object.fromEntries(settingsRows.map((r) => [r.setting_key, r.setting_value]));

  return {
    localSqliteActive: true,
    supabaseConfigured: Boolean(
      process.env.SUPABASE_URL?.trim() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
    ),
    resendConfigured: Boolean(process.env.RESEND_API_KEY?.trim()),
    paymentGatewayConfigured: Boolean(
      process.env.PPLA_PAYMENT_GATEWAY_PROVIDER?.trim() &&
        process.env.PPLA_PAYMENT_GATEWAY_SECRET?.trim()
    ),
    adminPasscodeConfigured: Boolean(process.env.PPLA_ADMIN_PASSCODE?.trim()),
    bootstrapRequired: userCount === 0,
    livePaymentsEnabled:
      settingsMap['live_payments_enabled'] === 'true' &&
      Boolean(process.env.PPLA_PAYMENT_GATEWAY_SECRET?.trim()),
    bindingElectronicElectionsEnabled:
      settingsMap['binding_electronic_elections_enabled'] === 'true',
  };
}

/**
 * Transactional email interface (Resend adapter).
 * Never claims email was delivered externally if RESEND_API_KEY is not configured;
 * records accurate queue/configuration status in email_logs.
 */
export async function dispatchInstitutionalEmail(params: {
  to: string;
  templateName: string;
  subject: string;
  textBody: string;
}): Promise<{ delivered: boolean; status: string }> {
  const db = getDb();
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const fromAddress = process.env.PPLA_EMAIL_FROM?.trim() || 'notifications@ppla.org.ph';

  if (!apiKey) {
    db.prepare(
      `INSERT INTO email_logs (id, recipient_email, template_name, subject, delivery_status, provider_response)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(
      uuid(),
      params.to,
      params.templateName,
      params.subject,
      'QUEUED_RESEND_NOT_CONFIGURED',
      'RESEND_API_KEY is not configured in server environment; logged locally for review.'
    );
    return { delivered: false, status: 'QUEUED_RESEND_NOT_CONFIGURED' };
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromAddress,
        to: [params.to],
        subject: params.subject,
        text: params.textBody,
      }),
    });
    const bodyText = await response.text();
    const status = response.ok ? 'DELIVERED' : `PROVIDER_ERROR_${response.status}`;
    db.prepare(
      `INSERT INTO email_logs (id, recipient_email, template_name, subject, delivery_status, provider_response)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(uuid(), params.to, params.templateName, params.subject, status, bodyText.slice(0, 500));
    return { delivered: response.ok, status };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Network error';
    db.prepare(
      `INSERT INTO email_logs (id, recipient_email, template_name, subject, delivery_status, provider_response)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(uuid(), params.to, params.templateName, params.subject, 'DELIVERY_FAILED', msg.slice(0, 500));
    return { delivered: false, status: 'DELIVERY_FAILED' };
  }
}
