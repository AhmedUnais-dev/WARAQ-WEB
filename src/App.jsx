import { useState, useEffect, useLayoutEffect, useRef } from "react";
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
 */
async function fetchProfileWithRetry(uid, attempts = 3) {
  for (let i = 0; i < attempts; i++) {
    try {
      const profile = await getUserProfile(uid);
      if (profile) return profile;
    } catch {
      /* transient network error — retry below */
    }
    if (i < attempts - 1) await new Promise((r) => setTimeout(r, 600));
  }
  return null;
}

export default function App() {
  const [screen, setScreen] = useState("loading"); // loading | landing | auth | dashboard | onboarding
  const [authMode, setAuthMode] = useState("signup");
  const [user, setUser] = useState(null);
  const [authNotice, setAuthNotice] = useState(""); // non-fatal auth errors (e.g. failed Google redirect)
  const expectedUidRef = useRef(null);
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

  // Persist auth — stay logged in across refreshes.
  // onAuthStateChanged is the single source of truth for navigation.
  useEffect(() => {
    const unsub = listenAuth((firebaseUser) => {
      if (!firebaseUser) {
        expectedUidRef.current = null;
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
      fetchProfileWithRetry(uid, 3).then((profile) => {
        if (expectedUidRef.current !== uid) return;
        const fresh = profile ? { ...profile, uid } : fallbackProfile(firebaseUser);
        setUser((prev) => {
          // Preserve locally-saved onboarding data if Firestore is stale
          if (prev && prev.uid === uid && prev.school && !fresh.school) {
            return { ...fresh, school: prev.school, board: prev.board, grade: prev.grade, stream: prev.stream, name: prev.name };
          }
          return fresh;
        });
        if (profile) ensurePublicProfile(uid, profile).catch(() => {});
      });
    });
    return unsub;
  }, []);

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
  // User clicks "Go to Dashboard" on Landing page
  const goToDashboard = () => {
    if (!user) return;
    if (needsOnboarding(user)) {
      setScreen("onboarding");
    } else {
      setScreen("dashboard");
    }
  };
  // NOTE: We do NOT optimistically set screen to "dashboard" here.
  // The onAuthStateChanged listener above is the single source of truth.
  // After signUp/signIn, Firebase fires the listener which fetches the
  // Firestore profile and transitions to dashboard. This prevents:
  //   - Flashing dashboard before profile loads
  //   - Showing dashboard for a deleted/banned user
  //   - Race conditions between form submit and auth state
  const handleAuthSubmit = async (profile) => {
    setScreen("loading"); /* listenAuth will fetch profile and transition to dashboard */
    // W4: Google "Complete your profile" overlay — persist the chosen details
    // instead of discarding them (the fabricated first-login doc is overwritten).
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
    try {
      await updateUserProfile(profile.uid, {
        name: profile.name,
        school: profile.school,
        board: profile.board,
        grade: profile.grade,
        stream: profile.stream,
      });
    } catch { /* onboarding still proceeds with local data */ }
    // Persist onboarded flag so auth listener doesn't reset it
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