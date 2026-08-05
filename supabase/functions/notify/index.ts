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

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const webhookSecret = Deno.env.get('NOTIFICATION_WEBHOOK_SECRET');
  if (!webhookSecret || request.headers.get('x-webhook-secret') !== webhookSecret) {
    return new Response('Unauthorized', { status: 401 });
  }
  const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const postmarkToken = Deno.env.get('POSTMARK_SERVER_TOKEN');
  const fromEmail = Deno.env.get('FROM_EMAIL') || 'procurement@rtg.co.zw';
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

  if (payload.send_email && postmarkToken) {
    const table = payload.supplier_id ? 'suppliers' : 'admin_users';
    const { data: recipient } = await supabase.from(table).select('email').eq('id', recipientId).single();
    if (recipient?.email) {
      await fetch('https://api.postmarkapp.com/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Postmark-Server-Token': postmarkToken },
        body: JSON.stringify({
          From: fromEmail,
          To: recipient.email,
          Subject: payload.title,
          TextBody: payload.message,
          MessageStream: 'outbound'
        })
      });
    }
  }
  return Response.json({ success: true });
});
