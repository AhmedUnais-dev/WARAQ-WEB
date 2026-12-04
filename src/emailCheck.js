// Email sanity check for the auth screen.
//
// `input[type=email]` and Firebase both accept any syntactically valid
// address, so "gajhdhjhvg@gmail.com" signed up fine — the format was legal,
// the address was just nothing a person would type. This rejects obvious
// keyboard mash (very long consonant runs, no vowel at all) on top of a strict
// format check. It cannot prove a mailbox exists; that needs the
// email-verification link, which is a separate decision.

const EMAIL_RE =
  /^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;

const VOWEL = /[aeiouy]/i;
const LETTER = /[a-z]/i;
// "jhdhj hvg" style runs: real names and handles almost never pass 5.
const MAX_CONSONANT_RUN = 5;
// Below this length a vowel-less local part is still plausible (e.g. "xkcd").
const VOWEL_CHECK_FROM = 5;
// Real names sit far above this; "qwrtypsdfg" sits at 0.1.
const MIN_VOWEL_RATIO = 0.2;
const RATIO_CHECK_FROM = 6;

function longestConsonantRun(value) {
  let run = 0;
  let longest = 0;
  for (const ch of value.toLowerCase()) {
    if (LETTER.test(ch) && !VOWEL.test(ch)) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 0;
    }
  }
  return longest;
}

/**
 * @param {string} raw
 * @returns {string} empty when the address looks usable, else a message for the field.
 */
export function emailProblem(raw) {
  const value = typeof raw === 'string' ? raw.trim() : '';
  if (!value) return 'Enter your email';
  if (value.length > 254) return 'Email must be under 254 characters';
  if (/\s/.test(value)) return 'Email cannot contain spaces';
  if (!EMAIL_RE.test(value)) return 'Enter a valid email address, like name@example.com';

  const local = value.split('@')[0];
  if (local.length < 2) return 'That email looks too short to be real';
  if (local.length >= VOWEL_CHECK_FROM && !VOWEL.test(local)) {
    return 'That email looks mistyped — check the part before @';
  }
  if (longestConsonantRun(local) > MAX_CONSONANT_RUN) {
    return 'That email looks mistyped — check the part before @';
  }
  const letters = [...local].filter((ch) => LETTER.test(ch));
  if (letters.length >= RATIO_CHECK_FROM) {
    const vowels = letters.filter((ch) => VOWEL.test(ch)).length;
    if (vowels / letters.length < MIN_VOWEL_RATIO) {
      return 'That email looks mistyped — check the part before @';
    }
  }
  return '';
}

export const isValidEmail = (value) => emailProblem(value) === '';
