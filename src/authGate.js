// Which accounts must prove they own their email address.
//
// A password signup can type any well-formed address ("Qwerty@gmail.com"); no
// client can ask Gmail whether the mailbox exists. The only honest fix is the
// Firebase verification link: until the student opens it, the address is
// unproven, so the account stays on the "verify your email" screen.
//
// Google accounts arrive already verified by Google, so they are never gated.
// An account with no provider data (an odd/legacy session) is also left alone
// rather than locked out on a guess.

export function needsEmailVerification(user) {
  if (!user) return false;
  if (user.emailVerified === true) return false;
  const providers = (user.providerData || []).map((p) => p?.providerId).filter(Boolean);
  if (providers.length === 0) return false;
  return providers.includes('password');
}

// Deleting the mail relay's ability to brick an account.
//
// The verify screen used to be a hard gate: if the email never arrived, the
// student had a working password and no way in. The AI endpoints already refuse
// unverified callers server-side (requireVerifiedEmail), so the gate was
// belt-and-braces — and a broken SMTP credential turned it into a lockout.
// "Continue without verifying" is remembered per account so a reload does not
// throw them back to the screen they just dismissed.
const SKIP_KEY = 'waraq:verify-skipped';

function storage() {
  try {
    return globalThis.localStorage || null;
  } catch {
    return null;
  }
}

/** Remember that this account chose to enter the app unverified. */
export function skipEmailVerification(uid) {
  if (!uid) return;
  try {
    storage()?.setItem(SKIP_KEY, uid);
  } catch {
    // private mode/quota — the skip simply lasts one session
  }
}

/** Has this account already dismissed the verify screen? */
export function hasSkippedEmailVerification(uid) {
  if (!uid) return false;
  try {
    return storage()?.getItem(SKIP_KEY) === uid;
  } catch {
    return false;
  }
}

/**
 * Master switch for asking for proof at sign-in.
 *
 * OFF (owner's call): accounts go straight into the app. The junk-address
 * rejection in emailCheck.js still runs at signup, so obvious mash like
 * "gajhdhjhvg@gmail.com" is refused — that is the only lock left for now.
 * The verification link is still mailed on signup, so opening it still unlocks
 * the AI features (whose endpoints keep requiring a verified email).
 *
 * Turn this back on once mail delivery is confirmed working.
 */
export const EMAIL_VERIFICATION_GATE = false;

/** The gate the app actually applies: enabled, needs proof, and not skipped. */
export function shouldGateOnVerification(user) {
  if (!EMAIL_VERIFICATION_GATE) return false;
  return needsEmailVerification(user) && !hasSkippedEmailVerification(user?.uid);
}
