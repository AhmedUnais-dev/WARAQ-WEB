// src/firebase.js — Firebase config, auth, Firestore, and App Check
import { initializeApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithRedirect,
  getRedirectResult,
  signOut,
  onAuthStateChanged,
} from "firebase/auth";
import {
  getFirestore,
  doc,
  setDoc,
  getDoc,
  updateDoc,
  increment,
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  serverTimestamp,
} from "firebase/firestore";
// App Check guarded: if VITE_RECAPTCHA_SITE_KEY is missing or init throws,
// App Check is disabled (warns below) and Firestore rules remain the backstop.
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

// ── App Check ─────────────────────────────────────────────────────────────────
// ReCAPTCHA Enterprise attestation so scripts/emulators can't call Firestore.
// Missing key or a bad key throws on init → disabled (try/catch). If a WRONG
// key is configured, Firestore calls start failing with clear 400 errors — see
// the Firebase App Check console and add the deployed domain to the reCAPTCHA
// authorized-domains list.
export const appCheck = (() => {
  try {
    const siteKey = import.meta.env.VITE_RECAPTCHA_SITE_KEY;
    if (!siteKey) {
      console.warn("[WARAQ] VITE_RECAPTCHA_SITE_KEY missing — App Check disabled (Firestore rules still enforced)");
      return null;
    }
    return initializeAppCheck(app, {
      provider: new ReCaptchaEnterpriseProvider(siteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch (e) {
    console.warn("[WARAQ] App Check init failed — disabled:", e?.message);
    return null;
  }
})();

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
    avatar: "",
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
    avatar: "",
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
 * Detect mobile browser — popups are unreliable on mobile (blocked by Safari,
 * Chrome, in-app browsers). Use redirect instead.
 */
function isMobile() {
  return /Android|iPhone|iPad|iPod|webOS|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
}

/**
 * Sign in with Google. On mobile → redirect (popup blocked by browsers).
 * On desktop → popup (better UX, no page reload).
 */
export async function signInWithGoogle() {
  if (!rateLimit("googleSignIn", 3000)) throw new Error("Too many attempts. Please wait.");
  if (isMobile()) {
    // Redirect flow: page reloads after Google sign-in
    await signInWithRedirect(auth, googleProvider);
    // Code below won't execute — page redirects
    return null;
  }
  // Desktop: popup flow
  const cred = await signInWithPopup(auth, googleProvider);
  await ensureProfileForGoogleUser(cred.user);
  return cred.user;
}

/**
 * Finish a redirect sign-in (called once on app mount). Creates the profile on
 * first login. Returns the signed-in user, or null if there was no redirect.
 */
export async function handleAuthRedirect() {
  try {
    const result = await getRedirectResult(auth);
    if (result?.user) {
      await ensureProfileForGoogleUser(result.user);
      return result.user;
    }
  } catch (err) {
    console.error("[WARAQ] Redirect sign-in error:", err);
  }
  return null;
}

/**
 * Sign out the current user.
 */
export async function logOut() {
  await signOut(auth);
}

/**
 * Shared MCQ pool — READ ONLY from clients.
 * Queries /mcqPool by subject::grade::difficulty composite key and returns
 * docs we can drop into getFromPool as extra candidates.
 */
export async function getSharedPool(subject, grade, difficulty) {
  const key = [subject, String(grade), String(difficulty).toLowerCase()].join("::");
  const q = query(collection(db, "mcqPool"), where("key", "==", key), limit(100));
  const snap = await getDocs(q);
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

/**
 * One-time backfill of this user's existing localStorage MCQ cache into the
 * shared pool (server-side endpoint does the writes). Call once per user.
 */
export async function backfillSharedPool(items) {
  const token = await getAuthIdToken();
  if (!token) return 0;
  try {
    const res = await fetch("/api/backfill-pool", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ items: items.slice(0, 300) }),
      signal: AbortSignal.timeout(30000),
    });
    if (!res.ok) return 0;
    const data = await res.json();
    return data?.ok ? (data.saved || 0) : 0;
  } catch {
    return 0;
  }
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
const PUBLIC_FIELDS = ["name", "school", "board", "grade", "avatar", "points", "quizzesCompleted", "correctAnswers"];

function pickPublic(data) {
  const out = {};
  PUBLIC_FIELDS.forEach((f) => {
    if (data[f] !== undefined) out[f] = data[f];
  });
  return out;
}

function buildPublicDoc({ name, school, board, grade, avatar } = {}) {
  return {
    name: String(name || "Student").slice(0, 100),
    school: String(school || "").slice(0, 200),
    board: board === "BIEK" ? "BIEK" : "BSEK",
    grade: ["9", "10", "11", "12"].includes(grade) ? grade : "9",
    avatar: avatar || "",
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

  if (snap.exists()) {
    // Existing doc — use updateDoc (only sends changed fields)
    const updates = {};
    if (data.name !== undefined) updates.name = data.name;
    if (data.school !== undefined) updates.school = data.school;
    if (data.board !== undefined) updates.board = data.board;
    if (data.grade !== undefined) updates.grade = data.grade;
    if (data.stream !== undefined) updates.stream = data.stream;
    if (data.avatar !== undefined) updates.avatar = data.avatar;
    if (data.schoolEdited !== undefined) updates.schoolEdited = data.schoolEdited;
    if (Object.keys(updates).length > 0) await updateDoc(userRef, updates);
  } else {
    // Missing doc — create with all fields
    const email = data.email ?? auth.currentUser?.email ?? "";
    await setDoc(userRef, {
      name: data.name || "Student",
      email,
      school: data.school || "",
      board: data.board || "BSEK",
      grade: data.grade || "9",
      stream: data.stream || "none",
      points: 0, quizzesCompleted: 0, correctAnswers: 0,
      createdAt: serverTimestamp(),
      currentStreak: 0, longestStreak: 0,
      lastActiveDate: "", weeklyActivity: [],
    });
  }

  // Mirror public fields to leaderboard doc
  const pub = pickPublic(data);
  if (Object.keys(pub).length > 0) {
    await mutatePublicDoc(uid, (ref) => updateDoc(ref, pub)).catch(() => {});
  }
}

/**
 * Save an MCQ quiz result directly to Firestore.
 * Writes: /users/{uid} (stats), /users/{uid}/quizHistory (immutable record),
 * /public/{uid} (leaderboard mirror).
 */
const VALID_SUBJECTS = ["Physics","Chemistry","Biology","Mathematics","English","Urdu","Islamiyat","Pakistan Studies","Computer Science","Economics","Statistics","Accounting","Commerce","Banking","Business Mathematics","Commercial Geography","Business Statistics"];
const VALID_GRADES = ["9","10","11","12"];

/**
 * Server-authoritative quiz save. Returns "ok" when /api/save-quiz committed
 * the result, "fallback" when the server couldn't (no service account, network
 * error, etc.), or throws for request-level rejections (401/400/413) that must
 * never be re-attempted from the browser.
 */
async function saveQuizViaServer(payload) {
  const token = await getAuthIdToken();
  if (!token) return "fallback";

  let res;
  try {
    res = await fetch("/api/save-quiz", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify(payload),
    });
  } catch {
    return "fallback";
  }

  if (res.ok) return "ok";
  if (res.status === 401 || res.status === 400 || res.status === 403 || res.status === 413) {
    throw new Error("Quiz save rejected (HTTP " + res.status + ")");
  }
  // 503 (service account not configured), 429, or any other 5xx → fallback.
  return "fallback";
}

export async function saveQuizResult(uid, subject, score, total, grade, points = 0, chapter = "", quizId = "") {
  const earnedPoints = points > 0 ? points : score * 10;

  // M6: Validate input fields before any Firestore writes
  if (!uid || typeof uid !== "string") throw new Error("Invalid uid");
  if (!VALID_SUBJECTS.includes(subject)) throw new Error("Invalid subject: " + subject);
  if (!VALID_GRADES.includes(String(grade))) throw new Error("Invalid grade: " + grade);
  if (typeof score !== "number" || score < 0 || score > 100) throw new Error("Invalid score");
  if (typeof total !== "number" || total <= 0 || total > 100) throw new Error("Invalid total");
  if (score > total) throw new Error("Score exceeds total");
  if (typeof earnedPoints !== "number" || earnedPoints < 0 || earnedPoints > 2000) throw new Error("Invalid points");
  if (chapter && typeof chapter !== "string") throw new Error("Invalid chapter");
  const safeSubject = String(subject).slice(0, 50);
  const safeChapter = chapter ? String(chapter).slice(0, 100) : "";
  const safeGrade = String(grade);

  if (!rateLimit("saveQuiz", 2000)) throw new Error("Too many saves. Please wait.");

  // Server-authoritative save: the admin SDK (api/save-quiz.js) writes stats +
  // history atomically, so the browser never touches stat fields when it's
  // configured. Falls back to the client-side write below only when the server
  // can't (e.g. FIREBASE_SERVICE_ACCOUNT not set in Vercel).
  const state = await saveQuizViaServer({
    uid,
    subject: safeSubject,
    score,
    total,
    grade: safeGrade,
    points: earnedPoints,
    chapter: safeChapter,
    quizId: quizId || "",
  });
  if (state === "ok") return;

  // Write the immutable quiz history record FIRST (subcollection under the user doc),
  // then increment stats. quizId is unique per quiz attempt; if the doc already exists
  // it was saved by an earlier (timed-out) attempt, so skip the increments to stay
  // idempotent. Note: rules allow create but deny update, so an existing doc can also
  // surface as a rejected write — verify by reading it back.

  // 1. Save immutable quiz history record (subcollection under user doc)
  const docId = quizId || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const histRef = doc(db, "users", uid, "quizHistory", docId);
  const histData = {
    subject: safeSubject, score, total, grade: safeGrade, points: earnedPoints,
    createdAt: serverTimestamp(),
  };
  if (safeChapter) histData.chapter = safeChapter;
  let alreadySaved = false;
  try {
    const histSnap = await getDoc(histRef);
    if (histSnap.exists()) {
      alreadySaved = true; // earlier attempt already committed
    } else {
      await setDoc(histRef, histData);
    }
  } catch (e) {
    const histSnap = await getDoc(histRef).catch(() => null);
    if (histSnap?.exists()) alreadySaved = true;
    else throw e; // real failure — propagate
  }

  if (alreadySaved) return; // skip all stat increments

  // 2. Update user stats (only if quizHistory was newly created)
  const userRef = doc(db, "users", uid);
  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) {
    await updateDoc(userRef, {
      points: increment(earnedPoints),
      quizzesCompleted: increment(1),
      correctAnswers: increment(score),
    });
  } else {
    // Create user doc with zeros first (to satisfy create rule), then update stats
    await setDoc(userRef, {
      name: auth.currentUser?.displayName || "Student",
      email: auth.currentUser?.email || "",
      school: "", board: "BSEK", grade: "9", stream: "none",
      points: 0, quizzesCompleted: 0, correctAnswers: 0,
      createdAt: serverTimestamp(),
      currentStreak: 0, longestStreak: 0, lastActiveDate: "", weeklyActivity: [],
    });
    await updateDoc(userRef, {
      points: increment(earnedPoints),
      quizzesCompleted: increment(1),
      correctAnswers: increment(score),
    });
  }

  // 3. Update public leaderboard mirror (best-effort)
  try {
    const pubRef = doc(db, "public", uid);
    const pubSnap = await getDoc(pubRef);
    if (pubSnap.exists()) {
      await updateDoc(pubRef, {
        points: increment(earnedPoints),
        quizzesCompleted: increment(1),
        correctAnswers: increment(score),
      });
    } else {
      const user = userSnap.exists() ? userSnap.data() : {};
      await setDoc(pubRef, {
        name: user.name || auth.currentUser?.displayName || "Student",
        school: user.school || "", board: user.board || "BSEK", grade: user.grade || "9",
        points: 0, quizzesCompleted: 0, correctAnswers: 0,
      });
      await updateDoc(pubRef, {
        points: increment(earnedPoints),
        quizzesCompleted: increment(1),
        correctAnswers: increment(score),
      });
    }
  } catch (e) {
    console.warn("[WARAQ] Public doc update failed (non-critical):", e?.message);
  }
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
 * No orderBy — sorts client-side to avoid composite index requirement.
 */
export async function getQuizHistory(uid, max = 20) {
  const q = query(
    collection(db, "users", uid, "quizHistory"),
    limit(200)
  );
  const snap = await getDocs(q);
  return snap.docs
    .map((d) => ({ id: d.id, ...d.data() }))
    .sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() || 0;
      const tb = b.createdAt?.toMillis?.() || 0;
      return tb - ta;
    })
    .slice(0, max);
}

/**
 * Aggregate quiz stats directly from quizHistory (source of truth).
 * Accuracy = correct answers / total questions asked — never exceeds 100%.
 * No orderBy — sorts client-side to avoid composite index requirement.
 */
export async function getQuizStats(uid) {
  const snap = await getDocs(
    query(
      collection(db, "users", uid, "quizHistory"),
      limit(200)
    )
  );
  const rows = snap.docs.map((d) => d.data())
    .sort((a, b) => {
      const ta = a.createdAt?.toMillis?.() || 0;
      const tb = b.createdAt?.toMillis?.() || 0;
      return tb - ta;
    });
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
      collection(db, "users", uid, "quizHistory"),
      limit(200)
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
    newStreak = Math.min((data.currentStreak || 0) + 1, 365);
  } else {
    // Gap or first time
    newStreak = 1;
  }

  const longest = Math.min(Math.max(newStreak, data.longestStreak || 0), 365);

  // Build weekly activity (last 7 days).
  // Deduplicate, keep only last 7 unique dates (firestore rules: size() <= 7).
  const weeklySet = new Set(data.weeklyActivity || []);
  weeklySet.add(today);
  // Remove dates older than 6 days ago
  const sixDaysAgo = new Date();
  sixDaysAgo.setDate(sixDaysAgo.getDate() - 6);
  const cutoff = dayStr(sixDaysAgo);
  const filteredWeekly = [...weeklySet].filter((d) => d >= cutoff).slice(-7);

  try {
    await updateDoc(userRef, {
      currentStreak: newStreak,
      longestStreak: longest,
      lastActiveDate: today,
      weeklyActivity: filteredWeekly,
    });
  } catch (err) {
    console.error("[WARAQ] updateStreak FAILED:", err?.code || err?.message || err);
  }

  return {
    currentStreak: newStreak,
    longestStreak: longest,
    lastActiveDate: today,
    weeklyActivity: filteredWeekly,
  };
}
