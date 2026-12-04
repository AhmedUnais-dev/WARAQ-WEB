import { useState, useEffect, useRef, useCallback } from "react";
import Landing from "./Landing";
import { MCQ_POOL } from "./mcqPool";
import Auth from "./Auth";
import Dashboard from "./Dashboard";
import MobileAppShell from "./MobileAppShell";
import { useIsMobile } from "./useIsMobile";
import Onboarding from "./Onboarding";
import PrivacyPolicy from "./PrivacyPolicy";
import VerifyEmail from "./VerifyEmail";
import { needsEmailVerification, shouldGateOnVerification, skipEmailVerification } from "./authGate";
import {
  listenAuth,
  getUserProfile,
  updateUserProfile,
  logOut,
  ensurePublicProfile,
  handleAuthRedirect,
  sendVerificationEmail,
  refreshAuthUser,
} from "./firebase";

function needsOnboarding(profile) {
  if (!profile) return false;
  // The onboarded flag only skips the screen when there IS a school to show —
  // an empty school always needs (re)pairing, even for a previously-flagged user.
  if (profile.school && profile.uid && localStorage.getItem(`waraq_onboarded_${profile.uid}`) === "true") return false;
  return !profile.school || profile.school === "";
}

const fallbackProfile = (fb) => ({
  uid: fb.uid,
  email: fb.email,
  name: fb.displayName || "Student",
  school: "",
  board: "BSEK",
  grade: "9",
  stream: "none",
});

// Dark mode has been removed from the app (light-only now): no theme
// classes are ever set, and dark.css is not imported anywhere.

async function fetchProfileWithRetry(uid, attempts = 3) {
  let readOkWithoutDoc = false;
  let lastErr = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const profile = await getUserProfile(uid);
      if (profile) return profile;
      readOkWithoutDoc = true;
    } catch (err) {
      lastErr = lastErr || err;
    }
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 600));
  }
  if (readOkWithoutDoc) return null;
  throw lastErr || new Error("Profile fetch failed");
}

// ── Landing MCQ drill: real questions from our own bundled bank ──────────────
// The landing's Drill expects { s, q, o: [4], a, why }; mcqPool stores
// { subject, question, options, correct, explanation }. One question per
// subject for variety, grade 9 only (the sample's level), first 6.
// Arabic-script items are skipped: the drill card is left-to-right, so RTL
// text would render backwards in it. mcqPool is already bundled by
// MCQPractice, so this adds no page weight.
const LANDING_QUESTIONS = (() => {
  const seen = new Set();
  const out = [];
  for (const q of MCQ_POOL) {
    if (!(q.grades || []).includes(9)) continue;
    if (!q.question || !Array.isArray(q.options) || q.options.length !== 4) continue;
    if (typeof q.correct !== "number" || !q.explanation) continue;
    if (/[؀-ۿ]/.test(q.question)) continue;
    if (seen.has(q.subject)) continue;
    seen.add(q.subject);
    out.push({ s: q.subject, q: q.question, o: q.options, a: q.correct, why: q.explanation });
    if (out.length === 6) break;
  }
  return out;
})();

// Only pass what we actually have. The key must be OMITTED when empty —
// spreading `questions: undefined` would blank the section instead of falling
// back to Landing's sample.
const LANDING_DATA = LANDING_QUESTIONS.length >= 4 ? { questions: LANDING_QUESTIONS } : {};

