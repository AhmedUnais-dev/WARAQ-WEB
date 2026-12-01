import { dayNumber } from './schedule.js';

const MAX_LIST = 3;
const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));

/**
 * Turns a student's stored plan (see toStoredPlan in the planner) into the
 * details an email can mention. Returns only the name when there is no plan.
 */
export function buildContext(user, plan, now) {
  const base = { name: user.displayName || '' };
  if (!plan || !Array.isArray(plan.days) || plan.days.length === 0) return base;

  const today = dayNumber(now);
  const dayNo = clamp(today - dayNumber(plan.createdAt) + 1, 1, plan.days.length);
  const day = plan.days.find((d) => d.n === dayNo) ?? plan.days[0];
  const blocks = day.blocks.filter((b) => b.type !== 'Break');
  const lead = blocks.find((b) => b.type === 'Learn' || b.type === 'Revise');

  return {
    ...base,
    chapter: lead?.title,
    subject: lead?.subject || undefined,
    blocks: blocks.slice(0, MAX_LIST).map((b) => ({ time: b.start, title: b.title })),
    examInDays: Number.isInteger(plan.examDay) ? plan.examDay - today : undefined,
    chapters: (plan.study ?? []).slice(0, MAX_LIST),
  };
}
