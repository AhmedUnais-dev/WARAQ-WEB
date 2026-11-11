import { Stag } from './ui';

const Plus = () => (
  <i aria-hidden="true"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg></i>
);

/** FAQ accordion. Props: faq = [[question, answer], ...], supportEmail */
export default function Faq({ faq, supportEmail }) {
  return (
    <section className="faq" id="faq">
      <div className="wrap">
        <div className="faq-l">
          <Stag left="FAQ" />
          <h2 className="h2">Questions, answered.</h2>
          <p>Still stuck? Ask the AI tutor, or reach the team at <a href={`mailto:${supportEmail}`}>{supportEmail}</a>.</p>
        </div>
        <div className="faq-r">
          {faq.map(([q, a], i) => (
            <details key={q} open={i === 0}>
              <summary>{q}<Plus /></summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
