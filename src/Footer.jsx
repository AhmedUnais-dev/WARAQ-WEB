import './Footer.css';

/* "Back to top" and the in-page links */
const scrollToId = (id) => (e) => {
  e.preventDefault();
  if (id === 'top') { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ behavior: 'smooth' });
};

const PRODUCT = [['How it works', 'features'], ['AI tutor', 'margin'], ['Leaderboard', 'rank'], ['Past papers', 'archive']];
/* WIRE: change these paths to match your app. Each one is handed to onNavigate(path). */
const SUPPORT = [['Help centre', '/help'], ['Report an issue', '/report']];
const LEGAL = [['Terms of use', '/terms'], ['Privacy policy', '/privacy']];

/**
 * Site footer. Works on its own (no dependency on Landing.css).
 * Props: supportEmail, studentsOnline, onNavigate(path)
 */
export default function Footer({ supportEmail = 'supportwaraq.app@gmail.com', studentsOnline = 12400, onNavigate }) {
  const link = ([label, path]) => (
    <a
      key={path}
      href={path}
      onClick={onNavigate ? (e) => { e.preventDefault(); onNavigate(path); } : undefined}
    >
      {label}
    </a>
  );

  return (
    <footer className="wqf">
      <div className="wqf-wrap">
        <div className="wqf-top">
          <div className="wqf-brand">
            <a className="wqf-logo" href="#top" aria-label="Waraq home" onClick={scrollToId('top')}>
              WAR
              <svg viewBox="0 0 28 22" aria-hidden="true"><polygon points="10,22 19,4 28,22" fill="#9B8DFF" /><polygon points="0,22 9,6 18,22" fill="#6E63F5" /></svg>
              Q
            </a>
            <p>Pakistan’s board exam prep app. AI tutor, past papers and live rankings, all free.</p>
            <span className="wqf-live"><i /><span><b>{studentsOnline.toLocaleString('en-US')}+</b> students studying right now</span></span>
          </div>

          <nav className="wqf-col" aria-label="Product">
            <h4>Product</h4>
            {PRODUCT.map(([label, id]) => <a key={id} href={`#${id}`} onClick={scrollToId(id)}>{label}</a>)}
          </nav>

          <nav className="wqf-col" aria-label="Support">
            <h4>Support</h4>
            <a href={`mailto:${supportEmail}`}>{supportEmail}</a>
            {SUPPORT.map(link)}
          </nav>

          <nav className="wqf-col" aria-label="Legal">
            <h4>Legal</h4>
            {LEGAL.map(link)}
          </nav>
        </div>

        <div className="wqf-bottom">
          <span>© {new Date().getFullYear()} WARAQ APEX. All rights reserved.</span>
          <span className="wqf-r">
            <span>Made in Pakistan</span>
            <a className="wqf-totop" href="#top" onClick={scrollToId('top')}>
              Back to top
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg>
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
