// Shared helpers for WARAQ Vercel serverless AI proxies.
// Holds the AI keys server-side via non-VITE_ env vars so they never ship to
// the browser bundle. Verifies the caller's Firebase ID token so only signed-in
// users can burn AI quota, and rate-limits per user.

import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

export function getFirebaseAdmin() {
  if (getApps().length) return getApps()[0];

  // Prefer service account when available (full admin access).
  // Falls back to projectId-only (sufficient for token verification).
  const saJson = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (saJson) {
    try {
      const sa = JSON.parse(saJson);
      if (sa.project_id && sa.client_email && sa.private_key) {
        return initializeApp({ credential: cert(sa) });
      }
    } catch (err) {
      console.error("[WARAQ] Failed to parse the Firebase service account JSON:", err?.message);
    }
  }

  // Fallback: projectId only (token verification + public Firestore reads)
  return initializeApp({ projectId: process.env.VITE_FIREBASE_PROJECT_ID });
}

/**
 * Verify a Firebase ID token from the Authorization header.
 * Returns { uid, emailVerified } or null if missing/invalid.
 */
export async function readAuth(req) {
  try {
    const header = req.headers?.authorization || "";
    const token = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
    if (!token) return null;
    const { getAuth } = await import("firebase-admin/auth");
    const app = getFirebaseAdmin();
    const decoded = await getAuth(app).verifyIdToken(token);
    return { uid: decoded.uid, emailVerified: decoded.email_verified === true };
  } catch {
    return null;
  }
}

// ── Shared MCQ pool (server-side writes) ────────────────────────────────────
// The pool is a Firestore collection /mcqPool/{docId}. Clients can only READ
// it (see firestore.rules); writes go through this admin path so no client can
// spam garbage into the pool. Requires the admin service account credential.
const POOL_APP_NAME = "waraq-pool-writes";

export function getPoolAdmin() {
  const existing = getApps().find((a) => a.name === POOL_APP_NAME);
  if (existing) return existing;
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw);
    if (!sa.project_id || !sa.client_email || !sa.private_key) return null;
    return initializeApp({ credential: cert(sa) }, POOL_APP_NAME);
  } catch {
    return null;
  }
}

// Deterministic docId from question text → natural dedup for identical questions.
export function poolDocId(subject, questionText) {
  const base = String(subject || "").trim().toLowerCase() + "|" + String(questionText || "").trim().toLowerCase();
  let hash = 5381;
  for (let i = 0; i < base.length; i++) {
    hash = ((hash << 5) + hash + base.charCodeAt(i)) >>> 0;
  }
  return hash.toString(36);
}

// "Sindhi" is a real Class-10 (STBB) subject — without it here, Sindhi quizzes
// silently never pooled and backfill dropped them (client whitelist matches).
const POOL_VALID_SUBJECTS = ["Physics","Chemistry","Biology","Mathematics","English","Urdu","Sindhi","Islamiyat","Pakistan Studies","Computer Science","Economics","Statistics","Accounting","Commerce","Banking","Business Mathematics","Commercial Geography","Business Statistics"];
const POOL_DIFFICULTY = ["easy", "medium", "hard"];

// Validate + normalize a pool question. Returns the doc payload or null.
export function normalizePoolQuestion(q) {
  if (!q || typeof q !== "object") return null;
  const question = typeof q.question === "string" ? q.question.trim().slice(0, 300) : "";
  if (!question) return null;
  const options = Array.isArray(q.options)
    ? q.options.map((o) => String(o || "").trim().slice(0, 200))
    : [];
  if (options.length !== 4 || options.some((o) => !o)) return null;
  const correct = q.correct;
  if (!Number.isInteger(correct) || correct < 0 || correct > 3) return null;
  const subject = String(q.subject || "").slice(0, 50);
  if (!POOL_VALID_SUBJECTS.includes(subject)) return null;
  const difficulty = POOL_DIFFICULTY.includes(q.difficulty) ? q.difficulty : "medium";
  const grades = Array.isArray(q.grades) ? q.grades.map(Number).filter((g) => Number.isInteger(g) && g >= 9 && g <= 12) : [];
  if (grades.length === 0) return null;
  return {
    subject,
    grades,
    difficulty,
    chapter: typeof q.chapter === "string" ? q.chapter.trim().slice(0, 100) : "",
    question,
    options,
    correct,
    explanation: typeof q.explanation === "string" ? q.explanation.trim().slice(0, 300) : "",
  };
}

