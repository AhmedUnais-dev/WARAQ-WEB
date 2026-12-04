import test from 'node:test';
import assert from 'node:assert/strict';
import { emailProblem, isValidEmail } from '../src/emailCheck.js';

test('accepts addresses a person would actually type', () => {
  for (const value of [
    'ahmed.unais@gmail.com',
    'ali@example.com',
    'sara_99@outlook.com',
    'user+tag@sub.domain.co.uk',
    'xkcd@example.com',
    'muhammad-talha@yahoo.com',
    '  spaced@example.com  ',
  ]) {
    assert.equal(emailProblem(value), '', `${value} should be accepted`);
  }
});

test('rejects keyboard mash that Firebase would have accepted', () => {
  for (const value of [
    'gajhdhjhvg@gmail.com',
    'asdfghjkl@example.com',
    'qwrtypsdfg@example.com',
  ]) {
    assert.notEqual(emailProblem(value), '', `${value} should be rejected`);
  }
});

test('rejects malformed addresses with a field message', () => {
  assert.match(emailProblem(''), /Enter your email/);
  assert.match(emailProblem('abc@'), /valid email/);
  assert.match(emailProblem('name@example'), /valid email/);
  assert.match(emailProblem('two words@example.com'), /spaces/);
  assert.match(emailProblem('a'.repeat(250) + '@example.com'), /254/);
  assert.match(emailProblem('a@example.com'), /too short/);
});

test('isValidEmail is just the message check', () => {
  assert.equal(isValidEmail('ahmed.unais@gmail.com'), true);
  assert.equal(isValidEmail('gajhdhjhvg@gmail.com'), false);
});
