const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

const mailerSendApiKey = Deno.env.get('MAILERSEND_API_KEY') ?? Deno.env.get('MAILERSEND_API_TOKEN');

type Recipient = { email: string; name?: string };

function json(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' }
  });
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
  if (!mailersendApiKey) return json({ error: 'MailerSend is not configured' }, 503);

  let payload: Record<string, unknown>;
  try {
    payload = await request.json();
  } catch {
    return json({ error: 'Request body must be valid JSON' }, 400);
  }

  const isTemplateEmail = typeof payload.template_id === 'string';
  const isCustomEmail = payload.from !== undefined && payload.to !== undefined;
  if (!isTemplateEmail && !isCustomEmail) {
    return json({ error: 'Provide either template_id or from/to/subject fields' }, 400);
  }

  let mailersendPayload: Record<string, unknown>;
  if (isTemplateEmail) {
    const email = typeof payload.email === 'string' ? payload.email : '';
    const templateId = String(payload.template_id || '');
    if (!email || !templateId) return json({ error: 'Provide both email and template_id' }, 400);

    mailersendPayload = {
      template_id: templateId,
      to: [{ email }],
      personalization: [{ email, data: payload.template_context ?? {} }]
    };
  } else {
    const from = payload.from as { email?: string; name?: string } | undefined;
    const to = payload.to as Recipient[] | undefined;
    const subject = typeof payload.subject === 'string' ? payload.subject : '';
    if (!from?.email || !Array.isArray(to) || !to.length || !subject) {
      return json({ error: 'Provide from, to, and subject fields' }, 400);
    }
    mailersendPayload = {
      from,
      to,
      subject,
      ...(payload.html ? { html: payload.html } : {}),
      ...(payload.text ? { text: payload.text } : {}),
      ...(Array.isArray(payload.bcc) && payload.bcc.length ? { bcc: payload.bcc } : {}),
      ...(Array.isArray(payload.attachments) && payload.attachments.length ? { attachments: payload.attachments } : {})
    };
  }

  try {
    const response = await fetch('https://api.mailersend.com/v1/email', {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        Authorization: `Bearer ${mailersendApiKey}`
      },
      body: JSON.stringify(mailersendPayload)
    });

    const responseText = await response.text();
    let details: unknown = null;
    try { details = responseText ? JSON.parse(responseText) : null; } catch { details = responseText; }
    if (response.status === 202) return json({ message: 'Email accepted by MailerSend', details });

    console.error('MailerSend error:', response.status, details);
    return json({ error: 'MailerSend rejected the email', details, status: response.status }, 502);
  } catch (error) {
    console.error('MailerSend request failed:', error);
    return json({ error: error instanceof Error ? error.message : 'MailerSend request failed' }, 502);
  }
});