// Write one question to /mcqPool. Best-effort; returns true if newly created.
export async function savePoolQuestion(q) {
  const admin = getPoolAdmin();
  if (!admin) return false;
  const norm = normalizePoolQuestion(q);
  if (!norm) return false;
  try {
    const db = getFirestore(admin);
    const ref = db.collection("mcqPool").doc(poolDocId(norm.subject, norm.question));
    const grade = norm.grades[0];
    const key = [norm.subject, String(grade), norm.difficulty].join("::");
    // create(), not set(): a docId hash collision between two DIFFERENT
    // questions must not silently overwrite one, and "returns true if newly
    // created" was a lie with set() (it re-wrote existing docs too).
    await ref.create({ ...norm, key, createdAt: new Date().toISOString() });
    return true;
  } catch (err) {
    if (err?.code === "already-exists" || err?.code === 5) return false;
    console.error("[WARAQ] savePoolQuestion failed:", err?.code || err?.message);
    return false;
  }
}

// Per-key burst limiter.
// Durable path: Firestore /rateLimits/rl:{key} (client access denied by rules;
// admin SDK writes it) so the window survives cold starts and is shared across
// Vercel instances — same mechanics as modelQuota below. Without the admin
// service account it degrades to the in-memory counter (dev / no SA). On a
// Firestore error WITH the credential configured it FAILS CLOSED, matching
// modelQuota's posture (a limiter glitch must not open a hole).
// ASYNC — callers must await.
const buckets = new Map();
function incr(key, now, windowMs) {
  const cur = buckets.get(key);
  if (!cur || now - cur.start > windowMs) {
    buckets.set(key, { start: now, count: 1 });
    return 1;
  }
  cur.count += 1;
  return cur.count;
}
export async function rateLimitUser(key, { max = 30, windowMs = 60000 } = {}) {
  const now = Date.now();
  const admin = getFirebaseAdminStrict();
  if (!admin) {
    // No admin credential — per-instance memory only (previous behavior).
    const count = incr(`u:${key}`, now, windowMs);
    return {
      ok: count <= max,
      count,
      retryAfterMs: Math.max(0, windowMs - (now - (buckets.get(`u:${key}`)?.start || now))),
    };
  }
  try {
    const db = getFirestore(admin);
    const ref = db.doc(`rateLimits/rl:${key}`);
    return await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists ? snap.data() : null;
      let windowStart = data?.windowStart || now;
      let count = 0;
      if (snap.exists && now - windowStart < windowMs) {
        count = data.count || 0;
      } else {
        windowStart = now; // new window
      }
      if (count >= max) {
        return { ok: false, count, max, retryAfterMs: Math.max(0, windowMs - (now - windowStart)) };
      }
      tx.set(ref, { windowStart, count: count + 1 });
      return { ok: true, count: count + 1, max, retryAfterMs: 0 };
    });
  } catch (err) {
    console.error("[WARAQ] rateLimitUser error:", err?.code || err?.message || err);
    // Credential configured but bookkeeping failed -> fail CLOSED.
    return { ok: false, count: max, max, retryAfterMs: windowMs };
  }
}

// ── Durable per-user, per-model quota (Claude-style rolling window) ──────────
// Backed by Firestore /rateLimits/{key} so it survives cold starts and is
// global across Vercel instances. Fixed rolling window per model:
//   Apex (Gemini) -> 3h window
//   Flare (Groq)   -> 2h window
// Requires the admin service account credential. If it is MISSING, quota
// degrades to the in-memory burst guard above (fail-open). If the credential
// IS configured but the Firestore bookkeeping errors, we FAIL CLOSED (deny)
// so a quota glitch cannot be used to bypass the caps.
const MODEL_WINDOWS = {
  apex: 3 * 60 * 60 * 1000, // 3h
  flare: 2 * 60 * 60 * 1000, // 2h
};

export function getFirebaseAdminStrict() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
  if (!raw) return null;
  try {
    const sa = JSON.parse(raw);
    if (!sa.project_id || !sa.client_email || !sa.private_key) return null;
    return getFirebaseAdmin();
  } catch {
    return null;
  }
}

/**
 * Consume 1 quota unit for a per-user, per-model window.
 * Returns { ok, used, max, resetsInMs }.
 *   ok=true  -> allowed and 1 consumed
 *   ok=false -> not allowed (caller should NOT call the AI)
 *
 * Failure handling: without the admin service account the quota degrades to a
 * per-instance in-memory counter (app still works). When the credential IS
 * configured but Firestore bookkeeping errors, we FAIL CLOSED (deny) so a
 * quota-glitch cannot be used to bypass the caps and burn AI tokens.
 */
