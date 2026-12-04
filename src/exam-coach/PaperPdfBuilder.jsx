import { useEffect, useRef } from 'react';
import { Paper } from './Paper.jsx';

/**
 * Renders the paper off-screen and hands the finished PDF bytes to the app.
 *
 * Page breaks come from CSS (`.xc-pdf-staging .xp` in ExamCoach.css), so the
 * PDF has the same 210×297 mm pages as the printed sheet instead of being
 * sliced at an arbitrary height. It runs once per paper: the blob is stored
 * with the session, so a restored plan downloads without rebuilding it.
 */
export default function PaperPdfBuilder({ paperProps, onReady, onError }) {
  const rootRef = useRef(null);

  useEffect(() => {
    let cancelled = false;

    const build = async () => {
      try {
        // Web fonts must be in before the capture, or the PDF shows fallbacks.
        if (document.fonts?.ready) await document.fonts.ready;
        // Two frames: one for the pages to lay out at full A4 width, one so
        // html2canvas measures the final boxes.
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

        const module = await import('html2pdf.js');
        const html2pdf = module.default || module;
        if (typeof html2pdf !== 'function') throw new Error('The PDF engine did not load.');

        const blob = await html2pdf()
          .set({
            margin: 0,
            filename: `WARAQ-${paperProps.code}.pdf`,
            image: { type: 'jpeg', quality: 0.94 },
            html2canvas: {
              backgroundColor: '#ffffff',
              scale: 2,
              useCORS: true,
              logging: false,
              // Pin the clone's viewport above the 700px mobile breakpoint, so
              // the paper is captured at its full A4 layout.
              windowWidth: 900,
              windowHeight: 1400,
            },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait', compress: true },
            pagebreak: { mode: ['css', 'legacy'] },
          })
          .from(rootRef.current)
          .toPdf()
          .output('blob');

        if (cancelled) return;
        if (!(blob instanceof Blob) || blob.size === 0) throw new Error('The PDF file came back empty.');
        await onReady?.(blob);
      } catch (error) {
        if (!cancelled) onError?.(error);
      }
    };

    build();
    return () => { cancelled = true; };
  }, [paperProps, onReady, onError]);

  // Two elements on purpose: the positioned frame keeps the pages out of the
  // layout and off-screen, and the capture target inside it is a plain static
  // block — html2canvas comes back blank when the target itself is fixed.
  return (
    <div className="xc-pdf-frame" aria-hidden="true">
      <div className="xc-pdf-staging" ref={rootRef}>
        <Paper {...paperProps} watermark="page" />
      </div>
    </div>
  );
}
