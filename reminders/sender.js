import nodemailer from 'nodemailer';

let transport;

function getTransport(env) {
  if (!env.MAIL_USER || !env.MAIL_APP_PASSWORD) throw new Error('MAIL_USER and MAIL_APP_PASSWORD must be set');
  transport ??= nodemailer.createTransport({ service: 'gmail', auth: { user: env.MAIL_USER, pass: env.MAIL_APP_PASSWORD } });
  return transport;
}

/**
 * Sends one email through Gmail SMTP. Swap this file out to use another provider;
 * nothing else in the reminder code knows how mail is sent.
 *
 * `unsubscribeUrl` is optional: reminders pass one (they carry a one-click
 * unsubscribe), transactional mail such as the email-verification link does
 * not — a `List-Unsubscribe: <undefined>` header would advertise a link that
 * goes nowhere.
 */
export async function sendEmail({ to, subject, html, text, unsubscribeUrl }, env = process.env) {
  await getTransport(env).sendMail({
    from: `"${env.MAIL_FROM_NAME || 'WARAQ'}" <${env.MAIL_USER}>`,
    to,
    subject,
    html,
    text,
    ...(unsubscribeUrl ? { headers: { 'List-Unsubscribe': `<${unsubscribeUrl}>` } } : {}),
  });
}
