// WARAQ AI Tutor proxy (Vercel serverless).
// Holds Gemini/Groq keys server-side. Requires a Firebase ID token.
// Body: { messages: [{role:"user"|"assistant", text}], user: {grade, stream} }

import { readAuth, readBody, sendError, rateLimitUser, pickText } from "./_utils.js";

export const config = { runtime: "nodejs", region: "auto" };

const MAX_HISTORY_TURNS = 16;

const VALID_GRADES = ["9", "10", "11", "12"];
const VALID_STREAMS = ["Pre-Engineering", "Pre-Medical", "Computer Science", "Commerce"];
function buildSystemPrompt(user) {
  const rawGrade = String(user?.grade || "").trim().slice(0, 4);
  const grade = VALID_GRADES.includes(rawGrade) ? rawGrade : "9";
  const rawStream = String(user?.stream || "").trim().slice(0, 30);
  const matchedStream = VALID_STREAMS.find((s) => s.toLowerCase() === rawStream.toLowerCase());
  const stream = matchedStream ? ", " + matchedStream : "";
  return `You are WARAQ AI Tutor, a friendly expert tutor for Pakistani Sindh Board students (BSEK/BIEK). The student is in Class ${grade}${stream}. Keep answers concise, use examples relevant to Pakistani students. If explaining science, use everyday examples. For math, show step-by-step solutions. Reply in plain text only — no images, no markdown tables, no special formatting.`;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return sendError(res, 405, "Method not allowed");

  const auth = await readAuth(req);
  if (!auth) return sendError(res, 401, "Unauthorized");

  const rl = rateLimitUser(auth.uid, { max: 30, windowMs: 60000 });
  if (!rl.ok) {
    return res.status(429).json({ ok: false, error: "Rate limit exceeded. Slow down a bit." });
  }

  let body;
  try {
    body = await readBody(req);
  } catch {
    return sendError(res, 413, "Payload too large");
  }

  const raw = Array.isArray(body.messages) ? body.messages.slice(-MAX_HISTORY_TURNS) : [];
  if (raw.length === 0) return sendError(res, 400, "No messages provided");

  const sanitized = raw.map((m) => ({
    role: m.role === "user" ? "user" : "assistant",
    text: String(m.text || "").slice(0, 1000),
  }));

  // Gemini wants role "model" for assistant turns.
  const contents = sanitized.map((m) => ({
    role: m.role === "user" ? "user" : "model",
    parts: [{ text: m.text }],
  }));
  const geminiInput = [
    { role: "user", parts: [{ text: buildSystemPrompt(body.user) }] },
    ...contents,
  ];
  const groqMessages = [
    { role: "system", content: buildSystemPrompt(body.user) },
    ...sanitized.map((m) => ({ role: m.role, content: m.text })),
  ];

  const promptText = geminiInput.map((c) => c.parts?.map((p) => p.text).join("\n")).join("\n");

  const reply = await pickText(promptText, groqMessages, {
    gemini: { temperature: 0.7, maxOutputTokens: 1024 },
    groq: { temperature: 0.7, max_tokens: 1024 },
  });

  if (!reply) {
    return res.status(200).json({
      ok: true,
      text: "I'm having trouble connecting right now. Please check your internet and try again.",
    });
  }

  return res.status(200).json({ ok: true, text: reply });
}