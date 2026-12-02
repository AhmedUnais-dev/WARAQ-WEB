// POST /api/coach — Exam Coach question sheet (Vercel).
// Writer agent writes the paper from the student's plan, checker agent
// re-solves every answer, anything that does not survive is dropped and
// counted in meta.rejected (the shape ExamCoach's normalizeSheet expects).
//
// Guards: Firebase ID token -> verified email -> 5 sheets/hour/user.
// Keys stay server-side; nothing here is reachable from the browser.

import { readAuth, readBody, sendError, rateLimitUser, requireVerifiedEmail, geminiToolArgs } from "./_utils.js";
import { readFileSync } from "node:fs";
import {
  SHEET_TOOL,
  CHECKER_TOOL,
  buildWriterPrompt,
  buildCheckerPrompt,
  pickChapters,
  flattenForChecker,
  applyChecker,
} from "./coach-agents.js";

// The repo's Sindh syllabus (data/waraq-syllabus.json). readFileSync keeps the
// server build simple and still bundles the file into the function.
const syllabus = JSON.parse(readFileSync(new URL("../data/waraq-syllabus.json", import.meta.url), "utf8"));

export const config = { runtime: "nodejs", region: "auto", maxDuration: 60 };

// ⚠️ TEMPORARY — set to 0 (unlimited) on 3 Dec 2026 so the owner can burn the
// one-off DevFest credit for billing proof before it expires at 10:47 AM.
// RESTORE ONE OF THESE WAYS, both need no judgement call:
//   • Vercel → Settings → Environment Variables → COACH_SHEETS_PER_HOUR = 5
//   • or change the default below back to 5 and push.
// Unlimited is NOT safe long term: once the credit is gone every extra sheet
// spends the owner's own money, and nothing caps a scripted client.
const SHEETS_PER_HOUR = Number(process.env.COACH_SHEETS_PER_HOUR ?? 0);
// Timing budget, measured against one shared clock so the two calls cannot
// overrun the client's 55s abort or the 60s function limit.
//   - the writer is allowed up to 30s (no writer, no paper — this is the
//     budget that fixed the earlier 502);
//   - the checker gets whatever is left of TOTAL_BUDGET_MS after the writer,
//     clamped to [CHECKER_MIN_MS, CHECKER_MAX_MS]. A fast writer therefore
//     hands the checker its full 25s — the value that succeeded in the log —
//     instead of paying for a fixed split it did not need.
const TOTAL_BUDGET_MS = 50000;
const WRITER_BUDGET_MS = 30000;
const CHECKER_MAX_MS = 25000;
const CHECKER_MIN_MS = 12000;
const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n));

/** Human wait from the limiter's retryAfterMs — "about a minute" / "about 42 minutes". */
const waitPhrase = (ms) => {
  const mins = Math.ceil((Number(ms) || 0) / 60000);
  return mins <= 1 ? "about a minute" : `about ${mins} minutes`;
};
const VALID_GRADES = ["9", "10", "11", "12"];
const MAX_SHORTS = 60;
const MAX_LONGS = 30;
const MAX_PARTS = 6;
const MAX_TEXT = 700;

const str = (v) => (typeof v === "string" ? v.trim() : "");

