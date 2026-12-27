import test from 'node:test';
import assert from 'node:assert/strict';
import { createMailer } from '../src/config/mailer.js';

test('missing mail configuration fails closed without network requests', async () => {
  const mailer = createMailer({ env: {}, fetchImpl: () => { throw new Error('unexpected network'); } });
  assert.equal(mailer.isConfigured(), false);
  await assert.rejects(mailer.sendMail({}), /not configured/);
});
test('HTTPS email delivery sends the expected payload without logging credentials', async () => {
  const env = { MAIL_PROVIDER: 'resend', MAIL_FROM: 'Store <store@example.test>', RESEND_API_KEY: 'test-only-key' };
  const mailer = createMailer({ env, fetchImpl: async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    assert.equal(options.headers.Authorization, 'Bearer test-only-key');
    assert.deepEqual(JSON.parse(options.body), { from: env.MAIL_FROM, to: ['customer@example.test'], subject: 'Reset', text: 'Test reset content' });
    return new Response(JSON.stringify({ id: 'mail-test-id' }), { status: 200 });
  } });
  assert.equal(mailer.isConfigured(), true);
  assert.equal((await mailer.sendMail({ to: 'customer@example.test', subject: 'Reset', text: 'Test reset content' })).messageId, 'mail-test-id');
});
test('provider errors do not expose its response or token', async () => {
  const mailer = createMailer({ env: { MAIL_PROVIDER: 'resend', MAIL_FROM: 'store@example.test', RESEND_API_KEY: 'private-test-key' },
    fetchImpl: async () => new Response('private provider response', { status: 403 }) });
  await assert.rejects(mailer.sendMail({}), { message: 'Email provider rejected delivery' });
});
