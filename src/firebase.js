// src/firebase.js — Firebase config, auth, and Firestore
import { initializeApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendEmailVerification,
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
  collection,
  query,
  where,
  orderBy,
  limit,
  getDocs,
  runTransaction,
  increment,
  serverTimestamp,
  writeBatch,
} from "firebase/firestore";
import { timeoutSignal } from "./timeoutSignal";
import { describeRelayFailure } from "./verificationRelay";
// App Check intentionally NOT used — reCAPTCHA Enterprise was removed. Firestore
// is protected by the rules (bounded stat/history writes, own-doc reads,
// bounded lists) and per-endpoint token auth + rate limiting on the APIs.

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
googleProvider.setCustomParameters({ prompt: "select_account" });

// App Check removed — see note above.

// ── Rate limiting (client-side throttle to prevent rapid-fire abuse) ──────────
const _lastCall = {};
function rateLimit(key, minMs = 1000) {
  const now = Date.now();
  if (_lastCall[key] && now - _lastCall[key] < minMs) return false;
  _lastCall[key] = now;
  return true;
}

// ── Session read-cache ──────────────────────────────────────────────────────
// Dedupes identical reads across screens within one session, and shares ONE
// in-flight request when several effects fire at the same moment (Home stats
// and the streak effect both read quizHistory on mount). Writes invalidate
// their own keys so fresh data shows immediately after a save.
const CACHE_TTL_MS = 30000;
const _cache = new Map(); // key -> { ts, value }
const _pending = new Map(); // key -> promise
const _epoch = new Map(); // key -> invalidation counter (see invalidateCache)

function cached(key, fetcher) {
  const hit = _cache.get(key);
  if (hit && Date.now() - hit.ts < CACHE_TTL_MS) return Promise.resolve(hit.value);
  const inflight = _pending.get(key);
  if (inflight) return inflight;
  // Snapshot the invalidation epoch: if this fetch spans a WRITE (invalidate
  // below), its pre-write result must not repopulate the cache afterwards.
  const epochAtStart = _epoch.get(key) || 0;
  const p = Promise.resolve()
    .then(fetcher)
    .then(
      (value) => {
        if ((_epoch.get(key) || 0) === epochAtStart) {
          _cache.set(key, { ts: Date.now(), value });
        }
        // Only clear OUR in-flight entry — a write (invalidateCache) may have
        // dropped this one and started a newer fetch under the same key.
        if (_pending.get(key) === p) _pending.delete(key);
        return value;
      },
      (err) => {
        if (_pending.get(key) === p) _pending.delete(key);
        throw err;
      }
    );
  _pending.set(key, p);
  return p;
}

function invalidateCache(...prefixes) {
  for (const k of [...new Set([..._cache.keys(), ..._pending.keys()])]) {
    if (prefixes.some((p) => k.startsWith(p))) {
      _cache.delete(k);
      // Drop the in-flight entry too: a caller that asks AFTER a write must
      // start a fresh fetch, not join a pre-write request still in the air.
      _pending.delete(k);
      _epoch.set(k, (_epoch.get(k) || 0) + 1);
    }
  }
}

const profileKey = (uid) => `profile:${uid}`;
const quizHistoryKey = (uid) => `quizHistory:${uid}`;

// ── Auth helpers ──────────────────────────────────────────────────────────────

/**
 * Sign up a new user with email + password, then save their profile to Firestore.
 * Returns the Firebase user object.
 */
