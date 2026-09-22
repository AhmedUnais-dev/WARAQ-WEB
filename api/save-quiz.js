// WARAQ authoritative quiz-saver (Vercel serverless).
// Closes the client-side point-farming vector: the browser NEVER writes stat
// fields (points/quizzesCompleted/correctAnswers) directly. It sends the raw
// quiz result here with a Firebase ID token; we validate, then atomically write
// /users stats + an immutable /quizHistory record + the /public leaderboard
// mirror using the admin SDK (bypasses Firestore rules; trusted server writes).
//
// Body: { subject, score, total, grade, points, quizId }

import { readAuth, readBody, sendError, rateLimitUser } from "./_utils.js";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

export const config = { runtime: "nodejs", region: "auto" };

const VALID_GRADES = ["9", "10", "11", "12"];
const MAX_SCORE = 100;
const MAX_TOTAL = 100;
const MAX_POINTS = 2000;

// Use a named app to avoid conflict with _utils.js's default (projectId-only) app.
const ADMIN_APP_NAME = "waraq-admin-writes";

export function getAdmin() {
  // Check if our named app already exists
  const existing = getApps().find((a) => a.name === ADMIN_APP_NAME);
  if (existing) return existing;

  // Admin Firestore writes REQUIRE a service account.
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.error("[WARAQ] Firebase service account credential is not configured!");
    return null;
  }
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    const sa = JSON.parse(raw);
    if (!sa.project_id || !sa.client_email || !sa.private_key) {
      console.error("[WARAQ] Service account JSON missing required fields (project_id, client_email, private_key)");
      return null;
    }
    console.log("[WARAQ] Initializing named Admin app for project:", sa.project_id);
    return initializeApp({ credential: cert(sa) }, ADMIN_APP_NAME);
  } catch (err) {
    console.error("[WARAQ] Failed to init Admin SDK:", err?.message);
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") return sendError(res, 405, "Method not allowed");

  // IMPORTANT: Initialize Admin SDK with service account BEFORE readAuth()
  // because readAuth() initializes a projectId-only app that can't write to Firestore.
  const admin = getAdmin();
  if (!admin) return sendError(res, 503, "Quiz save temporarily unavailable — missing service account");

  const auth = await readAuth(req);
  if (!auth) return sendError(res, 401, "Unauthorized");

  const rl = await rateLimitUser(`save:${auth.uid}`, { max: 20, windowMs: 60000 });
  if (!rl.ok) return sendError(res, 429, "Rate limit exceeded. Slow down a bit.");

  let body;
  try {
    body = await readBody(req);
  } catch {
    return sendError(res, 413, "Payload too large");
  }

  const subject = String(body.subject || "").slice(0, 100).trim();
  const chapter = String(body.chapter || "").slice(0, 200).trim();
  const score = Number(body.score);
  const total = Number(body.total);
  const grade = String(body.grade || "9");
  const rawPoints = Number(body.points) > 0 ? Number(body.points) : score * 10;
  const earnedPoints = Math.min(rawPoints, score * 20);

  // Validate strictly — reject malformed/tampered values.
  if (!subject) return sendError(res, 400, "Missing subject");
  if (!Number.isInteger(score) || score < 0 || score > MAX_SCORE) return sendError(res, 400, "Invalid score");
  if (!Number.isInteger(total) || total <= 0 || total > MAX_TOTAL) return sendError(res, 400, "Invalid total");
  if (score > total) return sendError(res, 400, "Score cannot exceed total");
  if (!VALID_GRADES.includes(grade)) return sendError(res, 400, "Invalid grade");
  if (!Number.isInteger(earnedPoints) || earnedPoints < 0 || earnedPoints > MAX_POINTS) return sendError(res, 400, "Invalid points");

  const uid = auth.uid;
  try {
    const db = getFirestore(admin);

    // Reference helpers
    const userRef = db.doc(`users/${uid}`);
    const pubRef = db.doc(`public/${uid}`);

    // quizId (when sent) makes retries idempotent server-side: a repeated POST
    // with the same attempt id is detected BEFORE any stats are incremented.
    const rawQuizId = String(body.quizId || "").trim().slice(0, 80);
    const docId = /^[A-Za-z0-9_-]+$/.test(rawQuizId)
      ? rawQuizId
      : `${uid}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date();

    // History is stored in the user's subcollection — the same place the app
    // reads it (top-level /quizHistory is closed by rules and invisible to the
    // client, so a top-level write would never show in the user's history).
    const histRef = db.doc(`users/${uid}/quizHistory/${docId}`);

    const existingHist = await histRef.get().catch(() => null);
    if (existingHist?.exists) {
      // Same attempt already committed by an earlier (timed-out) request — no-op.
      return res.status(200).json({ ok: true, alreadySaved: true });
    }

    await db.runTransaction(async (tx) => {
      const userSnap = await tx.get(userRef);
      const user = userSnap.exists ? userSnap.data() : null;
      const name = user?.name || "Student";
      const email = user?.email || "";
      const school = user?.school || "";
      const board = user?.board || "BSEK";
      const g = (user && VALID_GRADES.includes(user.grade)) ? user.grade : grade;
      const stream = user?.stream || "none";

      if (!userSnap.exists) {
        tx.set(userRef, {
          name, email, school, board, grade: g, stream,
          points: 0, quizzesCompleted: 0, correctAnswers: 0,
          createdAt: now,
          currentStreak: 0, longestStreak: 0,
          lastActiveDate: "", weeklyActivity: [],
        });
      }

      const curPoints = user?.points || 0;
      const curQuizzes = user?.quizzesCompleted || 0;
      const curCorrect = user?.correctAnswers || 0;

      tx.update(userRef, {
        points: curPoints + earnedPoints,
        quizzesCompleted: curQuizzes + 1,
        correctAnswers: curCorrect + score,
      });

      // Immutable quiz history record (server timestamp = authoritative).
      const histData = {
        uid, subject, score, total, grade: g,
        points: earnedPoints,
        createdAt: now,
      };
      if (chapter) histData.chapter = chapter;
      tx.set(histRef, histData, { merge: false });

      // Leaderboard mirror (server writes it; client can't).
      const pubSnap = await tx.get(pubRef);
      const pub = pubSnap.exists ? pubSnap.data() : null;
      if (!pubSnap.exists) {
        tx.set(pubRef, {
          name, school, board, grade: g,
          points: 0, quizzesCompleted: 0, correctAnswers: 0,
        });
      }
      tx.update(pubRef, {
        points: (pub?.points || 0) + earnedPoints,
        quizzesCompleted: (pub?.quizzesCompleted || 0) + 1,
        correctAnswers: (pub?.correctAnswers || 0) + score,
      });
    });

    return res.status(200).json({ ok: true, points: earnedPoints, alreadySaved: existingHist?.exists === true });
  } catch (err) {
    console.error("[WARAQ] /api/save-quiz ERROR:", err?.code || err?.name || err?.message, err);
    return res.status(500).json({
      ok: false,
      error: "Failed to save quiz result",
      code: err?.code || err?.name || null,
    });
  }
}