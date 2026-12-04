import test from 'node:test';
import assert from 'node:assert/strict';
import { describeRelayFailure } from '../src/verificationRelay.js';

test('a throttle keeps the server wording and stops the fallback', () => {
  const r = describeRelayFailure(429, { ok: false, step: 'throttle', error: 'We just sent one — check your inbox (and spam).' });
  assert.equal(r.blocked, true);
  assert.match(r.message, /just sent one/);
});

test('a missing address stops the fallback too', () => {
  const r = describeRelayFailure(400, { ok: false, step: 'account', error: 'This account has no email address to verify.' });
  assert.equal(r.blocked, true);
  assert.match(r.message, /no email address/);
});

test('each server step names itself, so a mail failure is not reported as a throttle', () => {
  const send = describeRelayFailure(502, { ok: false, step: 'send', error: 'ignored' });
  assert.equal(send.blocked, false);
  assert.equal(send.step, 'send');
  assert.match(send.message, /mail server refused/);
  assert.match(send.message, /\(send\)/);

  const link = describeRelayFailure(502, { ok: false, step: 'link' });
  assert.match(link.message, /verification link/);

  const config = describeRelayFailure(503, { ok: false, step: 'config' });
  assert.match(config.message, /not configured/);
});

test('unknown or empty responses fall through to the Firebase fallback quietly', () => {
  for (const [status, body] of [[500, null], [502, {}], [503, { step: 'mystery' }], [404, { error: 'nope' }]]) {
    const r = describeRelayFailure(status, body);
    assert.equal(r.blocked, false, `${status} must not block the fallback`);
    assert.equal(r.message, '', `${status} has no step to report`);
  }
});
