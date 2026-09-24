import { useState, useEffect, useLayoutEffect, useRef, useCallback } from "react";
import Landing from "./Landing";
import Auth from "./Auth";
import Dashboard from "./Dashboard";
import MobileAppShell from "./MobileAppShell";
import { useIsMobile } from "./useIsMobile";
import Onboarding from "./Onboarding";
import { listenAuth, getUserProfile, updateUserProfile, logOut, ensurePublicProfile, handleAuthRedirect } from "./firebase";
import { setDarkTheme, useTheme } from "./theme";

// Google sign-in users with empty school have incomplete profiles
function needsOnboarding(profile) {
  if (!profile) return false;
  // If user already completed onboarding (localStorage flag), don't show again
  if (profile.uid && localStorage.getItem(`waraq_onboarded_${profile.uid}`) === "true") return false;
  return !profile.school || profile.school === "";
}

const fallbackProfile = (fb) => ({
  uid: fb.uid,
  email: fb.email,
  name: "Student",
  school: "",
  board: "BSEK",
  grade: "9",
  stream: "none",
});

// Reset the dashboard-only dark theme to LIGHT before any non-dashboard screen.
const forceLightTheme = () => {
  setDarkTheme(false);
  document.documentElement.classList.remove("dark-mode");
  document.body.classList.remove("dark-mode");
};

/**
 * Fetch a user profile, retrying on transient errors / the signup write race
 * (onAuthStateChanged can fire before setDoc finishes).
 * Resolves with the profile, or null when a read SUCCEEDED but the doc is
 * missing. REJECTS only when every attempt errored — callers must be able to
 * tell "no profile yet" apart from "couldn't reach Firestore", otherwise an
 * existing user on a flaky network gets dumped into the onboarding form.
 */
async function fetchProfileWithRetry(uid, attempts = 3) {
  let readOkWithoutDoc = false;
  let lastErr = null;
  for (let i = 0; i < attempts; i++) {
    try {
      const profile = await getUserProfile(uid);
      if (profile) return profile;
      readOkWithoutDoc = true; // read worked, doc absent (signup write race / new user)
    } catch (err) {
      lastErr = lastErr || err;
    }
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 600));
  }
  if (readOkWithoutDoc) return null;
  throw lastErr || new Error("Profile fetch failed");
}

