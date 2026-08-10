import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type NotificationPayload = {
  supplier_id?: string;
  admin_id?: string;
  type: string;
  title: string;
  message: string;
  action_url?: string;
  send_email?: boolean;
};

type Recipient = { email: string; name?: string };

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[character] || character));
}

function notificationHtml(title: string, message: string, actionUrl?: string) {
  const safeTitle = escapeHtml(title);
  const safeMessage = escapeHtml(message).replace(/\n/g, '<br />');
  const safeActionUrl = actionUrl && /^\//.test(actionUrl) ? escapeHtml(actionUrl) : null;
  return `<div style="font-family:Arial,sans-serif;color:#14243b;max-width:620px;margin:auto"><h1 style="color:#0877b8">Rainbow Tourism Group</h1><h2>${safeTitle}</h2><p>${safeMessage}</p>${safeActionUrl ? `<p><a href="${safeActionUrl}" style="background:#704018;color:#fff;padding:12px 18px;text-decoration:none;border-radius:6px">Open supplier portal</a></p>` : ''}<p>Regards,<br/>RTG Procurement</p></div>`;
}

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const webhookSecret = Deno.env.get('NOTIFICATION_WEBHOOK_SECRET');
  if (!webhookSecret || request.headers.get('x-webhook-secret') !== webhookSecret) {
    return new Response('Unauthorized', { status: 401 });
  }
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const mailerSendApiKey = Deno.env.get('MAILERSEND_API_KEY') ?? Deno.env.get('MAILERSEND_API_TOKEN');
  const fromEmail = Deno.env.get('MAILERSEND_FROM_EMAIL') || Deno.env.get('FROM_EMAIL') || 'procurement@rtg.co.zw';
  const fromName = Deno.env.get('MAILERSEND_FROM_NAME') || 'RTG Procurement';
  const payload = await request.json() as NotificationPayload;
  const supabase = createClient(supabaseUrl, serviceKey);

  const recipientType = payload.supplier_id ? 'vendor' : 'admin';
  const recipientId = payload.supplier_id || payload.admin_id;
  if (!recipientId) return Response.json({ error: 'A recipient is required' }, { status: 400 });

  const { error } = await supabase.from('notifications').insert({
    recipient_id: recipientId,
    recipient_type: recipientType,
    type: payload.type,
    title: payload.title,
    message: payload.message,
    action_url: payload.action_url || null,
    send_email: payload.send_email || false
  });
  if (error) return Response.json({ error: error.message }, { status: 400 });

  if (payload.send_email && mailerSendApiKey) {
    const table = payload.supplier_id ? 'suppliers' : 'admin_users';
    const { data: recipient } = await supabase.from(table).select('email,full_name,company_name').eq('id', recipientId).single();
    if (recipient?.email) {
      const subject = payload.title || 'RTG Procurement notification';
      const html = notificationHtml(subject, payload.message, payload.action_url);
      const response = await fetch('https://api.mailersend.com/v1/email', {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          Authorization: `Bearer ${mailerSendApiKey}`
        },
        body: JSON.stringify({
          from: { email: fromEmail, name: fromName },
          to: [{ email: recipient.email, name: recipient.full_name || recipient.company_name || undefined } satisfies Recipient],
          subject,
          html,
          text: payload.message
        })
      });
      if (!response.ok) console.error('MailerSend notification failed:', response.status, await response.text());
    }
  }
  return Response.json({ success: true });
});
