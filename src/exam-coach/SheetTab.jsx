import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Paper } from './Paper.jsx';
import { paperCode } from './sheet.js';
import { DownloadIcon } from './icons.jsx';

const PRINT_ROOT_ID = 'xc-print';

export function SheetTab({ plan, sheet, user, grade, footerNote }) {
  const { subjects, code, title, colors } = useMemo(() => {
    const names = [...new Set([...sheet.shorts, ...sheet.longs].map((q) => q.subject))];
    return {
      subjects: names,
      code: paperCode(`${names.join('|')}|${plan.input.days}|${sheet.total}`, grade),
      title: `Class ${grade} · ${names.join(', ')}`,
      colors: Object.fromEntries(plan.bySubject.map((s) => [s.name, s.color])),
    };
  }, [plan, sheet, grade]);

  const preparedOn = useMemo(
    () => new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }),
    [],
  );
  const paperProps = { sheet, title, code, preparedOn, colors, footerNote, studentName: user?.name ?? '' };

  const download = () => {
    // The browser names the saved PDF after the page title.
    const previous = document.title;
    const restore = () => {
      document.title = previous;
      window.removeEventListener('afterprint', restore);
    };
    document.title = `WARAQ Practice Paper ${code}`;
    window.addEventListener('afterprint', restore);
    window.print();
  };

  return (
    <>
      <div className="xc-sheetbar">
        <div>
          <b>
            {sheet.count} questions &middot; {sheet.total} marks
          </b>
          <span>
            Built from the {plan.study.length} chapters in your plan across {subjects.length} subject
            {subjects.length === 1 ? '' : 's'}.
          </span>
        </div>
        <button type="button" className="xc-download" onClick={download}>
          <DownloadIcon />
          Download PDF
        </button>
      </div>

      <div className="xc-pages">
        <Paper {...paperProps} />
      </div>

      {/* Print copy: lives on <body> so the rest of the app can be hidden while printing. */}
      {createPortal(
        <div id={PRINT_ROOT_ID} className="xp-print">
          <div className="xp-wm xp-wm--fixed" aria-hidden="true">
            WARAQ
          </div>
          <Paper {...paperProps} watermark="none" />
        </div>,
        document.body,
      )}
    </>
  );
}
