// src/timeoutSignal.js — AbortSignal.timeout polyfill for older budget handsets.
// AbortSignal.timeout needs Chrome 103+ / Safari 16+; the low-end Android
// phones this app targets often run older WebViews, where the call would throw
// (or be undefined) and silently kill every timed fetch (AI chat, MCQ
// generation, pool backfill). Falls back to AbortController + setTimeout.
export function timeoutSignal(ms) {
  if (typeof AbortSignal !== "undefined" && typeof AbortSignal.timeout === "function") {
    return AbortSignal.timeout(ms);
  }
  const controller = new AbortController();
  setTimeout(() => controller.abort(), ms);
  return controller.signal;
}
