import { useMemo } from 'react';
import { createPortal } from 'react-dom';
import { Paper } from './Paper.jsx';
import { buildPaperMetadata } from './paperMetadata.js';
import { DownloadIcon } from './icons.jsx';

const PRINT_ROOT_ID = 'xc-print';

export function SheetTab({ plan, sheet, user, grade, footerNote, paperMetadata, pdfBlob, pdfError }) {
  const metadata = useMemo(
    () => paperMetadata || buildPaperMetadata({ plan, sheet, user, grade, footerNote }),
    [paperMetadata, plan, sheet, user, grade, footerNote],
  );
  const { subjects, code } = metadata;
  const paperProps = { ...metadata, sheet };

  const downloadPdf = () => {
    if (!pdfBlob) return;
    const url = URL.createObjectURL(pdfBlob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `WARAQ-${code}.pdf`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  const print = () => {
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
        <div className="xc-sheet-actions">
          <button type="button" className="xc-download" onClick={downloadPdf} disabled={!pdfBlob}>
            <DownloadIcon />
            {pdfBlob ? 'Download PDF' : pdfError ? 'PDF unavailable' : 'Preparing PDF…'}
          </button>
          <button type="button" className="xc-btn" onClick={print}>Print sheet</button>
        </div>
      </div>
      {pdfError && <p className="xc-pdf-error" role="status">The saved PDF could not be prepared. You can still print this sheet.</p>}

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
