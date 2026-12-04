// src/VerifyEmail.jsx — proof-of-address screen for password accounts.
//
// Firebase creates the account immediately and any well-formed address is
// accepted, so the address is only proven when the student opens the link we
// mailed them. Until then the app stays here (Google accounts skip this).
import { useState } from "react";
import { T } from "./theme";

export default function VerifyEmail({ email, onResend, onCheck, onLogout, onBack, onSkip }) {
  const [message, setMessage] = useState("");
  const [tone, setTone] = useState("info"); // info | ok | error
  const [busy, setBusy] = useState(""); // "" | resend | check

  const resend = async () => {
    if (busy) return;
    setBusy("resend");
    setMessage("");
    try {
      await onResend?.();
      setTone("ok");
      setMessage("Verification email sent. Check your inbox (and spam), then open the link.");
    } catch (err) {
      setTone("error");
      setMessage(err?.message || "Couldn't send the email. Try again in a moment.");
    } finally {
      setBusy("");
    }
  };

  const check = async () => {
    if (busy) return;
    setBusy("check");
    setMessage("");
    try {
      const verified = await onCheck?.();
      if (!verified) {
        setTone("info");
        setMessage("Not verified yet. Open the link in your inbox, then tap this again.");
      }
    } catch (err) {
      setTone("error");
      setMessage(err?.message || "Couldn't check your status. Try again.");
    } finally {
      setBusy("");
    }
  };

  const toneColor = tone === "error" ? T.danger : tone === "ok" ? "#12805C" : T.sub;

  return (
    <div style={{ minHeight: "100vh", background: T.bg, display: "flex", padding: 24, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 480, margin: "auto", background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 34 }}>
        <div style={{ textAlign: "center", marginBottom: 18 }}>
          <img src="/logo.svg" alt="WARAQ" style={{ height: 34, width: "auto", display: "block", margin: "0 auto 10px" }} />
          <div style={{ fontSize: 17, fontWeight: 700, color: T.text }}>Verify your email</div>
          <div style={{ fontSize: 12, color: T.sub, marginTop: 4 }}>
            We sent a link to <b style={{ color: T.text }}>{email || "your email"}</b>
          </div>
        </div>

        <p style={{ fontSize: 13, lineHeight: 1.55, color: T.sub, margin: "0 0 18px" }}>
          Open the link in that email to finish setting up your account. This proves the
          address is yours and unlocks the AI Tutor, MCQ practice and the Exam Coach.
        </p>

        {message && (
          <div style={{ padding: "10px 12px", borderRadius: 8, border: `1px solid ${tone === "error" ? T.danger : T.border}`, background: tone === "error" ? "#FEF0EE" : "#F5F6FA", fontSize: 12.5, color: toneColor, marginBottom: 14, lineHeight: 1.5 }}>
            {message}
          </div>
        )}

        <button
          type="button"
          onClick={check}
          disabled={!!busy}
          style={{
            width: "100%",
            minHeight: 48,
            borderRadius: 10,
            border: "none",
            background: T.primary,
            color: "#fff",
            fontSize: 14.5,
            fontWeight: 700,
            cursor: busy ? "not-allowed" : "pointer",
            opacity: busy ? 0.7 : 1,
          }}
        >
          {busy === "check" ? "Checking..." : "I've verified — continue"}
        </button>

        <button
          type="button"
          onClick={resend}
          disabled={!!busy}
          style={{
            width: "100%",
            minHeight: 46,
            marginTop: 10,
            borderRadius: 10,
            border: `1.5px solid ${T.border}`,
            background: "#fff",
            color: T.text,
            fontSize: 14,
            fontWeight: 600,
            cursor: busy ? "not-allowed" : "pointer",
            opacity: busy ? 0.7 : 1,
          }}
        >
          {busy === "resend" ? "Sending..." : "Resend the email"}
        </button>

        {/* Escape hatch on purpose: a broken mail relay must never lock a
            student out of an app they already have a password for. The AI
            features stay server-locked until the link is opened. */}
        <div
          onClick={onSkip}
          style={{ textAlign: "center", marginTop: 16, fontSize: 13, color: T.primary, fontWeight: 600, cursor: "pointer" }}
        >
          Continue without verifying
          <div style={{ fontSize: 11.5, fontWeight: 400, color: T.sub, marginTop: 3 }}>
            The AI Tutor, MCQ practice and Exam Coach stay locked until you do.
          </div>
        </div>

        <div style={{ textAlign: "center", marginTop: 16, fontSize: 12.5, color: T.sub }}>
          Wrong address?{" "}
          <span onClick={onBack} style={{ color: T.primary, fontWeight: 600, cursor: "pointer" }}>
            Use a different email
          </span>
        </div>

        <div onClick={onLogout} style={{ textAlign: "center", fontSize: 12, color: T.sub, marginTop: 14, cursor: "pointer" }}>
          Sign out
        </div>
      </div>
    </div>
  );
}
