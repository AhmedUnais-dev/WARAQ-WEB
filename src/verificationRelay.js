// What to tell the student when /api/send-verification refuses.
//
// The route answers { ok: false, step, error }. The step matters: a `send`
// failure means the Gmail relay refused the message, `link` means Firebase could
// not mint it, `config` means a variable is missing. Collapsing all of those
// into Firebase's fallback message once produced "Too many emails sent to this
// address" when the real cause was elsewhere, so the step is carried through to
// the screen.

const STEP_TEXT = {
  config: 'Email sending is not configured',
  account: "We couldn't read your account",
  link: "We couldn't prepare your verification link",
  send: 'Our mail server refused the message',
  throttle: '',
};

/**
 * @param {number} status HTTP status from the relay
 * @param {{ step?: string, error?: string } | null} body parsed JSON, if any
 * @returns {{ blocked: boolean, step: string, message: string }}
 *   blocked: true when retrying via Firebase would either bypass a limit or
 *   fail identically, so the client must stop instead of falling back.
 */
export function describeRelayFailure(status, body) {
  const step = typeof body?.step === 'string' ? body.step : '';
  const error = typeof body?.error === 'string' ? body.error.trim() : '';

  // Already-sent / no-address: stop, and use the server's own wording.
  if (status === 429 || status === 400) {
    return { blocked: true, step, message: error || 'Give it a minute, then try again.' };
  }

  const why = STEP_TEXT[step];
  if (!why) return { blocked: false, step, message: '' };
  return { blocked: false, step, message: `${why} (${step}). Try again in a moment.` };
}
