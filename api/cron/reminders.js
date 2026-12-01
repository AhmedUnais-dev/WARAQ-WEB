import { timingSafeEqual } from 'node:crypto';
import { getDb } from '../../reminders/firebase.js';
import { createStore } from '../../reminders/store.js';
import { sendEmail } from '../../reminders/sender.js';
import { runReminders } from '../../reminders/run.js';
import { unsubscribeUrlFor } from '../../reminders/unsubscribe.js';

const safeEqual = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Vercel Cron calls this once a day with `Authorization: Bearer <CRON_SECRET>`. */
export default async function handler(req, res) {
  const secret = process.env.CRON_SECRET;
  const given = String(req.headers.authorization ?? '');
  if (!secret || !safeEqual(given, `Bearer ${secret}`)) return res.status(401).json({ error: 'unauthorized' });

  try {
    const appUrl = process.env.APP_URL;
    if (!appUrl) throw new Error('APP_URL is not set');
    const result = await runReminders({
      store: createStore(getDb()),
      send: sendEmail,
      unsubscribeUrl: unsubscribeUrlFor(appUrl, process.env.UNSUBSCRIBE_SECRET),
      appUrl,
    });
    return res.status(200).json(result);
  } catch (e) {
    console.error('reminder job failed:', e);
    return res.status(500).json({ error: 'reminder job failed' });
  }
}
