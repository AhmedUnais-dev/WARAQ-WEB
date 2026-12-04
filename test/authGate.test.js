import test from 'node:test';
import assert from 'node:assert/strict';
import { needsEmailVerification } from '../src/authGate.js';

const fbUser = (over) => ({
  uid: 'u1',
  email: 'someone@example.com',
  emailVerified: false,
  providerData: [{ providerId: 'password' }],
  ...over,
});

test('an unverified password account must verify', () => {
  assert.equal(needsEmailVerification(fbUser()), true);
});

test('a verified password account passes', () => {
  assert.equal(needsEmailVerification(fbUser({ emailVerified: true })), false);
});

test('Google accounts are never gated', () => {
  assert.equal(needsEmailVerification(fbUser({ providerData: [{ providerId: 'google.com' }] })), false);
  assert.equal(needsEmailVerification(fbUser({ emailVerified: true, providerData: [{ providerId: 'google.com' }] })), false);
});

test('a Google account that later added a password is still gated until verified', () => {
  const mixed = fbUser({ providerData: [{ providerId: 'google.com' }, { providerId: 'password' }] });
  assert.equal(needsEmailVerification(mixed), true);
});

test('missing session or provider data does not lock anyone out', () => {
  assert.equal(needsEmailVerification(null), false);
  assert.equal(needsEmailVerification(undefined), false);
  assert.equal(needsEmailVerification(fbUser({ providerData: [] })), false);
  assert.equal(needsEmailVerification(fbUser({ providerData: undefined })), false);
});
