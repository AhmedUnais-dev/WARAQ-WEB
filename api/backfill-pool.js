// WARAQ shared-pool backfill (Vercel serverless).
// One-time import of a user's existing localStorage MCQ cache into the shared
// /mcqPool collection so they don't start from an empty pool. Server-side only.
// Body: { items: [{ subject, grades:[..], difficulty, chapter, question, options, correct, explanation }] }
//
// SECURITY: this endpoint writes arbitrary questions into the shared pool, so
// it is gated to an explicit operator allowlist (POOL_ADMIN_UIDS in Vercel, a
// comma-separated list of Firebase UIDs). If the allowlist is empty/unset the
// endpoint is effectively disabled (403) — the pool is populated by the AI
// generator (api/ai-mcq.js) instead.

import { readAuth, readBody, sendError, rateLimitUser, requireVerifiedEmail, savePoolQuestion } from "./_utils.js";

export const config = { runtime: "nodejs", region: "auto" };

const MAX_ITEMS = 300;

// Operators allowed to backfill. Unset => disabled.
const ADMIN_UIDS = (process.env.POOL_ADMIN_UIDS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export default async function handler(req, res) {
  if (req.method !== "POST") return sendError(res, 405, "Method not allowed");

  const auth = await readAuth(req);
  if (!auth) return sendError(res, 401, "Unauthorized");
  // Same gate as the AI endpoints: throwaway, unverified accounts cannot
  // write into the shared pool even if they are on the allowlist.
  if (!requireVerifiedEmail(auth, res)) return;

  if (!ADMIN_UIDS.includes(auth.uid)) {
    return sendError(res, 403, "Backfill is disabled for this account.");
  }

  let body;
  try {
    body = await readBody(req, 512 * 1024);
  } catch {
    return sendError(res, 413, "Payload too large");
  }

  const items = Array.isArray(body.items) ? body.items.slice(0, MAX_ITEMS) : [];
  if (items.length === 0) return sendError(res, 400, "No items provided");

  // A user may backfill once per day (front-end gates it to a single shot).
  // Charged AFTER body validation so an oversized/empty POST can't burn the
  // small 5/day budget.
  const rl = await rateLimitUser(`backfill:${auth.uid}`, { max: 5, windowMs: 24 * 60 * 60 * 1000 });
  if (!rl.ok) return sendError(res, 429, "Backfill rate limit exceeded. Try again tomorrow.");

  let saved = 0;
  for (const item of items) {
    try {
      const ok = await savePoolQuestion(item);
      if (ok) saved += 1;
    } catch {
      // best-effort per item — keep going
    }
  }

  return res.status(200).json({ ok: true, saved, total: items.length });
}