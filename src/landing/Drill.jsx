import { useState } from 'react';
import { Reveal, Stag } from './ui';

const LETTERS = 'ABCD';
const Right = () => <svg viewBox="0 0 24 24" fill="none" stroke="#0B7A55" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>;
const Wrong = () => <svg viewBox="0 0 24 24" fill="none" stroke="#C0283D" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>;

function Stamp({ score, total }) {
  const verdict = score >= 5 ? 'EXCELLENT' : score >= 3 ? 'KEEP CLIMBING' : 'TRY AGAIN';
  return (
    <svg className="rstamp" viewBox="0 0 150 150" role="img" aria-label={`Score ${score} out of ${total}`}>
      <defs><path id="wql-stamp-circle" d="M75 75 m-58 0 a58 58 0 1 1 116 0 a58 58 0 1 1 -116 0" /></defs>
      <circle cx="75" cy="75" r="70" fill="none" stroke="currentColor" strokeWidth="3" />
      <circle cx="75" cy="75" r="44" fill="none" stroke="currentColor" strokeWidth="1.5" />
      <text fontFamily="IBM Plex Mono, monospace" fontSize="11.5" fontWeight="600" letterSpacing="3.4" fill="currentColor"><textPath href="#wql-stamp-circle">WARAQ · MARKED · WARAQ · MARKED · </textPath></text>
      <text x="75" y="85" textAnchor="middle" fontFamily="Bricolage Grotesque, sans-serif" fontSize="34" fontWeight="800" fill="currentColor">{score}/{total}</text>
      <text x="75" y="102" textAnchor="middle" fontFamily="IBM Plex Mono, monospace" fontSize="8.5" fontWeight="600" letterSpacing="1.6" fill="currentColor">{verdict}</text>
    </svg>
  );
}

/**
 * Sheet 03: a question paper + an OMR bubble sheet that can be marked.
 * Props: questions = [{ s, q, o: [4], a, why }]
 */
export default function Drill({ questions }) {
  const [ans, setAns] = useState(() => questions.map(() => null));
  const [marked, setMarked] = useState(false);
  const done = ans.filter((a) => a !== null).length;
  const score = ans.filter((a, i) => a === questions[i].a).length;

  const pick = (q, o) => { if (!marked) setAns((prev) => prev.map((v, i) => (i === q ? o : v))); };
  const reset = () => { setAns(questions.map(() => null)); setMarked(false); };
  const pad = (i) => String(i + 1).padStart(2, '0');

  return (
    <section className="sec alt" id="drill">
      <div className="wrap">
        <Reveal style={{ maxWidth: 640 }}>
          <Stag left="Sheet 03" right="The bubble sheet" />
          <h3 className="h2">Practise on the sheet you’ll sit on.</h3>
          <p className="sub">Short sets per chapter with instant feedback and the working shown after every answer.</p>
        </Reveal>

        <div className="drill-grid">
          <Reveal className="qpaper">
            {questions.map((q, i) => (
              <div className="qcard" key={q.q}>
                <div className="qh"><em>{pad(i)}</em><div><small>{q.s}</small>{q.q}</div></div>
                <div className="qopts">
                  {q.o.map((t, j) => {
                    const cls = marked ? (j === q.a ? ' good' : ans[i] === j ? ' bad' : '') : '';
                    return (
                      <button key={t} className={`qopt${cls}`} type="button" aria-pressed={ans[i] === j} disabled={marked} onClick={() => pick(i, j)}>
                        <b>{LETTERS[j]}</b>{t}
                      </button>
                    );
                  })}
                </div>
                {marked && <div className="why">{ans[i] === q.a ? <Right /> : <Wrong />}<span>{q.why}</span></div>}
              </div>
            ))}
          </Reveal>

          <Reveal className="omrwrap">
            <div className="omr">
              <i className="tm top" /><i className="tm" />
              <div className="omr-h"><span>MCQ answer sheet</span><span>BSEK · BIEK</span></div>
              <p className="omr-note">Shade the bubble fully. Use a black pen.</p>
              {questions.map((q, i) => (
                <div className="orow" key={q.q}>
                  <span className="no">{pad(i)}</span>
                  {[0, 1, 2, 3].map((j) => {
                    const cls = marked ? (j === q.a ? ' right' : ans[i] === j ? ' wrong' : '') : '';
                    return (
                      <button key={j} className={`bub${cls}`} type="button" aria-label={`Question ${i + 1}, option ${LETTERS[j]}`} aria-pressed={ans[i] === j} disabled={marked} onClick={() => pick(i, j)}>
                        <span>{LETTERS[j]}</span>
                      </button>
                    );
                  })}
                  <span className="res">{marked ? (ans[i] === q.a ? <Right /> : <Wrong />) : null}</span>
                </div>
              ))}
            </div>
            {marked && <Stamp score={score} total={questions.length} />}
            <div className="omr-actions">
              {/* WIRE: when the student marks the sheet, save `score` and `ans` to your own results if you want */}
              <button className="btn" type="button" disabled={marked || done === 0} onClick={() => setMarked(true)}>Mark my sheet</button>
              <button className="chip" type="button" onClick={reset}>Start again</button>
              <span className="cnt">{marked ? 'Marked' : `${done} of ${questions.length} answered`}</span>
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
}
