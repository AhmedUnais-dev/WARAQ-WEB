// WARAQ MCQ generator proxy (Vercel serverless).
// Apex / Flare model switcher with per-model durable quotas. Holds the AI keys
// server-side. Requires a Firebase ID token.
// Body: { prompt, subject, grade, difficulty, chapter, model: "apex"|"flare" }

import { readAuth, readBody, sendError, rateLimitUser, geminiText, groqText, modelQuota, savePoolQuestion } from "./_utils.js";

export const config = { runtime: "nodejs", region: "auto" };

const QUOTAS = {
  apex: { max: 80 },
  flare: { max: 100 },
};
const VALID_MODELS = ["apex", "flare"];

export default async function handler(req, res) {
  if (req.method !== "POST") return sendError(res, 405, "Method not allowed");

  const auth = await readAuth(req);
  if (!auth) return sendError(res, 401, "Unauthorized");

  const rl = rateLimitUser(auth.uid, { max: 60, windowMs: 60000 });
  if (!rl.ok) {
    return res.status(429).json({ ok: false, error: "Rate limit exceeded. Slow down a bit." });
  }

  let body;
  try {
    body = await readBody(req);
  } catch {
    return sendError(res, 413, "Payload too large");
  }

  const prompt = String(body.prompt || "").slice(0, 4000);
  if (!prompt) return sendError(res, 400, "Missing prompt");

  const model = VALID_MODELS.includes(body.model) ? body.model : "apex";
  const q = await modelQuota(auth.uid, model, QUOTAS[model].max);
  if (!q.ok) {
    return res.status(429).json({
      ok: false,
      error: "AI limit reached",
      quotaResetsInMs: q.resetsInMs,
      model,
    });
  }

  // Tags for the shared pool (client sends these; strictly type-checked).
  const poolTags = {
    subject: String(body.subject || "").slice(0, 50),
    difficulty: String(body.difficulty || "").slice(0, 10),
    grades: [],
    chapter: String(body.chapter || "").slice(0, 100).trim(),
  };
  const rawGrade = parseInt(body.grade, 10);
  if (Number.isInteger(rawGrade) && rawGrade >= 9 && rawGrade <= 12) poolTags.grades = [rawGrade];

  // Route by chosen model. If the chosen provider fails AND the other has quota,
  // fall back to the other so the student isn't left with an error wall.
  let text = null;
  let used = model;
  if (model === "flare") {
    text = await groqText([{ role: "user", content: prompt }], { temperature: 0.8, max_tokens: 512 });
    if (!text) {
      used = "apex";
      const other = await modelQuota(auth.uid, "apex", QUOTAS.apex.max);
      if (other.ok) text = await geminiText(prompt, { temperature: 0.8, maxOutputTokens: 512 });
    }
  } else {
    text = await geminiText(prompt, { temperature: 0.8, maxOutputTokens: 512 });
    if (!text) {
      used = "flare";
      const other = await modelQuota(auth.uid, "flare", QUOTAS.flare.max);
      if (other.ok) text = await groqText([{ role: "user", content: prompt }], { temperature: 0.8, max_tokens: 512 });
    }
  }

  if (!text) return res.status(200).json({ ok: false, error: "Both AI providers failed" });

  const pooled = await savePoolQuestion(parseMcq(text, poolTags));
  return res.status(200).json({ ok: true, text, pooled, model, used, fallback: used !== model });
}

function parseMcq(text, tags) {
  try {
    const cleaned = String(text).replace(/```json\n?/g, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    if (!parsed || typeof parsed !== "object") return null;
    return {
      subject: tags.subject,
      difficulty: tags.difficulty,
      grades: tags.grades,
      chapter: tags.chapter,
      question: parsed.question,
      options: parsed.options,
      correct: parsed.correct,
      explanation: parsed.explanation,
    };
  } catch {
    return null;
  }
}