import { useEffect, useRef, useState } from 'react';

/* Fades a block in the first time it scrolls into view. Pass `as` to change the tag. */
export function Reveal({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setOn(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <Tag ref={ref} className={`rv${on ? ' in' : ''}${className ? ` ${className}` : ''}`} {...rest}>{children}</Tag>;
}

/* "SHEET 02 ——— THE MARGIN" label */
export function Stag({ left, right }) {
  return <div className="stag"><span>{left}</span>{right && <><i /><span>{right}</span></>}</div>;
}

export function Logo({ onClick }) {
  return (
    <a className="logo" href="#top" aria-label="Waraq home" onClick={onClick}>
      WAR
      <svg viewBox="0 0 28 22" aria-hidden="true"><polygon points="10,22 19,4 28,22" fill="#7C6BF2" /><polygon points="0,22 9,6 18,22" fill="#3F34C9" /></svg>
      Q
    </a>
  );
}

export const ArrowRight = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
);

export const ArrowDown = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
);

export const Tick = ({ color = '#4F46E5' }) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
);
