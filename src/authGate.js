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
