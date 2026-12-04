// WARAQ branded email verification (Vercel serverless).
//
// Firebase's built-in verification mail is sent from
// noreply@<project>.firebaseapp.com with a generic template: not our name, not
// our layout, and a sender domain that lands in spam. This route mints the SAME
// Firebase action link (Admin SDK generateEmailVerificationLink — Firebase still
// owns the token, so clicking it flips email_verified exactly as before) and
// delivers it through WARAQ's own Gmail relay, so the student sees a WARAQ
// email from WARAQ's address.
//
// Client contract: POST with a Firebase ID token, empty body.
//   200 { ok: true, alreadyVerified?: true }
//   429 throttled (client must NOT fall back to Firebase's sender, or the cap
//       would be trivially bypassed)
//   503 relay unavailable (missing service account or mail credentials) — the
//       client falls back to Firebase's built-in sender, so a half-configured
//       environment still lets people sign up and verify.

import { getFirebaseAdminStrict, rateLimitUser, readAuth, sendError } from "./_utils.js";
import { sendEmail } from "../reminders/sender.js";
import { renderVerificationEmail } from "../reminders/verificationEmail.js";

export const config = { runtime: "nodejs", region: "auto" };

// A student needs one, maybe two of these. Three per ten minutes stops the
// endpoint being used to hose someone else's inbox, while still letting a
// first-click miss ("it went to spam") be retried without waiting long.
const MAX_PER_WINDOW = 3;
const WINDOW_MS = 10 * 60 * 1000;

export default async function handler(req, res) {
  if (req.method !== "POST") return sendError(res, 405, "Method not allowed");

  const auth = await readAuth(req);
  if (!auth) return sendError(res, 401, "Unauthorized");

  // Unverified accounts are exactly the callers here, so this route cannot use
  // requireVerifiedEmail(). It is still token-gated: the address comes from the
  // account record, never from the body, so it can only mail its owner.
  //
  // Every failure carries `step` so the app can say which part broke instead of
  // falling back to Firebase's sender and reporting ITS throttle as the reason
  // (that turned "our SMTP refused" into "too many emails sent" once already).
  const fail = (res, status, step, error) => res.status(status).json({ ok: false, step, error });

  const admin = getFirebaseAdminStrict();
  if (!admin) return fail(res, 503, "config", "Verification mail is unavailable right now.");
  if (!process.env.MAIL_USER || !process.env.MAIL_APP_PASSWORD) {
    console.error("[WARAQ] /api/send-verification: MAIL_USER / MAIL_APP_PASSWORD are not set");
    return fail(res, 503, "config", "Verification mail is unavailable right now.");
  }

  const rl = await rateLimitUser(`verify:${auth.uid}`, { max: MAX_PER_WINDOW, windowMs: WINDOW_MS });
  if (!rl.ok) {
    res.setHeader("Retry-After", String(Math.max(1, Math.ceil(rl.retryAfterMs / 1000))));
    return fail(res, 429, "throttle", "We just sent one — check your inbox (and spam) before asking for another.");
  }

  let record;
  try {
    const { getAuth } = await import("firebase-admin/auth");
    record = await getAuth(admin).getUser(auth.uid);
  } catch (err) {
    console.error("[WARAQ] /api/send-verification getUser failed:", err?.code || err?.message || err);
    return fail(res, 503, "account", "We couldn't read your account. Try again in a moment.");
  }

  if (record.emailVerified) return res.status(200).json({ ok: true, alreadyVerified: true });
  if (!record.email) return fail(res, 400, "account", "This account has no email address to verify.");

  // Return the student to the app after they click, not to Firebase's dead-end
  // page. The domain must be in Firebase → Authentication → Authorized domains.
  const appUrl = String(process.env.APP_URL || req.headers?.origin || "").replace(/\/+$/, "");
  const actionCodeSettings = appUrl ? { url: appUrl, handleCodeInApp: false } : undefined;

  let link;
  try {
    const { getAuth } = await import("firebase-admin/auth");
    const authAdmin = getAuth(admin);
    try {
      link = await authAdmin.generateEmailVerificationLink(record.email, actionCodeSettings);
    } catch (err) {
      // auth/unauthorized-continue-uri = APP_URL is not an authorized domain.
      // The link itself is still mintable without a continue URL, and a working
      // link that lands on Firebase's page beats no email at all.
      if (err?.code !== "auth/unauthorized-continue-uri" || !actionCodeSettings) throw err;
      console.error("[WARAQ] /api/send-verification: APP_URL is not an authorized domain, retrying without a continue URL");
      link = await authAdmin.generateEmailVerificationLink(record.email);
    }
  } catch (err) {
    console.error("[WARAQ] /api/send-verification link failed:", err?.code || err?.message || err);
    return fail(res, 502, "link", "We couldn't build the verification link. Try again in a moment.");
  }

  const mail = renderVerificationEmail({ name: record.displayName, email: record.email, link });
  try {
    await sendEmail({ to: record.email, subject: mail.subject, html: mail.html, text: mail.text });
  } catch (err) {
    // Delivery failed (SMTP credentials, quota). 502 tells the client to try
    // Firebase's built-in sender instead of stranding the student.
    console.error("[WARAQ] /api/send-verification send failed:", err?.code || err?.responseCode || err?.message || err);
    return fail(res, 502, "send", "Our mail server refused the message. Try again in a moment.");
  }

  return res.status(200).json({ ok: true });
}