export async function signUp(email, password, profile) {
  if (!rateLimit("signUp", 3000)) throw new Error("Too many sign-up attempts. Please wait a moment.");
  const cred = await createUserWithEmailAndPassword(auth, email, password);
  // Use writeBatch for atomic creation of /users and /public docs
  const batch = writeBatch(db);
  const userRef = doc(db, "users", cred.user.uid);
  const publicRef = doc(db, "public", cred.user.uid);
  
  batch.set(userRef, {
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
  
  batch.set(publicRef, buildPublicDoc(profile));
  
  await batch.commit();
  invalidateCache(profileKey(cred.user.uid));

  // Prove the address is real. Firebase accepts any well-formed signup, so
  // without this link "Qwerty@gmail.com" is as valid as a real inbox. A failed
  // send must not undo a successful signup — the verify screen can resend.
  await sendVerificationEmailTo(cred.user);
  return cred.user;
}

/**
 * Ask /api/send-verification to mail the link from WARAQ's own address with
 * WARAQ's own layout. The server mints the Firebase action link, so the token
 * is still Firebase's and clicking it verifies the account exactly as before.
 * Returns { ok } or { ok: false, blocked, message } when retrying elsewhere
 * would either bypass a rate limit or fail the same way.
 */
async function relayVerificationEmail(user) {
  try {
    const token = await user.getIdToken();
    const res = await fetch("/api/send-verification", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` },
      signal: timeoutSignal(15000),
    });
    if (res.ok) return { ok: true, via: "waraq" };
    const data = await res.json().catch(() => null);
    const failure = describeRelayFailure(res.status, data);
    console.warn("[WARAQ] verification relay said no:", res.status, failure.step || data?.step || "");
    // Throttled or no address on the account: the built-in sender would either
    // bypass the cap or fail identically, so report it instead of retrying.
    return { ok: false, blocked: failure.blocked, message: failure.message };
  } catch (err) {
    console.warn("[WARAQ] verification relay unreachable:", err?.message || err);
    return { ok: false };
  }
}

/**
 * Mail the verification link, returning the student to this app afterwards.
 * Firebase requires the continue URL's domain to be authorised; localhost and
 * the deployed domain already are. Never throws — callers treat it as best
 * effort and the verify screen can resend.
 *
 * WARAQ's own relay is tried first (branded sender, branded layout); Firebase's
 * built-in sender is the fallback so a mail outage or a dev machine without the
 * Vercel env can never stop someone creating and verifying an account.
 */
async function sendVerificationEmailTo(user) {
  const relay = await relayVerificationEmail(user);
  if (relay.ok) return { sent: true, via: relay.via };
  if (relay.blocked) return { sent: false, message: relay.message };

  const settings = typeof window !== "undefined" ? { url: window.location.origin } : undefined;
  try {
    await sendEmailVerification(user, settings);
    return { sent: true, via: "firebase" };
  } catch (err) {
    console.warn("[WARAQ] verification email failed (account still created):", err?.code || err?.message || err);
    // Name the real cause. Firebase's throttle used to overwrite a relay
    // failure here, so "our mail server refused" surfaced as "too many emails".
    if (err?.code === "auth/too-many-requests" && !relay.message) {
      return { sent: false, message: "Too many verification emails were requested for this address. Wait about 15 minutes, then try again." };
    }
    return { sent: false, message: relay.message || "We couldn't send the verification email. Try again in a moment." };
  }
}

/**
 * Re-send the verification link for the signed-in account.
 */
export async function sendVerificationEmail() {
  const user = auth.currentUser;
  if (!user) throw new Error("Sign in again to verify your email.");
  if (user.emailVerified) return;
  const result = await sendVerificationEmailTo(user);
  if (!result.sent) throw new Error(result.message || "We couldn't send the verification email. Try again in a moment.");
}

/**
 * Pull the latest token/user and report whether the address is now verified.
 * Clicking the link in another tab does not refresh this session by itself.
 */
export async function refreshAuthUser() {
  const user = auth.currentUser;
  if (!user) return null;
  try {
    await user.reload();
  } catch (err) {
    console.warn("[WARAQ] auth reload failed:", err?.code || err?.message || err);
  }
  await user.getIdToken(true).catch(() => {});
  return auth.currentUser;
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
  // Use writeBatch for atomic creation
  const batch = writeBatch(db);
  const userRef = doc(db, "users", uid);
  const publicRef = doc(db, "public", uid);
  
  batch.set(userRef, profile);
  batch.set(publicRef, buildPublicDoc({ name: profile.name, school: "", board: "BSEK", grade: "9" }));
  
  await batch.commit();
  invalidateCache(profileKey(uid));
}

/**
 * Sign in with Google — popup FIRST on every device (the flow proven to work
 * on desktop), falling back to redirect only when the browser actually blocks
 * the popup (iOS Safari, in-app browsers, restricted contexts).
 *
 * Previously mobile always used redirect, which failed silently: any error on
 * the return leg was swallowed and the user landed on the landing page with no
 * message and no session.
 */
export async function signInWithGoogle() {
  if (!rateLimit("googleSignIn", 3000)) throw new Error("Too many attempts. Please wait.");
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    // Profile creation is SECONDARY — the sign-in itself already succeeded.
    // Letting this throw made the UI scream "Google sign-in failed" while the
    // user WAS signed in, so they'd retry/re-login and perceive random
    // logouts. A flaky write now just logs; the auth listener + onboarding
    // path recreate the doc on the next load.
    try {
      await ensureProfileForGoogleUser(cred.user);
    } catch (err) {
      console.warn("[WARAQ] Google profile ensure failed (sign-in still OK):", err?.code || err?.message || err);
    }
    return cred.user;
  } catch (err) {
    const code = err?.code || "";
    // Fall back to redirect for any popup-related failure
    if (code.includes("popup-blocked") ||
        code.includes("operation-not-supported-in-this-context") ||
        code.includes("cancelled-popup-request") ||
        code.includes("popup-closed-by-user") ||
        code.includes("auth/popup-closed-by-user") ||
        code.includes("auth/cancelled-popup-request")) {
      // Browser refused the popup — fall back to the full-page redirect flow.
      await signInWithRedirect(auth, googleProvider);
      return null; // page navigates away to Google
    }
    throw err;
  }
}

/**
 * Finish a redirect sign-in (called once on app mount). Creates the profile on
 * first login. Returns the signed-in user, or null if there was no redirect.
 * Errors are rethrown so App can surface them — a silent catch here is what
 * left users stranded on the landing page with no explanation.
 */
export async function handleAuthRedirect() {
  try {
    const result = await getRedirectResult(auth);
    if (result?.user) {
      await ensureProfileForGoogleUser(result.user);
      return result.user;
    }
    return null;
  } catch (err) {
    const code = err?.code || "";
    // Provide specific error messages for common redirect failures
    if (code.includes("redirect-cancelled-by-user") || code.includes("popup-closed-by-user")) {
      throw new Error("Google sign-in was cancelled. Please try again.");
    }
    if (code.includes("network-request-failed")) {
      throw new Error("Network error during redirect. Check your connection and try again.");
    }
    if (code.includes("unauthorized-domain")) {
      throw new Error("This domain isn't authorized for Google sign-in. Contact support.");
    }
    console.error("[WARAQ] Redirect sign-in error:", err);
    throw new Error("Google sign-in didn't complete. Please try again." + (code ? ` (${code})` : ""));
  }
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
  // difficulty == null → relaxed mode: subject only (grade filtered by the
  // caller). Used when a hard quiz found nothing in the strict key query.
  const q = difficulty == null
    ? query(collection(db, "mcqPool"), where("subject", "==", subject), limit(100))
    : query(collection(db, "mcqPool"), where("key", "==", [subject, String(grade), String(difficulty).toLowerCase()].join("::")), limit(100));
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
      signal: timeoutSignal(30000),
    });
    if (!res.ok) return 0;
    const data = await res.json();
    return data?.ok ? (data.saved || 0) : 0;
  } catch (err) {
    console.debug("[WARAQ] pool backfill skipped:", err?.name || err?.code || err?.message || err);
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
  } catch (err) {
    console.warn("[WARAQ] getAuthIdToken failed:", err?.code || err?.message || err);
    return null;
  }
}

/**
 * Listen for auth state changes. Returns the unsubscribe function.
 */
export function listenAuth(callback) {
  return onAuthStateChanged(auth, callback);
}

// ── Firestore helpers ─────────────────────────────────────────────────────────

/**
 * Get the current user's profile from Firestore.
 * Cached per-session (see session read-cache above) with in-flight dedup —
 * the same profile was previously fetched 4× per session from different
 * screens. Writes through updateUserProfile/saveQuizResult invalidate it.
 */
export async function getUserProfile(uid) {
  return cached(profileKey(uid), async () => {
    const snap = await getDoc(doc(db, "users", uid));
    if (snap.exists()) {
      return { uid, ...snap.data() };
    }
    return null;
  });
}

// ── Public leaderboard profile ────────────────────────────────────────────────
// Leaderboard data lives in a separate `public/{uid}` collection that mirrors
// the public-facing fields of /users. Emails, createdAt, AND school/college stay
// inside the owner's own /users doc — they are never shipped for leaderboard
// reads (minors' school is private by design).
const PUBLIC_FIELDS = ["name", "board", "grade", "avatar", "points", "quizzesCompleted", "correctAnswers"];

function pickPublic(data) {
  const out = {};
  PUBLIC_FIELDS.forEach((f) => {
    if (data[f] !== undefined) out[f] = data[f];
  });
  return out;
}

function buildPublicDoc({ name, board, grade, avatar } = {}) {
  return {
    name: String(name || "Student").slice(0, 100),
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
  } catch (err) {
    console.warn("[WARAQ] mutatePublicDoc initial apply failed:", err?.code || err?.message || err);
  }

  // The update failed. Only create the doc if it genuinely does NOT exist —
  // never overwrite a populated public doc (which would wipe leaderboard points
  // back to zero). If it exists, re-apply the mutation once.
  const snap = await getDoc(ref);
  if (snap.exists()) {
    try {
      await apply(ref);
      return;
    } catch (err) {
      console.error("[WARAQ] mutatePublicDoc re-apply failed:", err?.code || err?.message || err);
      throw err;
    }
  }

  // Missing (legacy user). Seed from the real /users profile so the leaderboard
  // entry carries the correct name/board/grade, then apply the delta.
  if (!Object.keys(fallback).length) {
    try {
      const prof = await getUserProfile(uid);
      if (prof) {
        fallback = { name: prof.name, board: prof.board, grade: prof.grade };
      }
    } catch (err) {
      console.warn("[WARAQ] mutatePublicDoc fallback profile fetch failed:", err?.code || err?.message || err);
    }
  }
  try {
    await setDoc(ref, buildPublicDoc(fallback));
    await apply(ref);
  } catch (err) {
    console.error("[WARAQ] mutatePublicDoc create failed:", err?.code || err?.message || err);
    throw err;
  }
}

/**
 * Ensure a public leaderboard doc exists (no-op if it does). Runs on every
 * signed-in profile load so legacy users reappear on the leaderboard.
 */
export async function ensurePublicProfile(uid, profile = {}) {
  const ref = doc(db, "public", uid);
  const snap = await getDoc(ref);
  const intOr0 = (v) => (Number.isSafeInteger(v) && v >= 0 ? v : 0);
  const hasRealStats = Number.isSafeInteger(profile.points)
    || Number.isSafeInteger(profile.quizzesCompleted)
    || Number.isSafeInteger(profile.correctAnswers);
  const want = {
    ...buildPublicDoc(profile),
    points: intOr0(profile.points),
    quizzesCompleted: intOr0(profile.quizzesCompleted),
    correctAnswers: intOr0(profile.correctAnswers),
  };

  if (!snap.exists()) {
    if (!hasRealStats) {
      await setDoc(ref, buildPublicDoc(profile));
      return;
    }
    try {
      // New rules allow an absolute create that matches the /users totals.
      await setDoc(ref, want);
      return;
    } catch (err) {
      if (err?.code !== "permission-denied") {
        console.error("[WARAQ] Failed to create public profile with stats:", err?.code || err?.message || err);
        throw err;
      }
      console.warn("[WARAQ] Permission denied creating public profile with stats, falling back to zero-seeded:", err?.code || err?.message);
      // Delta-form rules only allow a zero-seeded standalone create — take it
      // so the user still appears on the leaderboard; reconcile below heals it.
      await setDoc(ref, buildPublicDoc(profile));
    }
  }

  if (!hasRealStats) return;
  // Heal drift: legacy accounts and zero-seeded mirror docs lag behind the
  // real /users totals, so the leaderboard showed stale/zero points even
  // while quizzes were saving. Absolute sync — allowed only when the values
  // equal the /users stats (old rules reject it harmlessly).
  const cur = snap.exists() ? snap.data() : buildPublicDoc(profile);
  const drift = ["points", "quizzesCompleted", "correctAnswers"].some((f) => cur[f] !== want[f]);
  if (!drift) return;
  try {
    await updateDoc(ref, {
      points: want.points,
      quizzesCompleted: want.quizzesCompleted,
      correctAnswers: want.correctAnswers,
    });
  } catch (err) {
    if (err?.code !== "permission-denied") {
      console.error("[WARAQ] Failed to heal public profile drift:", err?.code || err?.message || err);
      throw err;
    }
    console.warn("[WARAQ] Permission denied healing public profile drift:", err?.code || err?.message);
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
    await mutatePublicDoc(uid, (ref) => updateDoc(ref, pub)).catch((err) => {
      console.error("[WARAQ] mutatePublicDoc failed:", err?.code || err?.message || err);
    });
  }

  // Edited profile — drop the cached copy so screens refetch.
  invalidateCache(profileKey(uid));
}

/**
 * Save an MCQ quiz result directly to Firestore.
 * Writes: /users/{uid} (stats), /users/{uid}/quizHistory (immutable record),
 * /public/{uid} (leaderboard mirror).
 */
const VALID_SUBJECTS = ["Physics","Chemistry","Biology","Mathematics","English","Urdu","Islamiyat","Pakistan Studies","Computer Science","Economics","Statistics","Accounting","Commerce","Banking","Business Mathematics","Commercial Geography","Business Statistics","Sindhi"];
const VALID_GRADES = ["9","10","11","12"];

/**
 * Client-side, rules-guarded quiz save. Writes /users stats, an immutable
 * /quizHistory record, and the /public leaderboard mirror in ONE transaction.
 * firestore.rules only let stats move when the same transaction creates an
 * immutable, matching quizHistory record (points == record.points,
 * correctAnswers == record.score, quizzesCompleted +1), and the /public mirror
 * must equal the /users deltas. A lying client therefore cannot farm unbounded
 * points. Accepts a quizId for idempotent retries.
 *
 * The daily-streak fields are written in the SAME transaction: firestore.rules
 * only lets streak fields move together with a freshly-created quizHistory
 * record, so a standalone streak update is always permission-denied.
 */
export async function saveQuizResult(uid, subject, score, total, grade, points = 0, chapter = "", quizId = "") {
  const earnedPoints = points > 0 ? points : score * 10;

  // M6: Validate input fields before hitting the API
  if (!uid || typeof uid !== "string") throw new Error("Invalid uid");
  if (!VALID_SUBJECTS.includes(subject)) throw new Error("Invalid subject: " + subject);
  if (!VALID_GRADES.includes(String(grade))) throw new Error("Invalid grade: " + grade);
  if (typeof score !== "number" || score < 0 || score > 100) throw new Error("Invalid score");
  if (typeof total !== "number" || total <= 0 || total > 20) throw new Error("Invalid total");
  if (score > total) throw new Error("Score exceeds total");
  // Max legit = 20 questions (rules cap history points at score*20 → 400).
  if (typeof earnedPoints !== "number" || earnedPoints < 0 || earnedPoints > 400) throw new Error("Invalid points");
  if (chapter && typeof chapter !== "string") throw new Error("Invalid chapter");
  const safeSubject = String(subject).slice(0, 50);
  const safeChapter = chapter ? String(chapter).slice(0, 100) : "";
  const safeGrade = String(grade);

  if (!rateLimit("saveQuiz", 2000)) throw new Error("Too many saves. Please wait.");

  const docId = /^[A-Za-z0-9_-]+$/.test(quizId)
    ? quizId
    : `${uid}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

  await runTransaction(db, async (tx) => {
    const userRef = doc(db, "users", uid);
    const pubRef = doc(db, "public", uid);
    let histId = docId;
    const histRef = doc(collection(userRef, "quizHistory"), histId);

    // Idempotency guard — but ONLY when the existing doc is genuinely this
    // quiz's earlier attempt (same subject/score/points). The old guard
    // returned on ANY existing id, which silently dropped the whole save
    // (the transaction still resolved, so the UI said "saved!" while nothing
    // was written). A same-id/different-content doc is a corrupted id:
    // rescue onto a fresh id instead so the student's result is never lost.
    const existingHist = await tx.get(histRef);
    if (existingHist.exists()) {
      const e = existingHist.data();
      if (e?.subject === safeSubject && e?.score === score && e?.points === earnedPoints) {
        return;
      }
      histId = `${docId}_r${Date.now().toString(36)}`;
      console.warn("[WARAQ] quizId collision — rescuing onto", histId, {
        existing: { subject: e?.subject, score: e?.score, points: e?.points, createdAt: String(e?.createdAt || "") },
        incoming: { subject: safeSubject, score, points: earnedPoints },
      });
    }
    const finalHistRef = doc(collection(userRef, "quizHistory"), histId);

    const userSnap = await tx.get(userRef);
    if (!userSnap.exists()) throw new Error("Profile not found — complete your profile first.");
    // Firestore transactions require ALL reads before ALL writes. The /public
    // mirror read used to sit below the two writes, which made the SDK reject
    // every save with `invalid-argument` ("all reads to be executed before all
    // writes") and abort — silently. Read it here, before any write below.
    const pubSnap = await tx.get(pubRef);
    const user = userSnap.data();
    const name = user.name || "Student";
    const board = user.board || "BSEK";
    const g = VALID_GRADES.includes(user.grade) ? user.grade : safeGrade;

    tx.update(userRef, {
      points: increment(earnedPoints),
      quizzesCompleted: increment(1),
      correctAnswers: increment(score),
      lastQuizHistory: histId,
      // Reminder signal: a finished quiz is activity (store.js reads it as a
      // ms timestamp). The ≤1h cap applies to page-open, not to real quizzes.
      lastActiveAt: Date.now(),
      ...computeStreakPatch(user),
    });

    tx.set(finalHistRef, {
      subject: safeSubject,
      score,
      total,
      grade: g,
      points: earnedPoints,
      createdAt: serverTimestamp(),
      ...(safeChapter ? { chapter: safeChapter } : {}),
    });

    // /public mirror — uses the pubSnap read above (reads must all come
    // before writes; re-reading here would abort the transaction).
    if (pubSnap.exists()) {
      tx.update(pubRef, {
        points: increment(earnedPoints),
        quizzesCompleted: increment(1),
        correctAnswers: increment(score),
      });
    } else {
      tx.set(pubRef, {
        name,
        board,
        grade: g,
        points: earnedPoints,
        quizzesCompleted: 1,
        correctAnswers: score,
      });
    }
  });

  // Fresh data must show immediately (points, streak, stats, radar).
  invalidateCache(profileKey(uid), quizHistoryKey(uid));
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
 * Raw quizHistory rows (limit 200) behind the session cache — getQuizHistory,
 * getQuizStats and getAllQuizDates previously each ran this same query, so one
 * dashboard visit downloaded the collection 3×. saveQuizResult invalidates.
 */
function fetchQuizHistoryRows(uid) {
  return cached(quizHistoryKey(uid), async () => {
    const snap = await getDocs(
      query(
        collection(db, "users", uid, "quizHistory"),
        // Newest first so the limit(200) cap keeps the RECENT quizzes — without
        // orderBy Firestore orders by doc id, which for older accounts meant
        // stats/streak/radar were computed off an arbitrary (often oldest) 200.
        // Single-field orderBy needs no composite index.
        orderBy("createdAt", "desc"),
        limit(200)
      )
    );
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  });
}

/**
 * Get a user's recent quiz history.
 * Rows arrive pre-sorted (createdAt desc) from fetchQuizHistoryRows.
 */
export async function getQuizHistory(uid, max = 20) {
  const rows = await fetchQuizHistoryRows(uid);
  return [...rows]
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
 * Sorts a COPY — rows is the shared session cache, never mutate it in place.
 */
export async function getQuizStats(uid) {
  const rows = await fetchQuizHistoryRows(uid);
  const sorted = [...rows].sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() || 0;
    const tb = b.createdAt?.toMillis?.() || 0;
    return tb - ta;
  });
  let totalQs = 0;
  let correctQs = 0;
  sorted.forEach((r) => {
    totalQs += r.total || 0;
    correctQs += r.score || 0;
  });
  return {
    totalQuizzes: sorted.length,
    totalQs,
    correctQs,
    accuracyPercent: totalQs > 0 ? Math.round((correctQs / totalQs) * 100) : 0,
    recent: sorted.slice(0, 5),
  };
}

/**
 * Per-subject accuracy for the dashboard sidebar's subject rows.
 * Reads the SAME session-cached quizHistory rows as getQuizStats /
 * getAllQuizDates (saveQuizResult invalidates the cache), so it costs no
 * extra query. Returns { [subject]: accuracyPercent } and omits subjects
 * the user has never quizzed — the sidebar shows "–" for those.
 */
export async function getSubjectStats(uid) {
  const rows = await fetchQuizHistoryRows(uid);
  const agg = {};
  rows.forEach((r) => {
    if (!r.subject) return;
    const a = agg[r.subject] || (agg[r.subject] = { total: 0, score: 0 });
    a.total += r.total || 0;
    a.score += r.score || 0;
  });
  const out = {};
  Object.keys(agg).forEach((subject) => {
    if (agg[subject].total > 0) {
      out[subject] = Math.round((agg[subject].score / agg[subject].total) * 100);
    }
  });
  return out;
}

/**
 * Get all unique quiz dates for a user (for streak computation).
 * Returns an array of "YYYY-MM-DD" strings, deduplicated, sorted ascending.
 * Also returns total quizzes this month.
 */
export async function getAllQuizDates(uid) {
  const rows = await fetchQuizHistoryRows(uid);
  const dates = new Set();
  let quizzesThisMonth = 0;
  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

  rows.forEach((data) => {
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
    totalQuizzes: rows.length,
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
 * Daily-streak fields to write WITH a quiz save — saveQuizResult merges these
 * into its transaction. They cannot be written standalone: firestore.rules
 * only lets streak fields move in a transaction that also creates a fresh
 * immutable quizHistory record, which is why the old standalone updateStreak()
 * always failed with permission-denied.
 *
 * Rules: today already counted → no change; yesterday active → +1; gap → 1.
 * weeklyActivity keeps only the last 7 unique local dates (rules: size() <= 7).
 */
function computeStreakPatch(data) {
  const today = todayStr();
  const yesterday = yesterdayStr();
  const lastActive = data.lastActiveDate || "";

  // Already counted today — nothing to write.
  if (lastActive === today) return {};

  const currentStreak = lastActive === yesterday
    ? Math.min((data.currentStreak || 0) + 1, 365)
    : 1;
  const longestStreak = Math.min(Math.max(currentStreak, data.longestStreak || 0), 365);

  const weeklySet = new Set((data.weeklyActivity || []).filter((d) => typeof d === "string"));
  weeklySet.add(today);
  const sixDaysAgo = new Date();
  sixDaysAgo.setDate(sixDaysAgo.getDate() - 6);
  const cutoff = dayStr(sixDaysAgo);
  const weeklyActivity = [...weeklySet].filter((d) => d >= cutoff).sort().slice(-7);

  return { currentStreak, longestStreak, lastActiveDate: today, weeklyActivity };
}
