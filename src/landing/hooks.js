import { useCallback, useEffect, useRef, useState } from 'react';

const REDUCED = '(prefers-reduced-motion: reduce)';

/* true when the visitor asked their system for less motion */
export function useReducedMotion() {
  const [reduce, setReduce] = useState(() => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(REDUCED).matches);
  useEffect(() => {
    if (!window.matchMedia) return undefined;
    const mq = window.matchMedia(REDUCED);
    const on = () => setReduce(mq.matches);
    if (mq.addEventListener) mq.addEventListener('change', on); else mq.addListener(on);
    return () => { if (mq.removeEventListener) mq.removeEventListener('change', on); else mq.removeListener(on); };
  }, []);
  return reduce;
}

/* becomes true once the element has scrolled into view (and stays true) */
export function useInView(ref, threshold = 0.35) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || seen) return undefined;
    if (typeof IntersectionObserver === 'undefined') { setSeen(true); return undefined; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { threshold });
    io.observe(el);
    return () => io.disconnect();
  }, [ref, seen, threshold]);
  return seen;
}

/* smooth scroll to a section by id. "top" scrolls to the very top. */
export function useScrollTo() {
  const reduce = useReducedMotion();
  return useCallback((id) => (e) => {
    if (e && e.preventDefault) e.preventDefault();
    const behavior = reduce ? 'auto' : 'smooth';
    if (id === 'top') { window.scrollTo({ top: 0, behavior }); return; }
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior });
  }, [reduce]);
}

/* run a callback when an element's size changes (and once on mount) */
export function useResizeObserver(ref, cb) {
  const saved = useRef(cb);
  saved.current = cb;
  useEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const run = () => saved.current();
    if (typeof ResizeObserver === 'undefined') { run(); window.addEventListener('resize', run); return () => window.removeEventListener('resize', run); }
    const ro = new ResizeObserver(run);
    ro.observe(el);
    run();
    return () => ro.disconnect();
  }, [ref]);
}