export async function modelQuota(uid, model, max) {
  const key = `${model}:${uid}`;
  const windowMs = MODEL_WINDOWS[model] || 3 * 60 * 60 * 1000;
  const now = Date.now();
  const admin = getFirebaseAdminStrict();
  const durable = !!admin;
  try {
    if (!admin) {
      // No service account -> fall back to in-memory (loosened burst guard).
      const count = incr(`q:${key}`, now, windowMs);
      const resetsInMs = Math.max(0, windowMs - (now - (buckets.get(`q:${key}`)?.start || now)));
      return { ok: count <= max, used: count, max, resetsInMs };
    }
    const db = getFirestore(admin);
    const ref = db.doc(`rateLimits/${key}`);
    const result = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref);
      const data = snap.exists ? snap.data() : null;
      let windowStart = data?.windowStart || now;
      let count = 0;
      if (snap.exists && now - windowStart < windowMs) {
        count = data.count || 0;
      } else {
        windowStart = now; // new window
      }
      if (count >= max) {
        const resetsInMs = Math.max(0, windowMs - (now - windowStart));
        return { ok: false, used: count, max, resetsInMs, windowStart };
      }
      const next = count + 1;
      tx.set(ref, { windowStart, count: next });
      return { ok: true, used: next, max, resetsInMs: 0, windowStart };
    });
    return { ok: result.ok, used: result.used, max: result.max, resetsInMs: result.resetsInMs };
  } catch (err) {
    console.error("[WARAQ] modelQuota error:", err?.code || err?.message || err);
    if (!durable) {
      // No admin credential anywhere -> never block the app, degrade to memory.
      const count = incr(`q:${key}`, now, windowMs);
      return { ok: count <= max, used: count, max, resetsInMs: 0 };
    }
    // Credential configured but quota check failed -> fail CLOSED so abusers
    // cannot blow through the model caps.
    return { ok: false, used: max, max, resetsInMs: 0 };
  }
}

/** Send a small JSON error. */
export function sendError(res, status, message) {
  return res.status(status).json({ ok: false, error: message });
}

/**
 * AI endpoints require a verified email so throwaway, unverified signups
 * cannot burn Gemini/Groq quota. Returns false (and 403) when blocked.
 */
export function requireVerifiedEmail(auth, res) {
  if (auth.emailVerified !== true) {
    sendError(res, 403, "Verify your email to use AI features.");
    return false;
  }
  return true;
}

/** Read + size-limit the JSON body. Throws if oversized. */
export async function readBody(req, maxBytes = 16 * 1024) {
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) throw new Error("Payload too large");
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  if (!raw) return {};
  try { return JSON.parse(raw); } catch { return {}; }
}

const abort = (ms) => AbortSignal.timeout(ms);

// ── Gemini over Vertex AI (Exam Coach routes only) ─────────────────────────
// Owner rule (Option A): only the Exam Coach paths — /api/coach and the
// nightly job — go through Vertex AI (`GEMINI_VERTEX_KEY`, vertexai: true) so
// their usage bills to the linked Cloud project (the DevFest credits).
// geminiText (AI Tutor / AI MCQ) stays exactly on the AI Studio endpoint with
// `GEMINI_KEY`. `@google/genai` is imported lazily, so a missing package just
// makes the Vertex helpers return null.

const MODEL = () => process.env.GEMINI_MODEL || "gemini-3.8-flash";
const SYSTEM_PART = (system) => (system ? { parts: [{ text: system }] } : undefined);
// contents as a plain string is only understood by the SDK; both routes get
// the same explicit Content[] body.
const CONTENTS = (contents) =>
  Array.isArray(contents) ? contents : [{ role: "user", parts: [{ text: String(contents ?? "") }] }];

/** Race a promise against a hard deadline. The loser's late rejection is
 *  already attached to the race, so it never surfaces as an unhandled one.
 *  Every run logs how long it took and what budget it had, so a slow model is
 *  visible in the Vercel log instead of looking like a silent null. */
