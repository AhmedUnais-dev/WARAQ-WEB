// WARAQ authoritative quiz-saver (Vercel serverless).
// Closes the client-side point-farming vector: the browser NEVER writes stat
// fields (points/quizzesCompleted/correctAnswers) directly. It sends the raw
// quiz result here with a Firebase ID token; we validate, then atomically write
// /users stats + an immutable /quizHistory record + the /public leaderboard
// mirror using the admin SDK (bypasses Firestore rules; trusted server writes).
//
// Body: { subject, score, total, grade, points }

import { readAuth, readBody, sendError, rateLimitUser } from "./_utils.js";
import { initializeApp, getApps, cert } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";

export const config = { runtime: "nodejs", region: "auto" };

const VALID_GRADES = ["9", "10", "11", "12"];
const MAX_SCORE = 100;
const MAX_TOTAL = 100;
const MAX_POINTS = 2000;

export function getAdmin() {
  const existing = getApps();
  if (existing.length) {
    // Check if the existing app has proper credentials (not just projectId)
    const opts = existing[0].options;
    if (opts?.credential) return existing[0];
  }
  // Admin Firestore writes REQUIRE a service account. Without one we return
  // null so the handler fails safely instead of crashing on a doomed write.
  if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
    console.error("[WARAQ] FIREBASE_SERVICE_ACCOUNT env var is missing!");
    return null;
  }
  try {
    const raw = process.env.FIREBASE_SERVICE_ACCOUNT;
    const sa = JSON.parse(raw);
    if (!sa.project_id || !sa.client_email || !sa.private_key) {
      console.error("[WARAQ] Service account JSON missing required fields (project_id, client_email, private_key)");
      return null;
    }
    console.log("[WARAQ] Initializing Admin SDK with service account for project:", sa.project_id);
    return initializeApp({ credential: cert(sa) });
  } catch (err) {
    console.error("[WARAQ] Failed to init Admin SDK:", err?.message, "— Check FIREBASE_SERVICE_ACCOUNT env var in Vercel");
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

  const rl = rateLimitUser(`save:${auth.uid}`, { max: 20, windowMs: 60000 });
  if (!rl.ok) return sendError(res, 429, "Rate limit exceeded. Slow down a bit.");

  let body;
  try {
    body = await readBody(req);
  } catch {
    return sendError(res, 413, "Payload too large");
  }

  const subject = String(body.subject || "").slice(0, 100).trim();
  const score = Number(body.score);
  const total = Number(body.total);
  const grade = String(body.grade || "9");
  const earnedPoints = Number(body.points) > 0 ? Number(body.points) : score * 10;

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
    const docId = `${uid}_${Date.now()}`;
    const now = new Date();

    const userRef = db.doc(`users/${uid}`);
    const pubRef = db.doc(`public/${uid}`);
    const histRef = db.doc(`quizHistory/${docId}`);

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
      tx.set(histRef, {
        uid, subject, score, total, grade: g,
        points: earnedPoints,
        createdAt: now,
      }, { merge: false });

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

    return res.status(200).json({ ok: true, points: earnedPoints });
  } catch (err) {
    console.error("[WARAQ] /api/save-quiz ERROR:", err?.code || err?.message, err);
    return sendError(res, 500, "Failed to save quiz result");
  }
}