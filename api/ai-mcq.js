// WARAQ MCQ generator proxy (Vercel serverless).
// Holds Gemini/Groq keys server-side. Requires a Firebase ID token.
// Body: { prompt, attempts } -> returns raw model JSON text (Gemini -> Groq).

import { readAuth, readBody, sendError, rateLimitUser, geminiText, groqText } from "./_utils.js";

export const config = { runtime: "nodejs", region: "auto" };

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

  // Gemini first, then Groq — return the model's raw text.
  const geminiTextOut = await geminiText(prompt, { temperature: 0.8, maxOutputTokens: 512 });
  if (geminiTextOut) return res.status(200).json({ ok: true, text: geminiTextOut });

  const groqTextOut = await groqText(
    [{ role: "user", content: prompt }],
    { temperature: 0.8, max_tokens: 512 }
  );
  if (!groqTextOut) return res.status(200).json({ ok: false, error: "Both AI providers failed" });

  return res.status(200).json({ ok: true, text: groqTextOut });
}