async function raceTimeout(promise, ms, label = "call") {
  let timer;
  let timedOut = false;
  const started = Date.now();
  const guard = new Promise((resolve) => {
    timer = setTimeout(() => {
      timedOut = true;
      resolve(null);
    }, ms);
  });
  try {
    const res = await Promise.race([promise, guard]);
    // On a timeout the guard wins the race, so skip the "finished" line —
    // the finally below already reports it as a timeout.
    if (!timedOut) console.log(`[WARAQ] ${label} finished in ${Date.now() - started}ms (budget ${ms}ms)`);
    return res;
  } finally {
    clearTimeout(timer);
    if (timedOut) console.error(`[WARAQ] ${label} TIMED OUT after ${Date.now() - started}ms (budget ${ms}ms)`);
  }
}

/** Gemini 3.x can prepend thought parts — take the first non-thought text. */
function textOf(res) {
  const parts = res?.candidates?.[0]?.content?.parts || [];
  const text = parts.find((p) => p && p.thought !== true && typeof p.text === "string")?.text;
  return typeof text === "string" && text.trim() ? text : null;
}

function callOf(res, name) {
  const parts = res?.candidates?.[0]?.content?.parts || [];
  const fc = parts.find((p) => p && p.functionCall)?.functionCall;
  if (!fc || (name && fc.name !== name) || !fc.args) return null;
  return fc.args;
}

/** One line explaining WHY a response had no usable function call: finish
 *  reason, which part kinds came back, token spend (thinking counts against
 *  maxOutputTokens on Gemini 3, so a MAX_TOKENS finish with a big thought
 *  column is the smoking gun) and a head of any text it wrote instead. */
function whyNot(res) {
  const cand = res?.candidates?.[0];
  const u = res?.usageMetadata || {};
  const parts = cand?.content?.parts || [];
  const kinds = parts
    .map((p) => (p.thought ? 'thought' : p.functionCall ? 'functionCall' : typeof p.text === 'string' ? 'text' : '?'))
    .join(',');
  const block = res?.promptFeedback?.blockReason;
  const head = textOf(res);
  return (
    `finish=${cand?.finishReason || '?'} parts=[${kinds || 'empty'}]` +
    ` out=${u.candidatesTokenCount ?? '?'} thought=${u.thoughtsTokenCount ?? u.thoughtTokenCount ?? 0}` +
    (block ? ` blocked=${block}` : '') +
    (head ? ` textHead=${JSON.stringify(head.slice(0, 160))}` : '')
  );
}

/** Model sometimes answers a function call in plain JSON text — accept that too. */
function jsonOf(res) {
  const raw = textOf(res);
  if (!raw) return null;
  const m = raw.match(/\{[\s\S]*\}/);
  if (!m) return null;
  try { return JSON.parse(m[0]); } catch { return null; }
}

/** Vertex AI generateContent -> parsed response | null. Never throws. */
async function vertexGenerate({ system, contents, tools, toolConfig, generationConfig, thinkingLevel, timeoutMs = 8000, label }) {
  if (!process.env.GEMINI_VERTEX_KEY) {
    console.error("[WARAQ] vertexGenerate: GEMINI_VERTEX_KEY is not set");
    return null;
  }
  try {
    const { GoogleGenAI } = await import("@google/genai");
    const ai = new GoogleGenAI({ vertexai: true, apiKey: process.env.GEMINI_VERTEX_KEY });
    // Build the config explicitly: undefined keys must not reach the SDK.
    const config = { ...(generationConfig || {}) };
    if (system) config.systemInstruction = SYSTEM_PART(system);
    if (tools && tools.length) config.tools = tools;
    if (toolConfig) config.toolConfig = toolConfig;
    // Gemini 3 thinks on by default and those tokens are spent INSIDE
    // maxOutputTokens, so an unset level meant the writer either ran out of
    // tokens before emitting its function call (finish=MAX_TOKENS, empty
    // output) or thought for the whole 30s budget. thinkingLevel pins it.
    // Only for Gemini 3+: on 2.5 thinkingLevel is a 400, and thinkingBudget
    // is deprecated there.
    if (thinkingLevel && /^gemini-[34]/.test(MODEL())) {
      config.thinkingConfig = { thinkingLevel };
    }
    const res = await raceTimeout(
      ai.models.generateContent({
        model: MODEL(),
        contents: CONTENTS(contents),
        config,
      }),
      timeoutMs,
      `vertexGenerate(${label || "unnamed"})`
    );
    return res || null;
  } catch (err) {
    console.error("[WARAQ] vertexGenerate error:", err?.message || err);
    return null;
  }
}

