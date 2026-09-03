// src/firebase.js — Firebase config, auth, Firestore, and App Check
import { initializeApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  updateDoc,
  increment,
  serverTimestamp,
} from "firebase/firestore";
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from "firebase/app-check";

// Firebase config from .env
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID,
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
const googleProvider = new GoogleAuthProvider();

// ── App Check (anti-abuse, prevents Denial of Wallet) ────────────────────────
const recaptchaKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
if (recaptchaKey) {
  try {
    initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(recaptchaKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (err) {
    console.warn("[WARAQ] App Check initialization failed — continuing without App Check.", err);
  }
} else {
  console.warn(
    "[WARAQ] VITE_RECAPTCHA_SITE_KEY is not set. " +
    "App Check is disabled — your API endpoints are unprotected from abuse. " +
    "Add VITE_RECAPTCHA_SITE_KEY to your .env file and enable App Check in the Firebase Console."
  );
}

// ── Rate limiting (client-side throttle to prevent rapid-fire abuse) ──────────
const _lastCall = {};
function rateLimit(key, minMs = 1000) {
  const now = Date.now();
  if (_lastCall[key] && now - _lastCall[key] < minMs) return false;
  _lastCall[key] = now;
  return true;
}

// ── Auth helpers ──────────────────────────────────────────────────────────────

/**
 * Sign up a new user with email + password, then save their profile to Firestore.
 * Returns the Firebase user object.
 */
export async function signUp(email, password, profile) {
  if (!rateLimit("signUp", 3000)) throw new Error("Too many sign-up attempts. Please wait a moment.");
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  // Save user profile to Firestore under "users/{uid}"
  await setDoc(doc(db, "users", cred.user.uid), {
    name: profile.name,
    email: profile.email,
    school: profile.school,
    board: profile.board,
    grade: profile.grade,
    stream: profile.stream,
    points: 0,
    quizzesCompleted: 0,
    correctAnswers: 0,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: "",
    weeklyActivity: [],
    createdAt: serverTimestamp(),
  });
  // Mirror the public-facing fields onto the leaderboard doc.
  await setDoc(doc(db, "public", cred.user.uid), buildPublicDoc(profile));
  return cred.user;
}

/**
 * Sign in an existing user with email + password.
 */
export async function signIn(email, password) {
  if (!rateLimit("signIn", 2000)) throw new Error("Too many sign-in attempts. Please wait.");
  const cred = await signInWithEmailAndPassword(auth, email, password);
  return cred.user;
}

/**
 * Create the Firestore profile (users + public mirror) for a Google user on
 * first login. Idempotent — safe to call repeatedly.
 */
async function ensureProfileForGoogleUser(user) {
  const uid = user.uid;
  const existing = await getDoc(doc(db, "users", uid));
  if (existing.exists()) return;
  const profile = {
    name: user.displayName || "Student",
    email: user.email,
    school: "",
    board: "BSEK",
    grade: "9",
    stream: "none",
    points: 0,
    quizzesCompleted: 0,
    correctAnswers: 0,
    currentStreak: 0,
    longestStreak: 0,
    lastActiveDate: "",
    weeklyActivity: [],
    createdAt: serverTimestamp(),
  };
  await setDoc(doc(db, "users", uid), profile);
  await setDoc(doc(db, "public", uid), buildPublicDoc({ name: profile.name, school: "", board: "BSEK", grade: "9" }));
}

/**
 * Sign in with Google via redirect. Preferred over popup on deployed domains:
 * the popup variant can close instantly when the origin/App Check rejects it.
 * The page redirects to Google and back; handleAuthRedirect() must be called
 * on load to finish sign-in and create the first-login profile.
 */
export async function signInWithGoogle() {
  if (!rateLimit("googleSignIn", 3000)) throw new Error("Too many attempts. Please wait.");
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureProfileForGoogleUser(cred.user);
  return cred.user;
}

/**
 * Finish a redirect sign-in (called once on app mount). Creates the profile on
 * first login. Returns the signed-in user, or null if there was no redirect.
 */
export async function handleAuthRedirect() {
  // No longer needed — we use popup instead of redirect.
  // Kept as a no-op for backward compatibility.
  return null;
}

/**
 * Sign out the current user.
 */
export async function logOut() {
  await signOut(auth);
}

/**
 * Get the current user's Firebase ID token (for authenticating to our
 * serverless AI proxy). Returns null if not signed in.
 */
export async function getAuthIdToken() {
  try {
    return await auth.currentUser?.getIdToken(true) || null;
  } catch {
    return null;
  }
}

/**
 * Listen for auth state changes. Returns the unsubscribe function.
 */
export function listenAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

/**
 * Send an email verification link to the current user.
 */
export async function sendVerificationEmail() {
  const u = auth.currentUser;
  if (!u) throw new Error("Not signed in.");
  await u.sendEmailVerification();
}

/**
 * Whether the current user has verified their email.
 */
export function isEmailVerified() {
  return !!auth.currentUser?.emailVerified;
}

// ── Firestore helpers ─────────────────────────────────────────────────────────

/**
 * Get the current user's profile from Firestore.
 */
export async function getUserProfile(uid) {
  const snap = await getDoc(doc(db, "users", uid));
  if (snap.exists()) {
    return { uid, ...snap.data() };
  }
  return null;
}

// ── Public leaderboard profile ────────────────────────────────────────────────
// Leaderboard data lives in a separate `public/{uid}` collection that mirrors
// the public-facing fields of /users. Emails and createdAt stay inside the
// owner's own /users doc — they are never shipped for leaderboard reads.
const PUBLIC_FIELDS = ["name", "school", "board", "grade", "points", "quizzesCompleted", "correctAnswers"];

function pickPublic(data) {
  const out = {};
  PUBLIC_FIELDS.forEach((f) => {
    if (data[f] !== undefined) out[f] = data[f];
  });
  return out;
}

function buildPublicDoc({ name, school, board, grade } = {}) {
  return {
    name: String(name || "Student").slice(0, 100),
    school: String(school || "").slice(0, 200),
    board: board === "BIEK" ? "BIEK" : "BSEK",
    grade: ["9", "10", "11", "12"].includes(grade) ? grade : "9",
    points: 0,
    quizzesCompleted: 0,
    correctAnswers: 0,
  };
}

/**
 * Apply a mutation to the user's public doc, creating the doc first for
 * legacy accounts whose /users doc predates the public collection.
 */
async function mutatePublicDoc(uid, apply, fallback = {}) {
  const ref = doc(db, "public", uid);
  try {
    await apply(ref);
    return;
  } catch { /* doc may be missing — handle below */ }

  // The update failed. Only create the doc if it genuinely does NOT exist —
  // never overwrite a populated public doc (which would wipe leaderboard points
  // back to zero). If it exists, re-apply the mutation once.
  const snap = await getDoc(ref);
  if (snap.exists()) {
    await apply(ref);
    return;
  }

  // Missing (legacy user). Seed from the real /users profile so the leaderboard
  // entry carries the correct name/board/grade, then apply the delta.
  if (!Object.keys(fallback).length) {
    try {
      const prof = await getUserProfile(uid);
      if (prof) {
        fallback = { name: prof.name, school: prof.school, board: prof.board, grade: prof.grade };
      }
    } catch { /* keep defaults */ }
  }
  await setDoc(ref, buildPublicDoc(fallback));
  await apply(ref);
}

/**
 * Ensure a public leaderboard doc exists (no-op if it does). Runs on every
 * signed-in profile load so legacy users reappear on the leaderboard.
 */
export async function ensurePublicProfile(uid, profile = {}) {
  const snap = await getDoc(doc(db, "public", uid));
  if (!snap.exists()) {
    await setDoc(doc(db, "public", uid), buildPublicDoc(profile));
  }
}

/**
 * Update user profile fields.
 */
export async function updateUserProfile(uid, data) {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);
  const existing = snap.exists() ? snap.data() : {};
  // Use auth email as authoritative source
  const email = data.email ?? existing.email ?? auth.currentUser?.email ?? "";
  await setDoc(userRef, {
    name: data.name ?? existing.name ?? "Student",
    email,
    school: data.school ?? existing.school ?? "",
    board: data.board ?? existing.board ?? "BSEK",
    grade: data.grade ?? existing.grade ?? "9",
    stream: data.stream ?? existing.stream ?? "none",
    points: existing.points ?? 0,
    quizzesCompleted: existing.quizzesCompleted ?? 0,
    correctAnswers: existing.correctAnswers ?? 0,
    createdAt: existing.createdAt ?? null,
    currentStreak: existing.currentStreak ?? 0,
    longestStreak: existing.longestStreak ?? 0,
    lastActiveDate: existing.lastActiveDate ?? "",
    weeklyActivity: existing.weeklyActivity ?? [],
  }, { merge: true });
  const pub = pickPublic(data);
  if (Object.keys(pub).length > 0) {
    await mutatePublicDoc(uid, (ref) => updateDoc(ref, pub)).catch(() => {});
  }
}

/**
 * Save an MCQ quiz result — updates user stats + saves to history.
 */
export async function saveQuizResult(uid, subject, score, total, grade, points = 0) {
  if (!rateLimit(`quiz_${uid}`, 2000)) throw new Error("Please wait before submitting another quiz.");
  const earnedPoints = points > 0 ? points : score * 10;

  // ── Step 1: Update /users/{uid} ──────────────────────────────────────
  const userRef = doc(db, "users", uid);
  const userSnap = await getDoc(userRef);
  const d = userSnap.exists() ? userSnap.data() : {};

  // Use auth email as authoritative source (in case user doc was created without it)
  const authEmail = auth.currentUser?.email || d.email || "";

  if (userSnap.exists()) {
    // Existing doc — setDoc merge (triggers update rules)
    await setDoc(userRef, {
      name: d.name || "Student",
      email: authEmail,
      school: d.school || "",
      board: d.board || "BSEK",
      grade: d.grade || "9",
      stream: d.stream || "none",
      points: (d.points || 0) + earnedPoints,
      quizzesCompleted: (d.quizzesCompleted || 0) + 1,
      correctAnswers: (d.correctAnswers || 0) + score,
      createdAt: d.createdAt || null,
      currentStreak: d.currentStreak ?? 0,
      longestStreak: d.longestStreak ?? 0,
      lastActiveDate: d.lastActiveDate || "",
      weeklyActivity: d.weeklyActivity || [],
    }, { merge: true });
  } else {
    // Missing doc — create with points=0 (create rules), then update with real values
    const email = authEmail;
    const name = d.name || "Student";
    const school = d.school || "";
    const board = d.board || "BSEK";
    const gradeVal = d.grade || "9";
    const stream = d.stream || "none";
    // Create first (create rules: points=0, quizzesCompleted=0, etc.)
    await setDoc(userRef, {
      name, email, school, board, grade: gradeVal, stream,
      points: 0, quizzesCompleted: 0, correctAnswers: 0,
      createdAt: serverTimestamp(), currentStreak: 0, longestStreak: 0,
      lastActiveDate: "", weeklyActivity: [],
    });
    // Read back to get server-set createdAt
    const fresh = (await getDoc(userRef)).data() || {};
    // Update with real quiz stats
    await setDoc(userRef, {
      name, email, school, board, grade: gradeVal, stream,
      points: earnedPoints, quizzesCompleted: 1, correctAnswers: score,
      createdAt: fresh.createdAt || null, currentStreak: 0, longestStreak: 0,
      lastActiveDate: "", weeklyActivity: [],
    }, { merge: true });
  }

  // ── Step 2: Save quiz record ──────────────────────────────────────────
  await setDoc(doc(db, "quizHistory", `${uid}_${Date.now()}`), {
    uid, subject, score, total, grade,
    points: earnedPoints,
    createdAt: serverTimestamp(),
  });

  // ── Step 3: Mirror to /public/{uid} (best-effort) ─────────────────────
  try {
    const pubRef = doc(db, "public", uid);
    const pubSnap = await getDoc(pubRef);
    if (!pubSnap.exists()) {
      await setDoc(pubRef, {
        name: d.name || "Student",
        school: d.school || "",
        board: d.board || "BSEK",
        grade: d.grade || "9",
        points: 0, quizzesCompleted: 0, correctAnswers: 0,
      });
    }
    const p = (await getDoc(pubRef)).data() || {};
    await setDoc(pubRef, {
      name: p.name || "Student",
      school: p.school || "",
      board: p.board || "BSEK",
      grade: p.grade || "9",
      points: (p.points || 0) + earnedPoints,
      quizzesCompleted: (p.quizzesCompleted || 0) + 1,
      correctAnswers: (p.correctAnswers || 0) + score,
    }, { merge: true });
  } catch (err) { console.warn("[WARAQ] Public leaderboard mirror failed:", err); }
}

/**
 * Get leaderboard — top users sorted by points.
 * Reads the `public` collection so /users docs (email, createdAt) are never
 * shipped to the client. Uses a single orderBy query (only needs the automatic
 * name index), filtering board/grade on the client. A plain
 * `orderBy("points", "desc")` query requires NO composite indexes to deploy.
 */
export async function getLeaderboard(filters = {}) {
  const q = query(collection(db, "public"), orderBy("points", "desc"), limit(100));
  const snap = await getDocs(q);
  const all = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));

  const board = filters.board && filters.board !== "all" ? filters.board : null;
  const grade = filters.grade && filters.grade !== "all" ? filters.grade : null;
  const filtered = all.filter(
    (u) => (!board || u.board === board) && (!grade || u.grade === grade)
  );
  return filtered.slice(0, 50);
}

