// Writes each reminder to shots/email-<kind>.html so you can open them in a browser.
import { writeFileSync, mkdirSync } from 'node:fs';
import { renderReminder, REMINDER_KINDS } from '../reminders/templates.js';

mkdirSync(new URL('../shots/', import.meta.url), { recursive: true });
const ctx = {
  name: 'Unais Ahmed',
  url: 'https://waraq.example/coach',
  unsubscribeUrl: 'https://waraq.example/api/unsubscribe?u=demo&t=demo',
  chapter: 'Current Electricity',
  subject: 'Physics',
  examInDays: 2,
  blocks: [
    { time: '4:00 PM', title: 'Current Electricity' },
    { time: '4:40 PM', title: '10 questions · Current Electricity' },
    { time: '5:05 PM', title: 'Optics' },
  ],
  chapters: [
    { subject: 'Physics', title: 'Current Electricity' },
    { subject: 'Chemistry', title: 'Acids and Bases' },
    { subject: 'Mathematics', title: 'Sets and Functions' },
  ],
};
for (const kind of REMINDER_KINDS) {
  const mail = renderReminder(kind, ctx);
  writeFileSync(new URL(`../shots/email-${kind}.html`, import.meta.url), mail.html);
  console.log(kind.padEnd(6), mail.subject);
}
