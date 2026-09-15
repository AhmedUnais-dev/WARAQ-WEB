import { useState, useEffect, useLayoutEffect, useRef } from "react";
import Landing from "./Landing";
import Auth from "./Auth";
import Dashboard from "./Dashboard";
import Onboarding from "./Onboarding";
import { listenAuth, getUserProfile, updateUserProfile, logOut, ensurePublicProfile, handleAuthRedirect } from "./firebase";
import { setDarkTheme } from "./theme";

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
  const expectedUidRef = useRef(null);
  const skipOnboardingRef = useRef(false); // set when Google user already completed profile via Auth overlay

  // Handle redirect sign-in result (mobile Google auth)
  useEffect(() => {
    handleAuthRedirect().catch(() => {});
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
  // must ALWAYS be light, so re-force it synchronously (before paint) and tick so
  // those screens re-render with the LIGHT tokens (T is mutated in place).
  const [, forceRender] = useState(0);
  useLayoutEffect(() => {
    if (screen === "landing" || screen === "auth" || screen === "onboarding") {
      forceLightTheme();
      forceRender((t) => t + 1);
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
      // Mark that Google user completed profile via Auth overlay — skip onboarding
      skipOnboardingRef.current = true;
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
      // Persist onboarded flag so auth listener doesn't reset it
      localStorage.setItem(`waraq_onboarded_${profile.uid}`, "true");
      setUser((prev) => ({ ...prev, ...profile }));
      setScreen("dashboard");
    } catch {
      localStorage.setItem(`waraq_onboarded_${profile.uid}`, "true");
      setUser((prev) => ({ ...prev, ...profile }));
      setScreen("dashboard");
    }
  };

  if (screen === "loading") return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui" }}><div style={{ fontSize: 14, color: "#6B7280" }}>Loading...</div></div>;
  if (screen === "auth") return <Auth mode={authMode} onBack={() => setScreen("landing")} onSubmit={handleAuthSubmit} />;
  if (screen === "onboarding" && user) return <Onboarding user={user} onSubmit={handleOnboarding} />;
  if (screen === "dashboard" && user) return <Dashboard user={user} onLogout={handleLogout} onGoHome={() => { forceLightTheme(); setScreen("landing"); }} onUserUpdate={(p) => setUser((prev) => ({ ...prev, ...p }))} />;
  return <Landing user={user} onGetStarted={goToSignUp} onSignIn={goToSignIn} onDashboard={goToDashboard} />;
}