/**
 * Get a user's recent quiz history.
 */
export async function getQuizHistory(uid, max = 20) {
  const q = query(
    collection(db, "quizHistory"),
    where("uid", "==", uid),
    orderBy("createdAt", "desc"),
    limit(max)
  );
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * Aggregate quiz stats directly from quizHistory (source of truth).
 * Accuracy = correct answers / total questions asked — never exceeds 100%.
 * Also returns the latest quiz + recent entries for the dashboard.
 */
export async function getQuizStats(uid) {
  const snap = await getDocs(
    query(
      collection(db, "quizHistory"),
      where("uid", "==", uid),
      orderBy("createdAt", "desc"),
      limit(200) // must stay within the rules list cap (firestore.rules: list limit <= 200)
    )
  );
  const rows = snap.docs.map((d) => d.data());
  let totalQs = 0;
  let correctQs = 0;
  rows.forEach((r) => {
    totalQs += r.total || 0;
    correctQs += r.score || 0;
  });
  return {
    totalQuizzes: rows.length,
    totalQs,
    correctQs,
    accuracyPercent: totalQs > 0 ? Math.round((correctQs / totalQs) * 100) : 0,
    lastQuiz: rows[0] || null,
    recent: rows.slice(0, 5),
  };
}

/**
 * Get all unique quiz dates for a user (for streak computation).
 * Returns an array of "YYYY-MM-DD" strings, deduplicated, sorted ascending.
 * Also returns total quizzes this month.
 */
export async function getAllQuizDates(uid) {
  const snap = await getDocs(
    query(
      collection(db, "quizHistory"),
      where("uid", "==", uid),
      limit(200) // must stay within the rules list cap (firestore.rules: list limit <= 200)
    )
  );
  const dates = new Set();
  let quizzesThisMonth = 0;
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  snap.docs.forEach((d) => {
    const data = d.data();
    if (data.createdAt) {
      const ts = data.createdAt.toDate ? data.createdAt.toDate() : new Date(data.createdAt);
      const dateStr = dayStr(ts);
      dates.add(dateStr);
      // Count quizzes this month (local month)
      if (dateStr.startsWith(thisMonth)) quizzesThisMonth++;
    }
  });

  return {
    dates: [...dates].sort(),
    quizzesThisMonth,
    totalQuizzes: snap.docs.length,
  };
}

// ── Daily Streak helpers ──────────────────────────────────────────────────────

/**
 * Format a Date as "YYYY-MM-DD" in the device's LOCAL timezone.
 * (toISOString() would use UTC, shifting the day for users east of UTC,
 *  e.g. 00:00–05:00 PKT would count as the previous calendar day.)
 */
export function dayStr(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Get today's date as YYYY-MM-DD string (local timezone).
 */
function todayStr() {
  return dayStr();
}

/**
 * Get yesterday's date as YYYY-MM-DD string (local timezone).
 */
function yesterdayStr() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return dayStr(d);
}

/**
 * Update the user's daily streak. Called after every quiz completion.
 * Rules:
 *   - If today already counted → no change
 *   - If yesterday was active → streak + 1
n *   - If gap > 1 day → streak resets to 1
 * Also updates weekly activity (last 7 days).
 */
export async function updateStreak(uid) {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) return null;

  const data = snap.data();
  const today = todayStr();
  const yesterday = yesterdayStr();
  const lastActive = data.lastActiveDate || "";

  // Already counted today — do nothing
  if (lastActive === today) {
    return {
      currentStreak: data.currentStreak || 0,
      longestStreak: data.longestStreak || 0,
      lastActiveDate: today,
      weeklyActivity: data.weeklyActivity || [],
    };
  }

  let newStreak;
  if (lastActive === yesterday) {
    // Consecutive day
    newStreak = (data.currentStreak || 0) + 1;
  } else {
    // Gap or first time
    newStreak = 1;
  }

  const longest = Math.max(newStreak, data.longestStreak || 0);

  // Build weekly activity (last 7 days).
  // Deduplicate, keep only last 7 unique dates (firestore rules: size() <= 7).
  const weeklySet = new Set(data.weeklyActivity || []);
  weeklySet.add(today);
  // Remove dates older than 6 days ago
  const sixDaysAgo = new Date();
  sixDaysAgo.setDate(sixDaysAgo.getDate() - 6);
  const cutoff = dayStr(sixDaysAgo);
  const filteredWeekly = [...weeklySet].filter((d) => d >= cutoff).slice(-7);

  await setDoc(userRef, {
    name: data.name || "Student",
    email: data.email || "",
    school: data.school || "",
    board: data.board || "BSEK",
    grade: data.grade || "9",
    stream: data.stream || "none",
    points: data.points || 0,
    quizzesCompleted: data.quizzesCompleted || 0,
    correctAnswers: data.correctAnswers || 0,
    createdAt: data.createdAt || null,
    currentStreak: newStreak,
    longestStreak: longest,
    lastActiveDate: today,
    weeklyActivity: filteredWeekly,
  }, { merge: true });

  return {
    currentStreak: newStreak,
    longestStreak: longest,
    lastActiveDate: today,
    weeklyActivity: filteredWeekly,
  };
}