/** Same call on the AI Studio endpoint (raw fetch, key #1) -> response | null. */
async function studioGenerate({ system, contents, tools, toolConfig, generationConfig, timeoutMs = 8000 }) {
  const key = process.env.GEMINI_KEY;
  if (!key) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL()}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          ...(system ? { systemInstruction: SYSTEM_PART(system) } : {}),
          contents: CONTENTS(contents),
          ...(tools ? { tools } : {}),
          ...(toolConfig ? { toolConfig } : {}),
          ...(generationConfig ? { generationConfig } : {}),
        }),
        signal: abort(timeoutMs),
      }
    );
    if (!res.ok) return null;
    return await res.json();
  } catch (err) {
    console.error("[WARAQ] studioGenerate error:", err?.name === "AbortError" ? `timeout (${timeoutMs}ms)` : err?.message || err);
    return null;
  }
}

/**
 * One function-calling round trip. Vertex only when GEMINI_VERTEX_KEY is set
 * (the owner's rule: Gemini goes through Vertex so usage bills to the credit
 * project — the AI Studio endpoint stays untouched in that case). Returns
 * { args, provider } or null — never throws, so the caller can answer with a
 * clean retryable error.
 */
export async function geminiToolArgs({ system, contents, tool, temperature, maxOutputTokens, thinkingLevel, timeoutMs = 25000, label }) {
  const generationConfig = { temperature, maxOutputTokens };
  const tools = [{ functionDeclarations: [tool] }];
  const toolConfig = { functionCallingConfig: { mode: "ANY" } };

  if (process.env.GEMINI_VERTEX_KEY) {
    // Two attempts share ONE deadline, so a retry can never push the route
    // past its total budget: attempt 2 only gets the time attempt 1 left.
    // Gemini 3 sometimes answers with prose or an exhausted token budget
    // instead of the required call; a fresh sample usually complies.
    const deadline = Date.now() + timeoutMs;
    for (let attempt = 1; attempt <= 2; attempt += 1) {
      const left = deadline - Date.now();
      if (left < 3000) break;
      const onVertex = await vertexGenerate({
        system, contents, tools, toolConfig, generationConfig, thinkingLevel,
        timeoutMs: left,
        label: attempt === 1 ? label : `${label || 'call'}-retry`,
      });
      const vertexArgs = onVertex ? (callOf(onVertex, tool.name) || jsonOf(onVertex)) : null;
      if (vertexArgs) return { args: vertexArgs, provider: "vertex" };
      // Every 502 the caller sends must have a reason line above it in the
      // Vercel log: no args means the call failed or returned no usable JSON.
      console.error(
        `[WARAQ] geminiToolArgs ${label || 'call'} attempt ${attempt}/2: ` +
          `${onVertex ? "a response but no usable function call" : "nothing"} (tool ${tool?.name || '?'})` +
          (onVertex ? ` — ${whyNot(onVertex)}` : "")
      );
    }
    return null;
  }

  // No Vertex key configured (fresh local setup) — legacy AI Studio leg.
  const onStudio = await studioGenerate({ system, contents, tools, toolConfig, generationConfig, timeoutMs });
  const studioArgs = onStudio ? (callOf(onStudio, tool.name) || jsonOf(onStudio)) : null;
  return studioArgs ? { args: studioArgs, provider: "studio" } : null;
}

/** Gemini call -> text | null. Never throws; failures return null so callers can fall back. */
export async function geminiText(prompt, { temperature, maxOutputTokens }) {
  const key = process.env.GEMINI_KEY;
  if (!key) return null;
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${process.env.GEMINI_MODEL || "gemini-3.8-flash"}:generateContent`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": key },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature, maxOutputTokens },
        }),
        signal: abort(8000),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    // Gemini 3.x can prepend thought parts — take the first non-thought text.
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts.find((p) => p && p.thought !== true && typeof p.text === "string")?.text;
    return typeof text === "string" && text.trim() ? text : null;
  } catch (err) {
    console.error("[WARAQ] geminiText error:", err?.name === "AbortError" ? "timeout (8s)" : err?.message || err);
    return null;
  }
}

/** Groq call (OpenAI-compat) -> text | null. Never throws; failures return null so callers can fall back. */
export async function groqText(messages, { temperature, max_tokens }) {
  const key = process.env.GROQ_KEY;
  if (!key) return null;
  const model = process.env.GROQ_MODEL || "openai/gpt-oss-120b";
  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, messages, temperature, max_tokens }),
      signal: abort(8000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content;
    return typeof text === "string" && text.trim() ? text : null;
  } catch (err) {
    console.error("[WARAQ] groqText error:", err?.name === "AbortError" ? "timeout (8s)" : err?.message || err);
    return null;
  }
}