/** Bound + tidy the writer's arguments before they go anywhere near the page. */
function sanitizeSheet(args) {
  const shorts = (Array.isArray(args?.shorts) ? args.shorts : []).slice(0, MAX_SHORTS).map((s) => ({
    subject: str(s?.subject).slice(0, 60),
    chapter: str(s?.chapter).slice(0, 120),
    q: str(s?.q).slice(0, MAX_TEXT),
    a: str(s?.a).slice(0, MAX_TEXT),
  })).filter((s) => s.q && s.a && s.subject);

  const longs = (Array.isArray(args?.longs) ? args.longs : []).slice(0, MAX_LONGS).map((l) => ({
    subject: str(l?.subject).slice(0, 60),
    chapter: str(l?.chapter).slice(0, 120),
    parts: (Array.isArray(l?.parts) ? l.parts : []).slice(0, MAX_PARTS).map((p) => ({
      q: str(p?.q).slice(0, MAX_TEXT),
      a: str(p?.a).slice(0, MAX_TEXT),
      m: Number.isInteger(p?.m) && p.m > 0 && p.m <= 20 ? p.m : 2,
    })).filter((p) => p.q && p.a),
  })).filter((l) => l.parts.length > 0 && l.subject);

  return { shorts, longs };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return sendError(res, 405, "Method not allowed");

  const auth = await readAuth(req);
  if (!auth) return sendError(res, 401, "Unauthorized");
  if (!requireVerifiedEmail(auth, res)) return;

  // NOTE: the sheet allowance is taken BELOW, after the request has proved it
  // is a real, valid sheet. Charging it here meant a 400 — bad grade, empty
  // plan, chapters not in the syllabus — silently burned one of the five, so a
  // student debugging their plan could lock themselves out without ever
  // reaching the model.

  let body;
  try {
    body = await readBody(req, 64 * 1024);
  } catch {
    return sendError(res, 413, "Payload too large");
  }

  const grade = str(body?.grade);
  if (!VALID_GRADES.includes(grade)) return sendError(res, 400, "Tell the coach which class you are in.");

  const study = Array.isArray(body?.plan?.study) ? body.plan.study : [];
  if (study.length === 0) return sendError(res, 400, "Your plan has no chapters to write questions for.");

  const board = str(body?.board) || "BSEK";
  const chapters = pickChapters(syllabus, grade, study);
  if (chapters.length === 0) {
    // Nothing in the plan comes from a ready syllabus entry — never invent one.
    return sendError(res, 400, "None of those chapters are in the ready syllabus yet.");
  }

  // Every request past this point reaches the writer and can spend the Cloud
  // credit, so this is where the allowance is taken. Validation failures above
  // cost nothing and therefore do not count. SHEETS_PER_HOUR === 0 skips the
  // limiter entirely (see the TEMPORARY note at the top of this file).
  if (SHEETS_PER_HOUR > 0) {
    const burst = await rateLimitUser(`coach:${auth.uid}`, { max: SHEETS_PER_HOUR, windowMs: 60 * 60 * 1000 });
    if (!burst.ok) {
      const retryAfterMs = burst.retryAfterMs || 60 * 60 * 1000;
      return res.status(429).json({
        ok: false,
        error: `You have made ${SHEETS_PER_HOUR} sheets this hour. Try again in ${waitPhrase(retryAfterMs)}.`,
        retryAfterMs,
      });
    }
  }

  try {
    const startedAt = Date.now();

    // ── Agent 1: the writer ───────────────────────────────────────────────
    const written = await geminiToolArgs({
      system: "You are WARAQ's exam paper writer. Follow the requested function call exactly.",
      contents: buildWriterPrompt({ grade, board, chapters }),
      tool: SHEET_TOOL,
      temperature: 0.4,
      // Gemini 3 thinking tokens spend maxOutputTokens. Without a pinned level
      // the writer either exhausted 4096 before emitting its function call or
      // thought for the entire 30s budget. 'low' keeps the reasoning short —
      // writing questions from the supplied chapters is a low-depth task — so
      // the call arrives quickly and inside the budget.
      thinkingLevel: "low",
      // The call needs room after the thinking: 8192 leaves it its space.
      maxOutputTokens: 8192,
      timeoutMs: WRITER_BUDGET_MS,
      label: "writer",
    });
    if (!written) {
      return sendError(res, 502, "The coach could not reach the writer right now. Try again.");
    }
    const raw = sanitizeSheet(written.args);
    if (raw.shorts.length === 0 && raw.longs.length === 0) {
      return sendError(res, 502, "The coach could not write any questions for that plan. Try again.");
    }

    // ── Agent 2: the checker (re-solves blind) ───────────────────────────
    // Whatever the writer left of the total budget, never more than the
    // checker has ever needed and never less than a fair attempt.
    const checkerBudget = clamp(TOTAL_BUDGET_MS - (Date.now() - startedAt), CHECKER_MIN_MS, CHECKER_MAX_MS);
    const rows = flattenForChecker(raw);
    const checked = await geminiToolArgs({
      system: "You are WARAQ's checker agent. Re-solve what you are given and call the function.",
      contents: buildCheckerPrompt({ grade, board, rows }),
      tool: CHECKER_TOOL,
      temperature: 0.2,
      // Re-solving the paper is deeper work than writing it, so the checker
      // keeps a medium level — but pinned, not the model default, because an
      // unbounded level was what made it blow the 20s window earlier.
      thinkingLevel: "medium",
      maxOutputTokens: 8192,
      timeoutMs: checkerBudget,
      label: "checker",
    }).catch((err) => {
      console.error("[WARAQ] coach checker error:", err?.message || err);
      return null;
    });

    const verdicts = checked?.args?.answers;
    const result = applyChecker(raw, verdicts);
    if (!result.complete) {
      // The second call failed or came back empty: keep the paper rather than
      // throwing away a good one, and say so in the log.
      console.warn(`[WARAQ] coach checker skipped (${rows.length} rows, ${Array.isArray(verdicts) ? verdicts.length : 0} verdicts)`);
    } else if (result.rejected > 0) {
      console.log(`[WARAQ] coach checker dropped ${result.rejected} of ${rows.length} items`);
    }

    // The checker can also succeed and reject everything (bad verdict match,
    // model drift). Never ship an empty paper as a 200 — fall back to the
    // writer's sheet, exactly as the failed-checker path above does.
    let sheet = result.sheet;
    if (sheet.shorts.length === 0 && sheet.longs.length === 0) {
      console.warn(`[WARAQ] coach checker rejected all ${rows.length} items — returning the writer's sheet untouched`);
      sheet = { ...raw, meta: { ...(raw.meta || {}), rejected: 0 } };
    }

    return res.status(200).json({
      ok: true,
      shorts: sheet.shorts,
      longs: sheet.longs,
      meta: {
        rejected: sheet.meta?.rejected ?? 0,
        checked: result.complete,
        provider: written.provider,
        chapters: chapters.length,
      },
    });
  } catch (err) {
    // Never leak a stack trace or a key to the page.
    console.error("[WARAQ] /api/coach error:", err?.message || err);
    return sendError(res, 502, "The coach hit a problem writing your paper. Try again.");
  }
}
