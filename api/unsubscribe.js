import { getDb } from '../reminders/firebase.js';
import { createStore } from '../reminders/store.js';
import { verifyUnsubscribe } from '../reminders/unsubscribe.js';

const page = (title, message) => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title></head>
<body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#F4F4FB;font:16px/1.6 system-ui,sans-serif;color:#4B4A75">
<main style="max-width:420px;padding:32px;text-align:center"><h1 style="margin:0 0 8px;font-size:26px;color:#13123B">${title}</h1><p>${message}</p></main></body></html>`;

/** One-click unsubscribe. GET from the email link, POST from mail clients that support List-Unsubscribe. */
export default async function handler(req, res) {
  const { u: uid, t: token } = req.query;
  if (!verifyUnsubscribe(uid, token, process.env.UNSUBSCRIBE_SECRET)) {
    return res.status(400).setHeader('Content-Type', 'text/html; charset=utf-8').send(page('Link not valid', 'This unsubscribe link is broken or has been changed.'));
  }
  try {
    await createStore(getDb()).optOut(uid);
  } catch (e) {
    console.error('unsubscribe failed:', e);
    return res.status(500).setHeader('Content-Type', 'text/html; charset=utf-8').send(page('Something went wrong', 'Please try the link again in a minute.'));
  }
  return res.status(200).setHeader('Content-Type', 'text/html; charset=utf-8').send(page('You are unsubscribed', 'No more reminder emails.'));
}
