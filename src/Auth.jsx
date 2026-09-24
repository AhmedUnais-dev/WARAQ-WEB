// src/Auth.jsx — Sign up / Sign in with Firebase Auth
import { useEffect, useRef, useState } from "react";
import { T, STREAMS, btnPrimary } from "./theme";
import { signUp, signIn, signInWithGoogle } from "./firebase";
import PrivacyPolicy from "./PrivacyPolicy";

function Field({ label, value, onChange, type = "text", error, maxLength }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <input
        type={type}
        placeholder={label}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: "100%",
          padding: "10px 12px",
          borderRadius: 8,
          border: `1px solid ${error ? T.danger : T.border}`,
          fontSize: 14,
          outline: "none",
          boxSizing: "border-box",
          color: T.text,
          background: "#FFFFFF",
        }}
      />
      {error && <div style={{ fontSize: 12, color: T.danger, marginTop: 4 }}>{error}</div>}
    </div>
  );
}

function Pill({ label, active, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        flex: 1,
        padding: "8px 0",
        borderRadius: 8,
        border: `1px solid ${active ? T.primary : T.border}`,
        background: active ? "#EEF0FF" : "#FFFFFF",
        color: active ? T.primary : T.sub,
        fontSize: 13,
        fontWeight: 500,
        cursor: "pointer",
      }}
    >
      {label}
    </button>
  );
}

