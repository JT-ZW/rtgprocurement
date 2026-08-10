import { env } from '$env/dynamic/private';

type MailRecipient = { email: string; name?: string };

const escapeHtml = (value: string) => value.replace(/[&<>\"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', "'": '&#39;' }[character] || character));

export async function sendTransactionalEmail(input: {
  to: MailRecipient;
  subject: string;
  html: string;
  text: string;
}) {
  const token = env.MAILERSEND_API_TOKEN || env.MAILERSEND_API_KEY;
  const fromEmail = env.MAILERSEND_FROM_EMAIL;
  if (!token || !fromEmail) return { sent: false, skipped: true };

  const response = await fetch('https://api.mailersend.com/v1/email', {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      from: { email: fromEmail, name: env.MAILERSEND_FROM_NAME || 'RTG Supplier Portal' },
      to: [{ email: input.to.email, name: input.to.name }],
      subject: input.subject,
      html: input.html,
      text: input.text
    })
  });
  if (!response.ok) throw new Error(`MailerSend returned ${response.status}`);
  return { sent: true, skipped: false };
}

export function applicationSubmittedTemplate(companyName: string, portalUrl: string) {
  const safeCompany = escapeHtml(companyName);
  const safePortal = escapeHtml(portalUrl);
  return {
    subject: `RTG supplier application received — ${companyName}`,
    html: `<div style="font-family:Arial,sans-serif;color:#14243b;max-width:620px;margin:auto"><h1 style="color:#0877b8">Rainbow Tourism Group</h1><p>Hello,</p><p>We have received the supplier application for <strong>${safeCompany}</strong>.</p><p>Our procurement team will review the information and documents supplied. You can sign in to view progress here:</p><p><a href="${safePortal}" style="background:#704018;color:#fff;padding:12px 18px;text-decoration:none;border-radius:6px">Open supplier portal</a></p><p>Regards,<br/>RTG Procurement</p></div>`,
    text: `Rainbow Tourism Group\n\nWe received the supplier application for ${companyName}.\n\nOpen the supplier portal: ${portalUrl}\n\nRTG Procurement`
  };
}
