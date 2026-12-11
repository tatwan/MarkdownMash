function escapeHtml(value) {
  return String(value || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function createEmailService({
  apiKey,
  from,
  replyTo,
  apiUrl = 'https://api.resend.com/emails',
  fetchImpl = fetch
}) {
  const configured = Boolean(apiKey && from && replyTo);

  // One transactional email. The idempotency key makes a retried request
  // deliver at most once.
  async function send({ to, subject, html, text, idempotencyKey }) {
    if (!configured) throw new Error('Transactional email is not configured');
    // A missing key would be sent as one shared value, and the provider
    // would then drop later emails as duplicates.
    if (typeof idempotencyKey !== 'string' || !idempotencyKey) {
      throw new Error('An idempotency key is required to send email');
    }
    const response = await fetchImpl(apiUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey
      },
      body: JSON.stringify({ from, reply_to: replyTo, to: [to], subject, html, text })
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok || !payload.id) {
      const error = new Error('Unable to send email');
      error.status = response.status;
      throw error;
    }
    return { id: payload.id };
  }

  async function sendAccountVerification({
    to,
    displayName,
    inviteUrl,
    invitationId,
    expiresAt
  }) {
    if (!configured) throw new Error('Transactional email is not configured');
    const safeName = escapeHtml(displayName || 'Host');
    const safeUrl = escapeHtml(inviteUrl);
    const expiryCopy = expiresAt
      ? `This one-time link expires ${new Date(expiresAt).toUTCString()}.`
      : 'This one-time link expires soon.';
    const safeExpiryCopy = escapeHtml(expiryCopy);
    try {
      return await send({
        to,
        subject: 'Verify your Markdown Mash host account',
        html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#15172b">
          <h1 style="font-size:28px">Welcome to Markdown Mash</h1>
          <p>Hi ${safeName},</p>
          <p>Verify your email and create your host password to finish setting up your account.</p>
          <p style="margin:28px 0"><a href="${safeUrl}" style="background:#6d4aff;color:#fff;padding:13px 20px;border-radius:8px;text-decoration:none;font-weight:700">Verify my email</a></p>
          <p>${safeExpiryCopy} If you did not request it, you can ignore this email.</p>
          <p>Markdown Mash by Ensemble Methods</p>
        </div>`,
        text: `Hi ${displayName || 'Host'},\n\nVerify your email and create your Markdown Mash host password:\n${inviteUrl}\n\n${expiryCopy} If you did not request it, ignore this email.\n\nMarkdown Mash by Ensemble Methods`,
        idempotencyKey: `markdown-mash-verification-${invitationId}`
      });
    } catch (error) {
      if (!error.status) throw error;
      const verificationError = new Error('Unable to send verification email');
      verificationError.status = error.status;
      throw verificationError;
    }
  }

  return { configured, send, sendAccountVerification };
}

module.exports = { createEmailService, escapeHtml };
