import test from 'node:test';
import assert from 'node:assert/strict';
import {
  needsEmailVerification,
  shouldGateOnVerification,
  skipEmailVerification,
  hasSkippedEmailVerification,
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

test('the verify screen is a prompt: skipping it lets the account in', () => {
  const restore = fakeStorage();
  try {
    const student = fbUser({ uid: 'skipme' });
    assert.equal(shouldGateOnVerification(student), true, 'shown on first sign-in');
    skipEmailVerification('skipme');
    assert.equal(hasSkippedEmailVerification('skipme'), true);
    assert.equal(shouldGateOnVerification(student), false, 'and not again after choosing to skip');
    // Another account on the same browser is unaffected.
    assert.equal(shouldGateOnVerification(fbUser({ uid: 'other' })), true);
  } finally {
    restore();
  }
});

test('a skipped account that then verifies is not gated either', () => {
  const restore = fakeStorage();
  try {
    skipEmailVerification('v1');
    assert.equal(shouldGateOnVerification(fbUser({ uid: 'v1', emailVerified: true })), false);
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
    assert.equal(shouldGateOnVerification(fbUser()), true);
  } finally {
    restore();
  }
});
