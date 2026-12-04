/**
 * Reminder emails. One function, four moods, no I/O.
 *
 *   miss1  a day away      light, "your page is still open"
 *   miss3  three days away honest, offers to rebuild the plan
 *   miss7  a week away     the last note, then silence
 *   exam   exam in 1-2 days  a short list, nothing else
 */

// Shared with verificationEmail.js so every WARAQ email is the same paper.
export const COLORS = { indigo: '#4F46E5', ink: '#13123B', body: '#4B4A75', mute: '#7C7BA8', line: '#E4E4F3', bg: '#F4F4FB', hl: '#FFD84D' };
export const SANS = "'Instrument Sans','Segoe UI',Helvetica,Arial,sans-serif";
export const DISPLAY = "'Bricolage Grotesque','Segoe UI',Helvetica,Arial,sans-serif";
export const HAND = "'Caveat','Segoe Print','Bradley Hand',cursive";
export const MONO = "'IBM Plex Mono',Menlo,Consolas,monospace";

export const REMINDER_KINDS = ['miss1', 'miss3', 'miss7', 'exam'];

const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const firstName = (name) => String(name ?? '').trim().split(/\s+/)[0] || 'there';
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

/** What each mood says. `lines` are paragraphs, `list` is an optional bullet-free list. */
function copy(kind, ctx) {
  const name = firstName(ctx.name);
  const lead = ctx.chapter ? `${ctx.chapter}${ctx.subject ? ` (${ctx.subject})` : ''}` : null;

  switch (kind) {
    case 'miss1':
      return {
        subject: ctx.chapter ? `${ctx.chapter} is still on your desk, ${name}` : `${name}, your notebook is still open`,
        preheader: 'Forty minutes keeps the whole plan alive.',
        headline: "Yesterday's page is still blank.",
        lines: [
          `No lecture, ${name}. Your plan is exactly where you left it.`,
          lead
            ? `Today only needs one block: ${lead}, 40 minutes. Do that and you are back on track.`
            : 'Open it, do one 40 minute block, and you are back on track.',
        ],
        listTitle: ctx.blocks?.length ? 'Your first blocks today' : null,
        list: (ctx.blocks ?? []).map((b) => [b.time, b.title]),
        cta: "Open today's plan",
      };
    case 'miss3':
      return {
        subject: `Three days, ${name}. The syllabus did not wait.`,
        preheader: 'One tap and the coach rebuilds your plan around what is left.',
        headline: 'Three quiet days.',
        lines: [
          'Your exam date did not move, but your plan can. Tap once and the coach rebuilds it around the time you have left, heaviest chapters first.',
          lead ? `Start with ${lead}. It is the first thing on your list.` : 'It takes less than a minute.',
        ],
        cta: 'Rebuild my plan',
      };
    case 'miss7':
      return {
        subject: `Last note from us, ${name}`,
        preheader: 'We will stop emailing after this one.',
        headline: 'A week already.',
        lines: [
          'This is the last reminder about missed days. We will not send another until you are back. Your plan and your quiz history are safe.',
          'If an exam is coming up, the Coach can build you a fresh plan in under a minute.',
        ],
        cta: 'Open WARAQ',
      };
    case 'exam': {
      const days = ctx.examInDays === 1 ? 1 : 2;
      return {
        subject: `Exam in ${plural(days, 'day')}. One short list.`,
        preheader: 'The chapters that matter most, in order.',
        headline: days === 1 ? 'Tomorrow.' : 'Two days.',
        lines: [
          ctx.chapters?.length
            ? `${name}, this is what carries the most marks. Skip everything else.`
            : `${name}, open your plan. It already knows what to skip.`,
        ],
        listTitle: ctx.chapters?.length ? 'Cover these first' : null,
        list: (ctx.chapters ?? []).map((c) => [c.subject, c.title]),
        cta: 'Open my plan',
      };
    }
    default:
      throw new RangeError(`Unknown reminder kind: ${kind}`);
  }
}

function listHtml(title, rows) {
  if (!title || rows.length === 0) return '';
  const body = rows
    .map(
      ([left, right]) => `<tr>
        <td style="padding:9px 14px 9px 0;font:500 12.5px ${MONO};color:${COLORS.mute};white-space:nowrap;vertical-align:top;border-top:1px solid ${COLORS.line}">${esc(left)}</td>
        <td style="padding:9px 0;font:600 15px ${SANS};color:${COLORS.ink};border-top:1px solid ${COLORS.line}">${esc(right)}</td>
      </tr>`,
    )
    .join('');
  return `<p style="margin:26px 0 4px;font:600 12px ${MONO};letter-spacing:.06em;text-transform:uppercase;color:${COLORS.mute}">${esc(title)}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${body}</table>`;
}

function buildHtml(c, ctx) {
  const paragraphs = c.lines
    .map((line) => `<p style="margin:0 0 14px;font:400 16px/1.6 ${SANS};color:${COLORS.body}">${esc(line)}</p>`)
    .join('');
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(c.subject)}</title>
</head>
<body style="margin:0;padding:0;background:${COLORS.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(c.preheader)}</div>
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
     <p style="margin:0 0 8px;font:600 26px/1 ${HAND};color:#5B54C9">a note from your coach</p>
     <h1 style="margin:0 0 18px;font:700 30px/1.15 ${DISPLAY};letter-spacing:-.01em;color:${COLORS.ink}"><span style="background:${COLORS.hl};padding:0 6px">${esc(c.headline)}</span></h1>
     ${paragraphs}
     ${listHtml(c.listTitle, c.list ?? [])}
     <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 4px"><tr>
       <td style="background:${COLORS.indigo};border-bottom:3px solid ${COLORS.ink};border-radius:12px">
         <a href="${esc(ctx.url)}" style="display:inline-block;padding:14px 26px;font:700 16px ${DISPLAY};color:#ffffff;text-decoration:none">${esc(c.cta)}</a>
       </td>
     </tr></table>
   </td></tr>
   <tr><td style="padding:18px 6px 0;font:400 12.5px/1.6 ${SANS};color:${COLORS.mute}">
     You get these because you study with WARAQ. We send at most one a day.
     <a href="${esc(ctx.unsubscribeUrl)}" style="color:${COLORS.mute}">Unsubscribe</a>
   </td></tr>
  </table>
 </td></tr>
</table>
</body>
</html>`;
}

function buildText(c, ctx) {
  const list = c.list?.length ? `\n${c.listTitle}:\n${c.list.map(([a, b]) => `  ${a}  ${b}`).join('\n')}\n` : '';
  return `${c.headline}\n\n${c.lines.join('\n\n')}\n${list}\n${c.cta}: ${ctx.url}\n\n--\nUnsubscribe: ${ctx.unsubscribeUrl}\n`;
}

/**
 * @param {'miss1'|'miss3'|'miss7'|'exam'} kind
 * @param {{ name?: string, url: string, unsubscribeUrl: string, chapter?: string, subject?: string,
 *           blocks?: Array<{time: string, title: string}>, chapters?: Array<{subject: string, title: string}>,
 *           examInDays?: number }} ctx
 * @returns {{ subject: string, html: string, text: string }}
 */
export function renderReminder(kind, ctx) {
  const c = copy(kind, ctx);
  return { subject: c.subject, html: buildHtml(c, ctx), text: buildText(c, ctx) };
}