export default function App() {
  const [screen, setScreen] = useState("loading"); // loading | landing | auth | dashboard | onboarding
  const [authMode, setAuthMode] = useState("signup");
  const [user, setUser] = useState(null);
  const [authNotice, setAuthNotice] = useState(""); // non-fatal auth errors (e.g. failed Google redirect)
  const expectedUidRef = useRef(null);
  const profileLoadRef = useRef(null); // { uid, promise } — real Firestore profile load
  const mobile = useIsMobile();

  // Handle redirect sign-in result (Google fallback flow). Must NOT be
  // silently swallowed — a failed redirect used to drop users on the landing
  // page with no session and no explanation.
  useEffect(() => {
    handleAuthRedirect().catch((err) => {
      const code = err?.code || "";
      if (code.includes("redirect-cancelled-by-user") || code.includes("popup-closed-by-user")) return;
      setAuthNotice(
        "Google sign-in didn't finish" + (code ? ` (${code})` : "") + ". Check your connection and try again."
      );
    });
  }, []);

  // Loads the REAL Firestore profile for a signed-in user, updates `user`, and
  // resolves to { ok, profile } so navigation can WAIT for it. On hard failure
  // the ref is cleared so the next attempt refetches.
  const beginProfileLoad = useCallback((uid, fbUser) => {
    const promise = fetchProfileWithRetry(uid, 3).then(
      (profile) => {
        if (expectedUidRef.current === uid) {
          const fresh = profile ? { ...profile, uid } : fallbackProfile(fbUser);
          setUser((prev) => {
            // Preserve locally-saved onboarding data if Firestore is stale
            if (prev && prev.uid === uid && prev.school && !fresh.school) {
              return { ...fresh, school: prev.school, board: prev.board, grade: prev.grade, stream: prev.stream, name: prev.name };
            }
            return fresh;
          });
          if (profile) ensurePublicProfile(uid, profile).catch(() => {});
        }
        return { ok: true, profile };
      },
      (err) => {
        console.error("[WARAQ] Profile load failed:", err);
        if (profileLoadRef.current && profileLoadRef.current.uid === uid) profileLoadRef.current = null;
        return { ok: false };
      }
    );
    profileLoadRef.current = { uid, promise };
    return profileLoadRef.current;
  }, []);

  // Persist auth — stay logged in across refreshes.
  // onAuthStateChanged is the single source of truth for navigation.
  useEffect(() => {
    const unsub = listenAuth((firebaseUser) => {
      if (!firebaseUser) {
        expectedUidRef.current = null;
        profileLoadRef.current = null;
        setUser(null);
        forceLightTheme();
        setScreen("landing");
        return;
      }
      const uid = firebaseUser.uid;
      expectedUidRef.current = uid;
      setAuthNotice("");
      setUser(fallbackProfile(firebaseUser));
      // Always land on the main page after login — user clicks "Go to Dashboard"
      forceLightTheme();
      setScreen("landing");
      // One profile load per uid; goToDashboard awaits it so the onboarding
      // decision is made from the REAL profile — never from the school:""
      // fallback, which used to trap existing users in the onboarding form.
      if (!profileLoadRef.current || profileLoadRef.current.uid !== uid) {
        beginProfileLoad(uid, firebaseUser);
      }
    });
    return unsub;
  }, [beginProfileLoad]);

  // W3: watchdog — never sit on "loading" forever if auth events stall.
  useEffect(() => {
    if (screen !== "loading") return;
    const t = setTimeout(() => {
      setScreen((s) => (s === "loading" ? "landing" : s));
    }, 8000);
    return () => clearTimeout(t);
  }, [screen]);

  // Dashboard can leave the page with a dark theme active. Landing/auth/onboarding
  // must ALWAYS be light. useTheme() subscribes this component to theme flips, so
  // when forceLightTheme() changes the (in-place mutated) T tokens the tree
  // re-renders — no manual force-render tick needed.
  useTheme();
  useLayoutEffect(() => {
    if (screen === "landing" || screen === "auth" || screen === "onboarding") {
      forceLightTheme();
    }
  }, [screen]);

  const goToSignUp = () => { forceLightTheme(); setAuthMode("signup"); setScreen("auth"); };
  const goToSignIn = () => { forceLightTheme(); setAuthMode("signin"); setScreen("auth"); };
  // User clicks "Go to Dashboard" on Landing page. WAITS for the real profile
  // before deciding — deciding from the fallback profile (school: "") used to
  // dump existing users into the "Complete your profile" form when they
  // clicked early or the profile fetch had failed.
  const goToDashboard = async () => {
    if (!user) return;
    setScreen("loading");
    let entry = profileLoadRef.current;
    if (!entry || entry.uid !== user.uid) entry = beginProfileLoad(user.uid, user);
    const res = await entry.promise;
    if (!res.ok) {
      setAuthNotice("Couldn't load your profile. Check your connection and try again.");
      setScreen("landing");
      return;
    }
    setAuthNotice("");
    const basis = res.profile ? { ...res.profile, uid: res.profile.uid || user.uid } : user;
    setScreen(needsOnboarding(basis) ? "onboarding" : "dashboard");
  };
  // NOTE: We do NOT optimistically set screen to "dashboard" here.
  // The onAuthStateChanged listener above is the single source of truth.
  // After signUp/signIn, Firebase fires the listener which fetches the
  // Firestore profile and transitions to dashboard. This prevents:
  //   - Flashing dashboard before profile loads
  //   - Showing dashboard for a deleted/banned user
  //   - Race conditions between form submit and auth state
  // Navigation is owned by the auth listener (which always lands on the
  // landing page). Setting screen here used to RACE that listener and could
  // pin the app on "loading" until the 8s watchdog fired — never navigate
  // from this handler.
  const handleAuthSubmit = async (profile) => {
    // Idempotent persistence of the details the form collected (email signup
    // already wrote them in signUp — this is a safety net only).
    if (profile && profile.uid && profile.board) {
      try {
        await updateUserProfile(profile.uid, {
          school: profile.school || "",
          board: profile.board,
          grade: profile.grade,
          stream: profile.stream,
        });
      } catch { /* listener still drives navigation; profile refreshes on fetch */ }
    }
  };

  const handleLogout = async () => {
    forceLightTheme();
    try { await logOut(); } catch { /* ignore */ }
    // listenAuth will fire and set screen to "landing"
  };

  const handleOnboarding = async (profile) => {
    forceLightTheme();
    // Do NOT swallow write failures: flagging the device "onboarded" while
    // Firestore still has no school makes the form reappear (with the data
    // lost) on every other device — exactly the reported bug. Let it throw so
    // Onboarding shows a retryable error instead of pretending it saved.
    await updateUserProfile(profile.uid, {
      name: profile.name,
      school: profile.school,
      board: profile.board,
      grade: profile.grade,
      stream: profile.stream,
    });
    // Only after the write actually succeeded, mark this device onboarded.
    localStorage.setItem(`waraq_onboarded_${profile.uid}`, "true");
    setUser((prev) => ({ ...prev, ...profile }));
    setScreen("dashboard");
  };

  const switchAuthMode = () => setAuthMode((m) => (m === "signup" ? "signin" : "signup"));

  let view;
  if (screen === "loading") view = <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui" }}><div style={{ fontSize: 14, color: "#6B7280" }}>Loading...</div></div>;
  else if (screen === "auth") view = <Auth mode={authMode} onBack={() => setScreen("landing")} onSubmit={handleAuthSubmit} onSwitchMode={switchAuthMode} />;
  else if (screen === "onboarding" && user) view = <Onboarding user={user} onSubmit={handleOnboarding} />;
  else if (screen === "dashboard" && user) {
    const shellProps = { user, onLogout: handleLogout, onGoHome: () => { forceLightTheme(); setScreen("landing"); }, onUserUpdate: (p) => setUser((prev) => ({ ...prev, ...p })) };
    view = mobile ? <MobileAppShell {...shellProps} /> : <Dashboard {...shellProps} />;
  } else view = <Landing user={user} onGetStarted={goToSignUp} onSignIn={goToSignIn} onDashboard={goToDashboard} />;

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
    </>
  );
}