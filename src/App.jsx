import { useState, useEffect, useRef } from "react";
import Landing from "./Landing";
import Auth from "./Auth";
import Dashboard from "./Dashboard";
import { listenAuth, getUserProfile, updateUserProfile, logOut, ensurePublicProfile, handleAuthRedirect } from "./firebase";

const fallbackProfile = (fb) => ({
  uid: fb.uid,
  email: fb.email,
  name: "Student",
  school: "",
  board: "BSEK",
  grade: "9",
  stream: "none",
});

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
  const [screen, setScreen] = useState("loading"); // loading | landing | auth | dashboard
  const [authMode, setAuthMode] = useState("signup");
  const [user, setUser] = useState(null);
  const expectedUidRef = useRef(null);

  // Persist auth — stay logged in across refreshes.
  // onAuthStateChanged is the single source of truth for navigation.
  useEffect(() => {
    const unsub = listenAuth((firebaseUser) => {
      if (!firebaseUser) {
        // Signed out — drop any in-flight profile fetch from a previous owner
        // so a stale resolve can never resurrect the old user (W1).
        expectedUidRef.current = null;
        setUser(null);
        setScreen("landing");
        return;
      }
      const uid = firebaseUser.uid;
      expectedUidRef.current = uid;
      // Optimistically show a minimal profile (zeros only) so the UI never
      // hangs on the profile fetch (W5: no fabricated stats).
      setUser(fallbackProfile(firebaseUser));
      setScreen("dashboard");
      fetchProfileWithRetry(uid, 3).then((profile) => {
        // Stale guard: uid must still be the signed-in user (covers logout/
        // account-switch races during the await).
        if (expectedUidRef.current !== uid) return;
        setUser(profile ? { ...profile, uid } : fallbackProfile(firebaseUser));
        if (profile) ensurePublicProfile(uid, profile).catch(() => {});
      });
    });
    return unsub;
  }, []);

  // Finish a Google redirect sign-in on mount: getRedirectResult resolves the
  // returning user and creates their first-login profile. The auth listener
  // above then transitions to dashboard once the profile exists.
  useEffect(() => {
    handleAuthRedirect().catch(() => {});
  }, []);

  // W3: watchdog — never sit on "loading" forever if auth events stall.
  useEffect(() => {
    if (screen !== "loading") return;
    const t = setTimeout(() => {
      setScreen((s) => (s === "loading" ? "landing" : s));
    }, 8000);
    return () => clearTimeout(t);
  }, [screen]);

  const goToSignUp = () => { setAuthMode("signup"); setScreen("auth"); };
  const goToSignIn = () => { setAuthMode("signin"); setScreen("auth"); };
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
    try { await logOut(); } catch { /* ignore */ }
    // listenAuth will fire and set screen to "landing"
  };

  if (screen === "loading") return <div style={{ minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center", fontFamily: "system-ui" }}><div style={{ fontSize: 14, color: "#6B7280" }}>Loading...</div></div>;
  if (screen === "auth") return <Auth mode={authMode} onBack={() => setScreen("landing")} onSubmit={handleAuthSubmit} />;
  if (screen === "dashboard" && user) return <Dashboard user={user} onLogout={handleLogout} onGoHome={() => setScreen("landing")} />;
  return <Landing user={user} onGetStarted={goToSignUp} onSignIn={goToSignIn} onDashboard={() => setScreen("dashboard")} />;
}