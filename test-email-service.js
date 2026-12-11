const assert = require('node:assert/strict');
const { createEmailService, escapeHtml } = require('./email-service');

assert.equal(escapeHtml('<Teacher & Co>'), '&lt;Teacher &amp; Co&gt;');

let captured;
const service = createEmailService({
  apiKey: 're_test',
  from: 'Markdown Mash <info@mail.example.com>',
  replyTo: 'info@example.com',
  fetchImpl: async (url, options) => {
    captured = { url, options };
    return { ok: true, status: 200, json: async () => ({ id: 'email_123' }) };
  }
});

(async () => {
  const result = await service.sendAccountVerification({
    to: 'teacher@example.com',
    displayName: '<Teacher>',
    inviteUrl: 'https://mash.example/admin.html#invite=secret',
    invitationId: 42,
    expiresAt: '2030-01-02T03:04:05.000Z'
  });
  assert.equal(result.id, 'email_123');
  assert.equal(captured.url, 'https://api.resend.com/emails');
  assert.equal(captured.options.headers['Idempotency-Key'], 'markdown-mash-verification-42');
  const body = JSON.parse(captured.options.body);
  assert.equal(body.reply_to, 'info@example.com');
  assert.match(body.html, /&lt;Teacher&gt;/);
  assert.doesNotMatch(body.html, /<Teacher>/);
  assert.match(body.text, /Wed, 02 Jan 2030 03:04:05 GMT/);
  assert.doesNotMatch(`${body.html}\n${body.text}`, /\$\s?\d/, 'the verification email names no price');

  const sent = await service.send({
    to: 'host@example.com',
    subject: 'A subject',
    html: '<p>Hello</p>',
    text: 'Hello',
    idempotencyKey: 'markdown-mash-test-7'
  });
  assert.deepEqual(sent, { id: 'email_123' });
  assert.equal(captured.url, 'https://api.resend.com/emails');
  assert.equal(captured.options.method, 'POST');
  assert.equal(captured.options.headers.Authorization, 'Bearer re_test');
  assert.equal(captured.options.headers['Idempotency-Key'], 'markdown-mash-test-7');
  assert.deepEqual(JSON.parse(captured.options.body), {
    from: 'Markdown Mash <info@mail.example.com>',
    reply_to: 'info@example.com',
    to: ['host@example.com'],
    subject: 'A subject',
    html: '<p>Hello</p>',
    text: 'Hello'
  });

  for (const idempotencyKey of [undefined, '', null]) {
    captured = undefined;
    await assert.rejects(
      () => service.send({ to: 'a@example.com', subject: 's', html: 'h', text: 't', idempotencyKey }),
      /An idempotency key is required/,
      `send() refuses idempotencyKey ${String(idempotencyKey)}`
    );
    assert.equal(captured, undefined, 'nothing is posted without an idempotency key');
  }

  const unconfigured = createEmailService({ apiKey: '', from: '', replyTo: '' });
  await assert.rejects(
    () => unconfigured.send({ to: 'a@example.com', subject: 's', html: 'h', text: 't', idempotencyKey: 'k' }),
    /Transactional email is not configured/
  );

  const failing = createEmailService({
    apiKey: 're_test',
    from: 'Markdown Mash <info@mail.example.com>',
    replyTo: 'info@example.com',
    fetchImpl: async () => ({ ok: false, status: 503, json: async () => ({}) })
  });
  await assert.rejects(
    () => failing.send({ to: 'a@example.com', subject: 's', html: 'h', text: 't', idempotencyKey: 'k' }),
    error => error.message === 'Unable to send email' && error.status === 503
  );
  await assert.rejects(
    () => failing.sendAccountVerification({ to: 'a@example.com', inviteUrl: 'https://x.example/', invitationId: 1 }),
    error => error.message === 'Unable to send verification email' && error.status === 503
  );
  console.log('Transactional email tests passed');
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
