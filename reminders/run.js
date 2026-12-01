import { dayNumber, pickReminder } from './schedule.js';
import { buildContext } from './context.js';
import { renderReminder } from './templates.js';

export const DEFAULT_LIMIT = 100; // Gmail allows about 500 a day; stay well under it

/**
 * One pass over the students who might need a nudge.
 *
 * @param {object}   deps
 * @param {object}   deps.store               createStore() or a test double
 * @param {Function} deps.send                async ({ to, subject, html, text, unsubscribeUrl })
 * @param {Function} deps.unsubscribeUrl      (uid) => string
 * @param {string}   deps.appUrl              where the buttons point
 * @param {number}   [deps.now]
 * @param {number}   [deps.limit]
 * @param {object}   [deps.log]
 */
export async function runReminders({ store, send, unsubscribeUrl, appUrl, now = Date.now(), limit = DEFAULT_LIMIT, log = console }) {
  const result = { sent: 0, skipped: 0, failed: 0 };
  const candidates = await store.listCandidates(now);

  for (const user of candidates) {
    if (result.sent >= limit) break;

    const plan = await store.getPlan(user.id);
    const examDay = plan && Number.isInteger(plan.examDay) && plan.examDay >= dayNumber(now) ? plan.examDay : null;
    const kind = pickReminder({
      now,
      lastActiveAt: user.lastActiveAt,
      lastReminder: user.lastReminder,
      examDay,
      optedOut: user.optedOut,
    });
    if (!kind) {
      result.skipped++;
      continue;
    }

    const link = unsubscribeUrl(user.id);
    const mail = renderReminder(kind, {
      ...buildContext(user, examDay === null ? null : plan, now),
      url: `${appUrl}/coach`,
      unsubscribeUrl: link,
    });

    try {
      await send({ to: user.email, ...mail, unsubscribeUrl: link });
    } catch (e) {
      result.failed++;
      log.error(`reminder to ${user.id} failed: ${e.message}`);
      continue;
    }
    result.sent++;
    try {
      await store.saveReminder(user.id, { kind, at: now });
    } catch (e) {
      log.error(`could not record reminder for ${user.id}: ${e.message}`);
    }
  }
  return result;
}
