import { createHmac, timingSafeEqual } from 'node:crypto';

const sign = (uid, secret) => createHmac('sha256', secret).update(uid).digest('base64url');

/** Returns a function that builds a signed one-click unsubscribe link for a user id. */
export function unsubscribeUrlFor(baseUrl, secret) {
  if (!secret) throw new Error('UNSUBSCRIBE_SECRET is not set');
  return (uid) => `${baseUrl}/api/unsubscribe?u=${encodeURIComponent(uid)}&t=${sign(uid, secret)}`;
}

export function verifyUnsubscribe(uid, token, secret) {
  if (!secret || typeof uid !== 'string' || typeof token !== 'string' || !uid) return false;
  const expected = Buffer.from(sign(uid, secret));
  const given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
