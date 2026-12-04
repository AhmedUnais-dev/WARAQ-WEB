/**
 * The account-verification email. One function, no I/O.
 *
 * Firebase's built-in sender mails from `noreply@<project>.firebaseapp.com` with
 * a generic template — a known spam-folder magnet and nothing like the app.
 * This renders the same design language as the reminder emails so the link
 * arrives from WARAQ's own address, in WARAQ's own clothes.
 *
 * The link itself still comes from the Admin SDK
 * (`generateEmailVerificationLink`), so Firebase owns the token and clicking it
 * flips `emailVerified` exactly as the built-in mail did.
 */
import { COLORS, SANS, DISPLAY, HAND, MONO } from './templates.js';

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const firstName = (name) => String(name ?? '').trim().split(/\s+/)[0] || 'there';

/**
 * @param {{ name?: string, email: string, link: string }} ctx
 * @returns {{ subject: string, html: string, text: string }}
 */
export function renderVerificationEmail({ name, email, link } = {}) {
  const to = String(email ?? '');
  const url = String(link ?? '');
  if (!to) throw new TypeError('renderVerificationEmail needs the recipient address');
  if (!url) throw new TypeError('renderVerificationEmail needs a verification link');

  const subject = 'Verify your email to finish your WARAQ account';
  const preheader = 'One tap and the AI Tutor, MCQ practice and the Exam Coach unlock.';

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${COLORS.bg}">
 <tr><td align="center" style="padding:28px 14px">
  <table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px">
   <tr><td style="padding:0 4px 16px">
     <table role="presentation" cellpadding="0" cellspacing="0"><tr>
       <td style="width:34px;height:34px;background:${COLORS.indigo};border-radius:9px;text-align:center;font:700 18px/34px ${DISPLAY};color:#ffffff">W</td>
       <td style="padding-left:11px;font:700 18px ${DISPLAY};letter-spacing:.16em;color:${COLORS.ink}">WARAQ</td>
     </tr></table>
   </td></tr>
   <tr><td style="background:#ffffff;border:1.5px solid ${COLORS.line};border-radius:18px;padding:34px 32px">
     <p style="margin:0 0 8px;font:600 26px/1 ${HAND};color:#5B54C9">one tap and you're in</p>
     <h1 style="margin:0 0 18px;font:700 30px/1.15 ${DISPLAY};letter-spacing:-.01em;color:${COLORS.ink}"><span style="background:${COLORS.hl};padding:0 6px">Confirm your email.</span></h1>
     <p style="margin:0 0 14px;font:400 16px/1.6 ${SANS};color:${COLORS.body}">Hi ${esc(firstName(name))},</p>
     <p style="margin:0 0 14px;font:400 16px/1.6 ${SANS};color:${COLORS.body}">This proves <b style="color:${COLORS.ink}">${esc(to)}</b> is yours. Until you confirm it, we can't tell a real inbox from a made-up one, so the AI Tutor, MCQ practice and the Exam Coach stay locked.</p>
     <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 4px"><tr>
       <td style="background:${COLORS.indigo};border-bottom:3px solid ${COLORS.ink};border-radius:12px">
         <a href="${esc(url)}" style="display:inline-block;padding:14px 26px;font:700 16px ${DISPLAY};color:#ffffff;text-decoration:none">Verify my email</a>
       </td>
     </tr></table>
     <p style="margin:22px 0 0;font:400 13px/1.7 ${SANS};color:${COLORS.mute}">Button not working? Paste this link into your browser:</p>
     <p style="margin:6px 0 0;font:500 12.5px/1.6 ${MONO};color:${COLORS.body};word-break:break-all">${esc(url)}</p>
     <p style="margin:22px 0 0;font:400 13px/1.7 ${SANS};color:${COLORS.mute}">The link works once and expires in about an hour. Didn't sign up for WARAQ? Ignore this email and the account stays unusable.</p>
   </td></tr>
   <tr><td style="padding:18px 6px 0;font:400 12.5px/1.6 ${SANS};color:${COLORS.mute}">
     WARAQ · Class 9–12 practice, past papers and an exam coach.
   </td></tr>
  </table>
 </td></tr>
</table>
</body>
</html>`;

  const text = [
    `Hi ${firstName(name)},`,
    '',
    `Confirm ${to} to finish your WARAQ account.`,
    'Until you confirm it, the AI Tutor, MCQ practice and the Exam Coach stay locked.',
    '',
    `Verify my email: ${url}`,
    '',
    'The link works once and expires in about an hour.',
    "Didn't sign up for WARAQ? Ignore this email and the account stays unusable.",
    '',
    '--',
    'WARAQ',
  ].join('\n');

  return { subject, html, text };
}
