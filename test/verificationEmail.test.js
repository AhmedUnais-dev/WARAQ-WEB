import test from 'node:test';
import assert from 'node:assert/strict';
import { renderVerificationEmail } from '../reminders/verificationEmail.js';

const LINK = 'https://waraq-cf171.firebaseapp.com/__/auth/action?mode=verifyEmail&oobCode=abc123&apiKey=k';

test('the email names WARAQ and carries the Firebase verification link', () => {
  const mail = renderVerificationEmail({ name: 'Ayesha Khan', email: 'ayesha@example.com', link: LINK });
  assert.match(mail.subject, /verify/i);
  assert.match(mail.html, /WARAQ/);
  assert.ok(mail.html.includes(`href="${LINK.replace(/&/g, '&amp;')}"`), 'button points at the action link');
  assert.ok(mail.html.includes('ayesha@example.com'));
  assert.ok(mail.text.includes(LINK), 'plain-text part keeps the paste-able link');
  assert.match(mail.text, /Verify my email/);
});

test('the greeting uses the first name only, and falls back to "there"', () => {
  const named = renderVerificationEmail({ name: 'Ayesha Khan', email: 'a@b.com', link: LINK });
  assert.match(named.text, /^Hi Ayesha,/);
  const anonymous = renderVerificationEmail({ name: '', email: 'a@b.com', link: LINK });
  assert.match(anonymous.text, /^Hi there,/);
});

test('a hostile display name cannot inject markup', () => {
  // No spaces: only the first word of a display name reaches the greeting, so a
  // single token is the case that would actually carry a whole tag through.
  const mail = renderVerificationEmail({
    name: '<script>alert(1)</script>',
    email: 'x"@example.com',
    link: LINK,
  });
  assert.ok(!mail.html.includes('<script>'), 'raw tag is escaped');
  assert.ok(mail.html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'), 'escaped form is present');
  assert.ok(mail.html.includes('x&quot;@example.com'));
});

test('the email states what verifying unlocks and that the link expires', () => {
  const mail = renderVerificationEmail({ name: 'Bilal', email: 'bilal@example.com', link: LINK });
  assert.match(mail.html, /AI Tutor/);
  assert.match(mail.html, /Exam Coach/);
  assert.match(mail.text, /expires/);
});

test('a missing link or address is a bug, not a silent send', () => {
  assert.throws(() => renderVerificationEmail({ email: 'a@b.com', link: '' }), TypeError);
  assert.throws(() => renderVerificationEmail({ email: '', link: LINK }), TypeError);
});
