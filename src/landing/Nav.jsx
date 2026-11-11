import { useEffect, useRef } from 'react';
import { useScrollTo } from './hooks';
import { Logo } from './ui';

/** Sticky top bar with a scroll-progress trail. Props: onStart, onSignIn, onDashboard, signedIn */
export default function Nav({ onStart, onSignIn, onDashboard, signedIn }) {
  const trail = useRef(null);
  const scrollTo = useScrollTo();

  useEffect(() => {
    let queued = false;
    const update = () => {
      queued = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (trail.current) trail.current.style.setProperty('--p', max > 0 ? Math.min(1, window.scrollY / max).toFixed(4) : '0');
    };
    const onScroll = () => { if (!queued) { queued = true; requestAnimationFrame(update); } };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    update();
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); };
  }, []);

  return (
    <header className="nav">
      <div className="wrap nav-in">
        <Logo onClick={scrollTo('top')} />
        <nav className="nav-r" aria-label="Main">
          <div className="links">
            <a href="#features" onClick={scrollTo('features')}>Features</a>
            <a href="#about" onClick={scrollTo('about')}>About</a>
            <a href="#faq" onClick={scrollTo('faq')}>FAQ</a>
          </div>
          {/* WIRE: onStart opens your sign-up / sign-in screen. "Sign in" goes to
              the app's auth screen (signin mode); signed-in visitors get Dashboard. */}
          {signedIn ? (
            <button type="button" className="btn sm" onClick={onDashboard}>Dashboard</button>
          ) : (
            <>
              <button type="button" className="btn sm ghost" onClick={onSignIn}>Sign in</button>
              <button type="button" className="btn sm" onClick={onStart}>Start free</button>
            </>
          )}
        </nav>
      </div>
      <div className="trail" ref={trail} aria-hidden="true">
        <i />
        <svg viewBox="0 0 14 18"><line x1="2" y1="1" x2="2" y2="18" stroke="#13123B" strokeWidth="1.6" /><polygon points="2,1 13,5 2,9" fill="#FFD84D" stroke="#13123B" strokeWidth="1" /></svg>
      </div>
    </header>
  );
}
