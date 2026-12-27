// Mail is sent through a small Google Apps Script running in the admin's Gmail account (see
// docs/mail-relay.gs). It works over HTTPS, so hosts that block SMTP ports can still send.
export const mailConfigured = () => Boolean(process.env.MAIL_WEBHOOK_URL && process.env.MAIL_WEBHOOK_SECRET);

export async function sendMail({ to, subject, text }) {
  if (!mailConfigured()) throw new Error('Mail is not configured');
  const response = await fetch(process.env.MAIL_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ secret: process.env.MAIL_WEBHOOK_SECRET, to, subject, text }),
    signal: AbortSignal.timeout(20_000),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || !body?.ok) throw new Error(`Mail relay rejected the message (${body?.error || response.status})`);
}
