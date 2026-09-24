// src/Onboarding.jsx — Profile completion for Google sign-in users
import { useState } from "react";
import { T, STREAMS, btnPrimary } from "./theme";

function Field({ label, value, onChange, type = "text", error, maxLength }) {
  return (
    <div style={{ marginBottom: 14 }}>
      <input
        type={type}
        placeholder={label}
        value={value}
        maxLength={maxLength}
        onChange={(e) => onChange(e.target.value)}
        style={{
          width: "100%",
          padding: "11px 14px",
          borderRadius: 10,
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
      onClick={onClick}
      style={{
        flex: 1,
        padding: "9px 0",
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

export default function Onboarding({ user, onSubmit }) {
  const [name, setName] = useState(user?.name === "Student" ? "" : user?.name || "");
  // Prefill from any profile data we already have so a re-shown form (partial
  // profile / stale Firestore) never makes the user retype what we know.
  const [school, setSchool] = useState(user?.school || "");
  const [board, setBoard] = useState(user?.board === "BIEK" ? "BIEK" : "BSEK");
  const [grade, setGrade] = useState(["9", "10", "11", "12"].includes(user?.grade) ? user.grade : "9");
  const [stream, setStream] = useState(user?.stream && user.stream !== "none" ? user.stream : "");
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const needsStream = grade === "11" || grade === "12";

  const handleSubmit = async () => {
    const e = {};
    if (!name.trim()) e.name = "Enter your name";
    else if (name.trim().length > 100) e.name = "Name must be under 100 characters";
    if (!school.trim()) e.school = "Enter your school or college name";
    else if (school.trim().length > 200) e.school = "School name must be under 200 characters";
    if (needsStream && !stream) e.stream = "Choose a stream";
    setErrors(e);
    if (Object.keys(e).length > 0) return;

    setLoading(true);
    try {
      await onSubmit({
        uid: user.uid,
        name: name.trim(),
        email: user.email,
        school: school.trim(),
        board,
        grade,
        stream: needsStream ? stream : "none",
      });
    } catch {
      // Surface save failures — silently proceeding lost the data and made the
      // form reappear on the user's other devices.
      setErrors({ general: "Couldn't save your profile. Check your connection and try again." });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: T.bg, display: "flex", padding: 24, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ width: "100%", maxWidth: 400, margin: "auto", background: T.card, border: `1px solid ${T.border}`, borderRadius: 16, padding: 32 }}>
        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: 24 }}>
          <img src="/logo.svg" alt="WARAQ" style={{ height: 40, width: "auto", display: "block", margin: "0 auto 12px" }} />
          <div style={{ fontSize: 18, fontWeight: 700, color: T.text }}>Complete your profile</div>
          <div style={{ fontSize: 13, color: T.sub, marginTop: 4 }}>We need a few details to personalize your experience</div>
        </div>

        {errors.general && (
          <div style={{ padding: "10px 12px", borderRadius: 8, background: "#FEF0EE", border: `1px solid ${T.danger}`, fontSize: 12.5, color: T.danger, marginBottom: 14 }}>
            {errors.general}
          </div>
        )}

        {/* Name */}
        <Field label="Your name" value={name} onChange={setName} error={errors.name} maxLength={100} />

        {/* School / College */}
        <Field label="School or college name" value={school} onChange={setSchool} error={errors.school} maxLength={200} />

        {/* Board */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: T.sub, marginBottom: 6 }}>Board</div>
          <div style={{ display: "flex", gap: 8 }}>
            <Pill label="BSEK" active={board === "BSEK"} onClick={() => setBoard("BSEK")} />
            <Pill label="BIEK" active={board === "BIEK"} onClick={() => setBoard("BIEK")} />
          </div>
        </div>

        {/* Grade */}
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 12, color: T.sub, marginBottom: 6 }}>Class</div>
          <div style={{ display: "flex", gap: 6 }}>
            {["9", "10", "11", "12"].map((g) => (
              <Pill key={g} label={`${g}th`} active={grade === g} onClick={() => { setGrade(g); setStream(""); }} />
            ))}
          </div>
        </div>

        {/* Stream (only for 11/12) */}
        {needsStream && (
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, color: T.sub, marginBottom: 6 }}>Stream</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {STREAMS.map((s) => (
                <button
                  key={s}
                  onClick={() => setStream(s)}
                  style={{
                    textAlign: "left",
                    padding: "10px 14px",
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

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={loading}
          style={{
            ...btnPrimary,
            width: "100%",
            padding: "12px 0",
            fontSize: 14,
            marginTop: 8,
            opacity: loading ? 0.6 : 1,
            cursor: loading ? "not-allowed" : "pointer",
          }}
        >
          {loading ? "Saving..." : "Get Started"}
        </button>
      </div>
    </div>
  );
}
