// src/Auth.jsx
import { useState } from "react";
import { T, G, STREAMS, btnPrimary } from "./theme";

function Field({ label, value, onChange, type = "text", error }) {
  return (
    <div style={{ marginBottom: 12 }}>
      <input
        type={type}
        placeholder={label}
        value={value}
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

export default function Auth({ mode, onBack, onSubmit }) {
  const isSignUp = mode === "signup";

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pass, setPass] = useState("");
  const [school, setSchool] = useState("");
  const [board, setBoard] = useState("BSEK");
  const [grade, setGrade] = useState("9");
  const [stream, setStream] = useState("");
  const [errors, setErrors] = useState({});

  const needsStream = isSignUp && (grade === "11" || grade === "12");

  const handleSubmit = () => {
    const e = {};
    if (isSignUp && !name.trim()) e.name = "Enter your full name";
    if (!email.trim()) e.email = "Enter your email";
    if (!pass.trim()) e.pass = "Enter a password";
    if (isSignUp && !school.trim()) e.school = "Enter your school name";
    if (needsStream && !stream) e.stream = "Choose a stream";
    setErrors(e);
    if (Object.keys(e).length === 0) {
      onSubmit({
        name: name || "Student",
        email,
        school: school || "Independent",
        board,
        grade,
        stream: needsStream ? stream : "none",
      });
    }
  };

  return (
    <div style={{ minHeight: "100vh", background: T.bg, display: "flex", alignItems: "center", justifyContent: "center", padding: 24, fontFamily: "system-ui, -apple-system, sans-serif" }}>
      <div style={{ width: 360, background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 28 }}>
        <div style={{ textAlign: "center", marginBottom: 20 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: G, display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF", fontWeight: 700, fontSize: 16, margin: "0 auto 10px" }}>W</div>
          <div style={{ fontSize: 16, fontWeight: 700, color: T.text }}>{isSignUp ? "Create your account" : "Welcome back"}</div>
          <div style={{ fontSize: 12, color: T.sub, marginTop: 2 }}>WARAQ · Sindh Board Prep</div>
        </div>

        {isSignUp && <Field label="Full name" value={name} onChange={setName} error={errors.name} />}
        <Field label="name@example.com" value={email} onChange={setEmail} type="email" error={errors.email} />
        <Field label="Password" value={pass} onChange={setPass} type="password" error={errors.pass} />

        {isSignUp && (
          <>
            <Field label="School name" value={school} onChange={setSchool} error={errors.school} />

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

        <button onClick={handleSubmit} style={{ ...btnPrimary, width: "100%", padding: "12px 0", fontSize: 14, marginTop: 4 }}>
          {isSignUp ? "Create account" : "Sign in"}
        </button>

        <div onClick={onBack} style={{ textAlign: "center", fontSize: 12, color: T.sub, marginTop: 14, cursor: "pointer" }}>
          ← Back to home
        </div>
      </div>
    </div>
  );
}