export default function Auth({ mode, onBack, onSubmit, onSwitchMode }) {
  const [showPrivacy, setShowPrivacy] = useState(false);
  const isSignUp = mode === "signup";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [school, setSchool] = useState("");
  const [board, setBoard] = useState("BSEK");
  const [grade, setGrade] = useState("9");
  const [stream, setStream] = useState("");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [authError, setAuthError] = useState("");
  const [googleUser, setGoogleUser] = useState(null); // Google sign-in pending profile completion

  // Watchdog: on the mobile redirect flow the page reloads after Google, but if
  // the user goes back (or the browser restores the tab) googleLoading can stay
  // true forever and lock both buttons. Force-clear it so the form is usable again.
  const googleTimer = useRef(null);
  useEffect(() => {
    return () => clearTimeout(googleTimer.current);
  }, []);

  const needsStream = isSignUp && (grade === "11" || grade === "12");

  const handleSubmit = async () => {
    const e = {};
    if (isSignUp && !name.trim()) e.name = "Enter your full name";
    else if (isSignUp && name.trim().length > 100) e.name = "Name must be under 100 characters";
    if (!email.trim()) e.email = "Enter your email";
    else if (email.trim().length > 254) e.email = "Email must be under 254 characters";
    if (!pass.trim()) e.pass = "Enter a password";
    if (pass.length < 8) e.pass = "Password must be at least 8 characters";
    if (isSignUp && !school.trim()) e.school = "Enter your school name";
    else if (isSignUp && school.trim().length > 200) e.school = "School name must be under 200 characters";
    if (needsStream && !stream) e.stream = "Choose a stream";
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setLoading(true);
    setAuthError("");

    try {
      if (isSignUp) {
        const user = await signUp(email, pass, {
          name: name.trim(),
          email: email.trim(),
          school: school.trim() || "Independent",
          board,
          grade,
          stream: needsStream ? stream : "none",
        });
        onSubmit({
          uid: user.uid,
          name: name.trim(),
          email: email.trim(),
          school: school.trim() || "Independent",
          board,
          grade,
          stream: needsStream ? stream : "none",
        });
      } else {
        const user = await signIn(email, pass);
        onSubmit({ uid: user.uid, email: user.email });
      }
    } catch (err) {
      const code = err.code || "";
      if (isSignUp) {
        // Sign-up: show specific errors (user needs to know what went wrong)
        if (code.includes("email-already-in-use")) setAuthError("This email is already registered. Try signing in.");
        else if (code.includes("invalid-email")) setAuthError("Invalid email address.");
        else if (code.includes("weak-password")) setAuthError("Password must be at least 8 characters.");
        else if (code.includes("too-many-requests")) setAuthError("Too many attempts. Try again later.");
        else setAuthError("Something went wrong. Please try again.");
      } else {
        // Sign-in: generic error to prevent account enumeration
        if (code.includes("too-many-requests")) setAuthError("Too many attempts. Try again later.");
        else setAuthError("Invalid email or password.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: T.bg, display: "flex", padding: 24, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 360, margin: "auto", background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 28, touchAction: "manipulation" }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <img src="/logo.svg" alt="WARAQ" style={{ height: 34, width: "auto", display: "block", margin: "0 auto 10px" }} />
          <div style={{ fontSize: 16, fontWeight: 700, color: T.text }}>{isSignUp ? "Create your account" : "Welcome back"}</div>
          <div style={{ fontSize: 12, color: T.sub, marginTop: 2 }}>Sindh Board Prep</div>
        </div>

        {authError && (
          <div style={{ padding: "10px 12px", borderRadius: 8, background: "#FEF0EE", border: `1px solid ${T.danger}`, fontSize: 12.5, color: T.danger, marginBottom: 14 }}>
            {authError}
          </div>
        )}

        {/* Email/password only — Google stays outside so mobile taps cannot submit this form. */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!loading) handleSubmit();
          }}
          noValidate
        >
          {isSignUp && <Field label="Full name" value={name} onChange={setName} error={errors.name} maxLength={100} />}
          <Field label="name@example.com" value={email} onChange={setEmail} type="email" error={errors.email} />
          <Field label="Password" value={pass} onChange={setPass} type="password" error={errors.pass} />

          {isSignUp && (
            <>
              <Field label="School name" value={school} onChange={setSchool} error={errors.school} maxLength={200} />

              <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
                <Pill label="BSEK" active={board === "BSEK"} onClick={() => setBoard("BSEK")} />
                <Pill label="BIEK" active={board === "BIEK"} onClick={() => setBoard("BIEK")} />
              </div>

              <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
                {["9", "10", "11", "12"].map((g) => (
                  <Pill key={g} label={`${g}th`} active={grade === g} onClick={() => setGrade(g)} />
                ))}
              </div>

              {needsStream && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 12, color: T.sub, marginBottom: 6 }}>Stream</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {STREAMS.map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setStream(s)}
                        style={{
                          textAlign: "left",
                          padding: "10px 12px",
                          borderRadius: 8,
                          border: `1px solid ${stream === s ? T.primary : T.border}`,
                          background: stream === s ? "#EEF0FF" : "#FFFFFF",
                          color: stream === s ? T.primary : T.text,
                          fontSize: 13,
                          fontWeight: 500,
                          cursor: "pointer",
                        }}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                  {errors.stream && <div style={{ fontSize: 12, color: T.danger, marginTop: 4 }}>{errors.stream}</div>}
                </div>
              )}
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              ...btnPrimary,
              width: "100%",
              minHeight: 46,
              padding: "12px 0",
              fontSize: 14,
              marginTop: 4,
              position: "relative",
              zIndex: 0,
              opacity: loading ? 0.6 : 1,
              cursor: loading ? "not-allowed" : "pointer",
              touchAction: "manipulation",
              userSelect: "none",
              WebkitTapHighlightColor: "transparent",
            }}
          >
            {loading ? "Please wait..." : isSignUp ? "Create account" : "Sign in"}
          </button>
        </form>

        <div style={{ fontSize: 11, color: T.muted, textAlign: "center", marginTop: 10, lineHeight: 1.5 }}>
          By continuing, you agree to our <span style={{ color: T.primary, cursor: "pointer", fontWeight: 600 }} onClick={() => setShowPrivacy(true)}>Privacy Policy</span>
        </div>

        {/* Divider */}
        <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "16px 0" }}>
          <div style={{ flex: 1, height: 1, background: T.border }} />
          <div style={{ fontSize: 11, color: T.muted }}>or</div>
          <div style={{ flex: 1, height: 1, background: T.border }} />
        </div>

        {/* Google Sign-In — outside the form; own loading so Create account does not "submit". */}
        <button
          type="button"
          disabled={googleLoading}
          onClick={async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (googleLoading) return;
            setGoogleLoading(true);
            setAuthError("");
            clearTimeout(googleTimer.current);
            googleTimer.current = setTimeout(() => setGoogleLoading(false), 15000);
            try {
              const user = await signInWithGoogle();
              if (user) setGoogleUser(user);
              // On mobile redirect flow, user is null — page will reload
            } catch (err) {
              const code = err.code || "";
              if (code.includes("popup-closed-by-user")) setAuthError("");
              else if (code.includes("network-request-failed")) setAuthError("Network error. Check your connection.");
              else if (code.includes("unauthorized-domain")) {
                const origin = err.customData?.origin || err.message || "";
                setAuthError("Sign-in blocked for this domain: " + origin + ". Add it to Firebase Auth > Authorized domains.");
              }
              else if (!code && err.message) setAuthError(err.message);
              else setAuthError("Google sign-in failed. Please try again." + (code ? " (" + code + ")" : ""));
            } finally {
              clearTimeout(googleTimer.current);
              setGoogleLoading(false);
            }
          }}
          style={{
            width: "100%",
            minHeight: 46,
            padding: "12px 0",
            borderRadius: 8,
            border: `1px solid ${T.border}`,
            background: "#FFFFFF",
            color: T.text,
            fontSize: 13,
            fontWeight: 600,
            cursor: googleLoading ? "not-allowed" : "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            marginTop: 6,
            position: "relative",
            zIndex: 2,
            isolation: "isolate",
            opacity: googleLoading ? 0.7 : 1,
            touchAction: "manipulation",
            userSelect: "none",
            WebkitTapHighlightColor: "transparent",
          }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24">
            <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
            <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
            <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
            <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
          </svg>
          {googleLoading ? "Redirecting to Google..." : "Continue with Google"}
        </button>

        {isSignUp && (
          <div style={{ textAlign: "center", marginTop: 20, fontSize: 12, color: T.sub, padding: "9px 0", userSelect: "none", touchAction: "manipulation" }}>
            Already have an account?{" "}
            <span onClick={() => { setAuthError(""); setErrors({}); onSwitchMode?.(); }} style={{ color: T.primary, fontWeight: 600, cursor: "pointer", padding: "6px 2px" }}>
              Sign in
            </span>
          </div>
        )}
        {!isSignUp && (
          <div style={{ textAlign: "center", marginTop: 20, fontSize: 12, color: T.sub, padding: "9px 0", userSelect: "none", touchAction: "manipulation" }}>
            Don't have an account?{" "}
            <span onClick={() => { setAuthError(""); setErrors({}); onSwitchMode?.(); }} style={{ color: T.primary, fontWeight: 600, cursor: "pointer", padding: "6px 2px" }}>
              Create one
            </span>
          </div>
        )}

        <div onClick={onBack} style={{ textAlign: "center", fontSize: 12, color: T.sub, marginTop: 16, cursor: "pointer", padding: "9px 0", userSelect: "none", touchAction: "manipulation" }}>
          ← Back to home
        </div>
      </div>

      {/* Google profile completion overlay */}
      {googleUser && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 100, padding: 24 }}>
          <div style={{ width: "100%", maxWidth: 380, background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 28 }}>
            <div style={{ textAlign: "center", marginBottom: 20 }}>
              <div style={{ fontSize: 16, fontWeight: 700, color: T.text }}>Complete your profile</div>
              <div style={{ fontSize: 12, color: T.sub, marginTop: 4 }}>We need a few details for the leaderboard</div>
            </div>
            <Field label="School name" value={school} onChange={setSchool} error={errors.school} maxLength={200} />
            <div style={{ display: "flex", gap: 8, marginBottom: 12 }}>
              <Pill label="BSEK" active={board === "BSEK"} onClick={() => setBoard("BSEK")} />
              <Pill label="BIEK" active={board === "BIEK"} onClick={() => setBoard("BIEK")} />
            </div>
            <div style={{ display: "flex", gap: 6, marginBottom: 12 }}>
              {["9", "10", "11", "12"].map((g) => (
                <Pill key={g} label={`${g}th`} active={grade === g} onClick={() => setGrade(g)} />
              ))}
            </div>
            {needsStream && (
              <div style={{ marginBottom: 12 }}>
                <div style={{ fontSize: 12, color: T.sub, marginBottom: 6 }}>Stream</div>
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  {STREAMS.map((s) => (
                    <button key={s} type="button" onClick={() => setStream(s)}
                      style={{ textAlign: "left", padding: "10px 12px", borderRadius: 8, border: `1px solid ${stream === s ? T.primary : T.border}`, background: stream === s ? "#EEF0FF" : "#FFFFFF", color: stream === s ? T.primary : T.text, fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {errors.school && <div style={{ fontSize: 12, color: T.danger, marginBottom: 8 }}>{errors.school}</div>}
            <button type="button" onClick={() => {
              if (!school.trim()) { setErrors({ school: "Enter your school name" }); return; }
              onSubmit({
                uid: googleUser.uid,
                name: googleUser.displayName || "Student",
                email: googleUser.email,
                school: school.trim() || "Independent",
                board,
                grade,
                stream: needsStream ? stream : "none",
              });
            }} style={{ ...btnPrimary, width: "100%", padding: "12px 0", fontSize: 14 }}>
              Continue
            </button>
          </div>
        </div>
      )}
      {showPrivacy && <PrivacyPolicy onClose={() => setShowPrivacy(false)} />}
    </div>
  );
}