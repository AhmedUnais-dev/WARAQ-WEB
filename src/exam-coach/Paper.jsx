import { SHORT_MARKS } from './sheet.js';

function Header({ label, code }) {
  return (
    <header className="xp-head">
      <div className="xp-brand">
        <span className="xp-mark">W</span>
        <div>
          <b>WARAQ</b>
          <span>Produced by Exam Coach</span>
        </div>
      </div>
      <div className="xp-code">
        <span>{label}</span>
        <b>{code}</b>
      </div>
    </header>
  );
}

function Footer({ label, note }) {
  return (
    <footer className="xp-foot">
      <span>waraq &middot; Exam Coach{note ? ` \u00b7 ${note}` : ''}</span>
      <span>{label}</span>
    </footer>
  );
}

/** Renders `items` and inserts a subject heading whenever the subject changes. */
function bySubject(items, render) {
  const out = [];
  let current = null;
  for (const item of items) {
    if (item.subject !== current) {
      current = item.subject;
      out.push(
        <h5 className="xp-sub" key={`sub-${item.n}`}>
          {current}
        </h5>,
      );
    }
    out.push(render(item));
  }
  return out;
}

/**
 * Two A4 pages: the question paper and its answer key.
 * `watermark` is "page" on screen. The print copy passes "none" and draws one fixed watermark instead.
 */
export function Paper({ sheet, title, studentName, code, preparedOn, colors, footerNote, watermark = 'page' }) {
  const tag = (q) => (
    <em style={{ '--c': colors[q.subject] }}>{q.chapter}</em>
  );
  const wm = watermark === 'page' ? (
    <div className="xp-wm" aria-hidden="true">
      WARAQ
    </div>
  ) : null;

  return (
    <>
      <article className="xp">
        {wm}
        <Header label="Practice paper" code={code} />
        <h2 className="xp-title">{title}</h2>
        <div className="xp-meta">
          <div>
            <span>Time allowed</span>
            <b>{sheet.minutes} minutes</b>
          </div>
          <div>
            <span>Total marks</span>
            <b>{sheet.total}</b>
          </div>
          <div>
            <span>Questions</span>
            <b>{sheet.count}</b>
          </div>
          <div>
            <span>Prepared</span>
            <b>{preparedOn}</b>
          </div>
        </div>
        <div className="xp-who">
          <span>
            Name <u>{studentName}</u>
          </span>
          <span>
            Roll no. <u />
          </span>
        </div>
        <p className="xp-instr">Attempt all questions. Write the question number before each answer. Marks are shown on the right.</p>

        <h4 className="xp-sec">
          Section A<small>Short questions &middot; {SHORT_MARKS} marks each</small>
        </h4>
        {bySubject(sheet.shorts, (q) => (
          <div className="xp-q" key={q.n}>
            <span className="xp-n">{q.n}.</span>
            <div>
              <p>
                {q.q}
                {tag(q)}
              </p>
            </div>
            <b className="xp-mk">[{SHORT_MARKS}]</b>
          </div>
        ))}

        {sheet.longs.length > 0 && (
          <>
            <h4 className="xp-sec">
              Section B<small>Long questions &middot; marks shown per part</small>
            </h4>
            {bySubject(sheet.longs, (q) => (
              <div className="xp-q" key={q.n}>
                <span className="xp-n">{q.n}.</span>
                <div>
                  {q.parts.map((p) => (
                    <p className="xp-part" key={p.l}>
                      <i>({p.l})</i>
                      <span>{p.q}</span>
                      <b className="xp-mk">[{p.m}]</b>
                    </p>
                  ))}
                  {tag(q)}
                </div>
              </div>
            ))}
          </>
        )}
        <p className="xp-end">End of paper</p>
        <Footer label="Question paper" note={footerNote} />
      </article>

      <article className="xp">
        {wm}
        <Header label="Answer key" code={code} />
        <h2 className="xp-title">Answer key</h2>
        <p className="xp-instr">Every answer was re-solved by a second agent. Numerical answers include the working.</p>
        <h4 className="xp-sec">
          Section A<small>Short questions</small>
        </h4>
        {bySubject(sheet.shorts, (q) => (
          <div className="xp-ak" key={q.n}>
            <b>{q.n}</b>
            <p>{q.a}</p>
          </div>
        ))}
        {sheet.longs.length > 0 && (
          <>
            <h4 className="xp-sec">
              Section B<small>Long questions</small>
            </h4>
            {bySubject(sheet.longs, (q) =>
              q.parts.map((p) => (
                <div className="xp-ak" key={`${q.n}${p.l}`}>
                  <b>
                    {q.n}
                    {p.l}
                  </b>
                  <p>{p.a}</p>
                </div>
              )),
            )}
          </>
        )}
        <Footer label="Answer key" note={footerNote} />
      </article>
    </>
  );
}
