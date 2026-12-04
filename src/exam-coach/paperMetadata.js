import { paperCode } from './sheet.js';

export function buildPaperMetadata({ plan, sheet, user, grade, footerNote, preparedOn }) {
  const subjects = [...new Set([...sheet.shorts, ...sheet.longs].map((question) => question.subject))];
  return {
    subjects,
    code: paperCode(`${subjects.join('|')}|${plan.input.days}|${sheet.total}`, grade),
    title: `Class ${grade} · ${subjects.join(', ')}`,
    colors: Object.fromEntries(plan.bySubject.map((subject) => [subject.name, subject.color])),
    preparedOn: preparedOn || new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    }),
    footerNote,
    studentName: user?.name ?? '',
  };
}
