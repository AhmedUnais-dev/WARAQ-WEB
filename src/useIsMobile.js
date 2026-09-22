// src/useIsMobile.js — shared responsive breakpoint hook.
// Initializes straight from matchMedia so the effect only subscribes to the
// change listener (no synchronous setState inside the effect).
import { useState, useEffect } from "react";

export function useIsMobile(breakpoint = 768) {
  const [mobile, setMobile] = useState(
    () =>
      typeof window !== "undefined" &&
      window.matchMedia(`(max-width: ${breakpoint}px)`).matches
  );
  useEffect(() => {
    const mq = window.matchMedia(`(max-width: ${breakpoint}px)`);
    const handler = (e) => setMobile(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, [breakpoint]);
  return mobile;
}
