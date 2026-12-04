import test from 'node:test';
import assert from 'node:assert/strict';
import {
  needsEmailVerification,
  shouldGateOnVerification,
  skipEmailVerification,
  hasSkippedEmailVerification,
  EMAIL_VERIFICATION_GATE,
} from '../src/authGate.js';

// Minimal localStorage so the skip flag can be tested outside a browser.
function fakeStorage() {
  const map = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k),
    },
  });
  return () => {
    if (original) Object.defineProperty(globalThis, 'localStorage', original);
    else delete globalThis.localStorage;
  };
}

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

test('the owner switched the gate off: an unverified password account goes straight in', () => {
  const restore = fakeStorage();
  try {
    if (!EMAIL_VERIFICATION_GATE) {
      assert.equal(needsEmailVerification(fbUser({ uid: 'plain' })), true, 'the rule still knows it is unproven');
      assert.equal(shouldGateOnVerification(fbUser({ uid: 'plain' })), false, 'but nothing blocks it');
    }
    // With the gate on, the skip path still works as designed.
    skipEmailVerification('skipme');
    assert.equal(shouldGateOnVerification(fbUser({ uid: 'skipme' })), false);
  } finally {
    restore();
  }
});

test('the gate can only ever be a prompt, never a trap', () => {
  const restore = fakeStorage();
  try {
    skipEmailVerification('v1');
    assert.equal(shouldGateOnVerification(fbUser({ uid: 'v1', emailVerified: true })), false);
    // Either the master switch is off, or skipping is remembered — both let in.
    assert.equal(shouldGateOnVerification(fbUser({ uid: 'v1' })), false);
  } finally {
    restore();
  }
});

test('no storage (private mode) never throws, and skipping just is not remembered', () => {
  const restore = fakeStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem() { throw new Error('blocked'); },
      setItem() { throw new Error('blocked'); },
    },
  });
  try {
    assert.doesNotThrow(() => skipEmailVerification('u1'));
    assert.equal(hasSkippedEmailVerification('u1'), false);
    // No stored skip flag must not turn into a lockout either way.
    assert.equal(shouldGateOnVerification(fbUser()), EMAIL_VERIFICATION_GATE);
  } finally {
    restore();
  }
});