export default function App() {
  const [screen, setScreen] = useState("loading");
  const [authMode, setAuthMode] = useState("signup");
  const [user, setUser] = useState(null);
  const [authNotice, setAuthNotice] = useState("");
  const [showPrivacy, setShowPrivacy] = useState(false); // footer /privacy link
  const expectedUidRef = useRef(null);
  const sessionEndingRef = useRef(false); // true only while an explicit logout runs
  // Where the auth listener should land after a deliberate logout ("use a
  // different email" goes straight back to the sign-up screen).
  const logoutTargetRef = useRef("landing");
  const profileLoadRef = useRef(new Map()); // Track in-flight loads per UID
  const mobile = useIsMobile();

  useEffect(() => {
    handleAuthRedirect().catch((err) => {
      const code = err?.code || "";
      const message = err?.message || "";
      // Silent on user-cancelled (both code and message variants)
      if (
        code.includes("redirect-cancelled-by-user") ||
        code.includes("popup-closed-by-user") ||
        message.includes("cancelled") ||
        message.includes("was cancelled")
      ) return;
      // Use the actual error message when available (from handleAuthRedirect)
      setAuthNotice(message || "Google sign-in didn't finish" + (code ? ` (${code})` : "") + ". Check your connection and try again.");
    });
  }, []);

const beginProfileLoad = useCallback((uid, fbUser) => {
    // Return existing in-flight load for this UID if any
    const existing = profileLoadRef.current.get(uid);
    if (existing) return existing;

    const promise = fetchProfileWithRetry(uid, 3).then(
      (profile) => {
        if (expectedUidRef.current === uid) {
          const fresh = profile ? { ...profile, uid } : fallbackProfile(fbUser);
          setUser((prev) => {
            if (prev && prev.uid === uid && prev.school && !fresh.school) {
              return { ...fresh, school: prev.school, board: prev.board, grade: prev.grade, stream: prev.stream, name: prev.name };
            }
            return fresh;
          });
          if (profile) {
            ensurePublicProfile(uid, profile).catch(() => {});
            setAuthNotice(""); // any earlier "couldn't load" notice is obsolete now
            // Deliberately NO auto-navigation: the flow is Landing → user
            // clicks "Go to Dashboard" (by product choice).
          }
        }
        return { ok: true, profile };
      },
      (err) => {
        console.error("[WARAQ] Profile load failed:", err);
        // Still signed in — say so. The silent failure was what made users
        // think the session had expired and re-do Google login.
        if (expectedUidRef.current === uid) {
          setAuthNotice("You're signed in, but your profile couldn't load. Check your connection, then tap Go to Dashboard to retry.");
        }
        return { ok: false };
      }
    ).finally(() => {
      // Clean up after load completes — but only OUR entry: a logout/login
      // cycle may have started a newer load under the same UID by now.
      if (profileLoadRef.current.get(uid) === promise) profileLoadRef.current.delete(uid);
    });

    profileLoadRef.current.set(uid, promise);
    return promise;
  }, []);

  useEffect(() => {
    const unsub = listenAuth((firebaseUser) => {
      if (!firebaseUser) {
        const wasSignedIn = !!expectedUidRef.current;
        const explicitLogout = sessionEndingRef.current;
        sessionEndingRef.current = false;
        expectedUidRef.current = null;
        profileLoadRef.current.clear();
        setUser(null);
        // If we had a user and NOBODY clicked Log out, the session vanished on
        // its own (browser cleared site data, another tab/device, or Google
        // revoked the refresh token) — say so instead of silently landing on
        // the Landing page looking like a random logout.
        setAuthNotice(wasSignedIn && !explicitLogout
          ? "You've been signed out — this browser cleared the session (or it expired). Sign in again to continue."
          : "");
        setScreen(logoutTargetRef.current);
        logoutTargetRef.current = "landing";
        return;
      }
      const uid = firebaseUser.uid;
      expectedUidRef.current = uid;
      sessionEndingRef.current = false; // a fresh sign-in clears any stale logout flag
      setAuthNotice("");
      setUser(fallbackProfile(firebaseUser));

      // A password signup can type any well-formed address, so the account is
      // shown the verify screen first. It is a prompt, not a wall: once the
      // student chooses "Continue without verifying" the account is remembered
      // and reloads go straight in (the AI endpoints still 403 until the link
      // is opened, which is where proof actually matters).
      if (shouldGateOnVerification(firebaseUser)) {
        setScreen("verify");
        return;
      }

      setScreen("landing");
      beginProfileLoad(uid, firebaseUser);
    });
    return unsub;
  }, [beginProfileLoad]);

  useEffect(() => {
    if (screen !== "loading") return;
    const t = setTimeout(() => {
      setScreen((s) => (s === "loading" ? "landing" : s));
    }, 8000);
    return () => clearTimeout(t);
  }, [screen]);

  const goToSignUp = () => { setAuthMode("signup"); setScreen("auth"); };
  const goToSignIn = () => { setAuthMode("signin"); setScreen("auth"); };

  // Footer links from the redesigned landing (/terms, /privacy, /help, /report).
  // Only /privacy exists in the app — the same modal Auth and Dashboard use.
  // The other three have no page yet, so they are ignored (no dead navigation);
  // building them would mean adding new screens, which is out of scope here.
  const handleLandingNavigate = (path) => {
    if (path === "/privacy") setShowPrivacy(true);
  };

  const goToDashboard = async () => {
    if (!user) return;
    setScreen("loading");
    let res;
    try {
      res = await fetchProfileWithRetry(user.uid, 3);
    } catch (err) {
      // Reads failed entirely (offline/permission) — surface it instead of
      // leaving the spinner to time out silently 8s later.
      console.error("[WARAQ] goToDashboard failed:", err?.code || err?.message || err);
      setAuthNotice("Couldn't load your profile. Check your connection and try again.");
      setScreen("landing");
      return;
    }
    if (!res) {
      // Read succeeded but users/{uid} doesn't exist (legacy/broken account).
      // The old error-on-Landing was a dead end — route to onboarding, whose
      // submit recreates the doc via updateUserProfile's missing-doc path.
      setAuthNotice("");
      setScreen("onboarding");
      return;
    }
    setAuthNotice("");
    const basis = { ...res, uid: res.uid || user.uid };
    setScreen(needsOnboarding(basis) ? "onboarding" : "dashboard");
  };

  const handleAuthSubmit = async (profile, opts) => {
    // Email signup already persisted school/board/grade/stream inside signUp's
    // batch — rewriting them here was redundant and could show a scary
    // "Couldn't save your profile" notice after a successful signup.
    if (opts?.freshSignup) return;
    if (profile && profile.uid && profile.board) {
      try {
        await updateUserProfile(profile.uid, {
          school: profile.school || "",
          board: profile.board,
          grade: profile.grade,
          stream: profile.stream,
        });
      } catch (err) {
        console.error("[WARAQ] handleAuthSubmit failed:", err?.code || err?.message || err);
        setAuthNotice("Couldn't save your profile details. Check your connection and try again.");
      }
    }
  };

  const handleLogout = async () => {
    sessionEndingRef.current = true; // consumed+cleared by the auth listener below
    try { await logOut(); } catch { /* ignore */ }
  };

  // ── Email verification ────────────────────────────────────────────────────
  const handleVerifyResend = () => sendVerificationEmail();

  // "Continue without verifying" — enter the app unverified rather than being
  // stranded by a mail relay that is not delivering.
  const handleVerifySkip = async () => {
    const fresh = await refreshAuthUser();
    if (!fresh) return;
    skipEmailVerification(fresh.uid);
    expectedUidRef.current = fresh.uid;
    setUser((prev) => ({ ...(prev || {}), uid: fresh.uid, email: fresh.email }));
    setScreen("landing");
    beginProfileLoad(fresh.uid, fresh);
  };

  const handleVerifyCheck = async () => {
    const fresh = await refreshAuthUser();
    if (!fresh) return false;
    if (needsEmailVerification(fresh)) return false;
    expectedUidRef.current = fresh.uid;
    setUser((prev) => ({ ...(prev || {}), uid: fresh.uid, email: fresh.email }));
    setScreen("landing");
    beginProfileLoad(fresh.uid, fresh);
    return true;
  };

  // "Wrong address?" — sign out and go straight back to sign-up.
  const handleUseDifferentEmail = async () => {
    logoutTargetRef.current = "auth";
    setAuthMode("signup");
    setAuthNotice("");
    await handleLogout();
  };

  const handleOnboarding = async (profile) => {
    await updateUserProfile(profile.uid, {
      name: profile.name,
      school: profile.school,
      board: profile.board,
      grade: profile.grade,
      stream: profile.stream,
    });
    try {
      localStorage.setItem(`waraq_onboarded_${profile.uid}`, "true");
    } catch { /* private mode/quota — re-prompting onboarding later is harmless */ }
    setUser((prev) => ({ ...prev, ...profile }));
    setScreen("dashboard");
  };

  const switchAuthMode = () => setAuthMode((m) => (m === "signup" ? "signin" : "signup"));

  let view;
  if (screen === "loading") view = <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui" }}><div style={{ fontSize: 14, color: "#6B7280" }}>Loading...</div></div>;
  else if (screen === "auth") view = <Auth mode={authMode} onBack={() => setScreen("landing")} onSubmit={handleAuthSubmit} onSwitchMode={switchAuthMode} />;
  else if (screen === "verify" && user) view = (
    <VerifyEmail
      email={user.email}
      onResend={handleVerifyResend}
      onCheck={handleVerifyCheck}
      onLogout={handleLogout}
      onBack={handleUseDifferentEmail}
      onSkip={handleVerifySkip}
    />
  );
  else if (screen === "onboarding" && user) view = <Onboarding user={user} onSubmit={handleOnboarding} />;
  else if (screen === "dashboard" && user) {
    const shellProps = { user, onLogout: handleLogout, onGoHome: () => setScreen("landing"), onUserUpdate: (p) => setUser((prev) => ({ ...prev, ...p })) };
    view = mobile ? <MobileAppShell {...shellProps} /> : <Dashboard {...shellProps} />;
  } else view = (
    <Landing
      // onGetStarted: nav, hero and bottom-banner "Start free" all call it.
      // Guests go to sign-up (old behaviour); a signed-in visitor goes to the
      // dashboard, exactly like the old Landing's buttons did.
      onGetStarted={user ? goToDashboard : goToSignUp}
      // Auth: nav "Sign in" opens the auth screen in signin mode; signed-in
      // visitors get a Dashboard button instead (the old landing did the same).
      onSignIn={goToSignIn}
      onDashboard={goToDashboard}
      user={user}
      // Footer: /privacy opens the privacy modal. /terms, /help and /report
      // have no page yet, so they are ignored instead of dead-navigating.
      onNavigate={handleLandingNavigate}
      // Real questions from our own MCQ bank, shown in the landing's Drill.
      data={LANDING_DATA}
    />
  );

  return (
    <>
      {authNotice && (
        <div
          onClick={() => setAuthNotice("")}
          title="Click to dismiss"
          style={{ position: "fixed", top: 14, left: "50%", transform: "translateX(-50%)", zIndex: 9999, maxWidth: "92vw", padding: "10px 14px", borderRadius: 8, background: "#FEF0EE", border: "1px solid #E5484D", color: "#B42318", fontSize: 12.5, lineHeight: 1.45, textAlign: "center", cursor: "pointer", boxShadow: "0 8px 24px -12px rgba(0,0,0,0.25)" }}
        >
          {authNotice}
        </div>
      )}
      {view}
      {showPrivacy && <PrivacyPolicy onClose={() => setShowPrivacy(false)} />}
    </>
  );
}