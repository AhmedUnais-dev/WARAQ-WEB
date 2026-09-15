// src/Landing.jsx
import { useState } from "react";
import { T, G, btnPrimary, btnSecondary } from "./theme";
import PrivacyPolicy from "./PrivacyPolicy";
import "./Landing.css";

function Logo() {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
      <div style={{ width: 30, height: 30, borderRadius: 8, background: G, display: "flex", alignItems: "center", justifyContent: "center", color: "#FFFFFF", fontWeight: 700, fontSize: 14 }}>W</div>
      <div style={{ fontWeight: 700, fontSize: 16, color: T.text }}>WARAQ</div>
    </div>
  );
}


const FAQ_DATA = [
  { q: "Is WARAQ really free?", a: "Yes — 100% free. No credit card, no hidden fees. Everything from AI tutoring to past papers is free for all students." },
  { q: "Which boards are supported?", a: "WARAQ supports BSEK (Board of Secondary Education Karachi) and BIEK (Board of Intermediate Education Karachi) — the two main Sindh Board systems." },
  { q: "What grades can use it?", a: "Classes 9 through 12, covering all four streams: Pre-Engineering, Pre-Medical, Computer Science, and Commerce." },
  { q: "How does the AI Tutor work?", a: "It uses two AI models — Apex (deep reasoning) and Flare (fast responses). Ask any academic question and get a clear explanation in seconds." },
  { q: "Are past papers included?", a: "Yes. Official BSEK and BIEK past papers are organized by year and subject, so you can practice with real exam questions." },
  { q: "Does it work on mobile?", a: "Absolutely. WARAQ is fully responsive and works great on phones, tablets, and desktops." },
  { q: "How is my data stored?", a: "Your quiz history and progress are stored securely in Firebase. Chat history stays in your browser local storage. We never sell your data." },
  { q: "Can I switch between subjects?", a: "Yes! You can practice any subject for your grade and stream. The Weak Spot Radar even shows which subjects need more attention." },
];

function FaqSection() {
  const [openIndex, setOpenIndex] = useState(null);
  return (
    <div id="faq" className="landing-faq">
      <div className="landing-faq-title">Frequently Asked Questions</div>
      {FAQ_DATA.map((item, i) => (
        <div className="faq-item" key={i}>
          <div className="faq-question" onClick={() => setOpenIndex(openIndex === i ? null : i)}>
            {item.q}
            <svg className={"faq-chevron" + (openIndex === i ? " open" : "")} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M6 9l6 6 6-6" /></svg>
          </div>
          {openIndex === i && <div className="faq-answer">{item.a}</div>}
        </div>
      ))}
    </div>
  );
}

export default function Landing({ user, onGetStarted, onSignIn, onDashboard }) {
  const [showPrivacy, setShowPrivacy] = useState(false);
  return (
    <div style={{ background: T.bg, fontFamily: "system-ui, -apple-system, sans-serif", minHeight: "100vh" }}>
      {/* NAV */}
      <div className="landing-nav">
        <Logo />
        <div className="landing-nav-links">
          <div className="landing-nav-text">
            <a href="#features">Features</a>
            <a href="#about">About</a>
            <a href="#faq">FAQ</a>
          </div>
          <div className="landing-nav-btns">
            {user ? (
              <button onClick={onDashboard} style={btnPrimary}>Dashboard</button>
            ) : (
              <>
                <button onClick={onSignIn} style={btnSecondary}>Sign in</button>
                <button onClick={onGetStarted} style={btnPrimary}>Get started</button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* HERO */}
      <div className="landing-hero">
        <div style={{ display: "inline-block", background: "#EEF0FF", color: T.primary, fontSize: 12, fontWeight: 700, padding: "5px 12px", borderRadius: 20, marginBottom: 18 }}>MADE FOR PAKISTAN 🇵🇰</div>
        <div className="landing-hero-title">
          Pakistan's board exam prep, done right.
        </div>
        <div className="landing-hero-sub">
          Chapters ranked by exam frequency, an AI tutor that actually explains things, and a live leaderboard against students across Sindh — all in one place.
        </div>
        <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 24 }}>
          {user ? (
            <button onClick={onDashboard} style={{ ...btnPrimary, padding: "13px 24px", fontSize: 14 }}>Go to Dashboard →</button>
          ) : (
            <>
              <button onClick={onGetStarted} style={{ ...btnPrimary, padding: "13px 24px", fontSize: 14 }}>Get started free →</button>
            </>
          )}
        </div>
        <div style={{ display: "flex", gap: 20, justifyContent: "center", marginTop: 20, fontSize: 12, color: T.sub }}>
          <span>✓ Free, no card needed</span>
          <span>✓ BSEK & BIEK</span>
          <span>✓ Grades 9–12</span>
        </div>
      </div>

      {/* PREVIEW MOCK CARDS */}
      <div style={{ maxWidth: 900, margin: "20px auto 60px", display: "flex", justifyContent: "center" }}>
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 18, width: 300, transform: "rotate(-3deg)", marginRight: -24, zIndex: 1, boxShadow: "0 8px 24px rgba(21,24,33,0.06)" }}>
          <div style={{ fontSize: 11, color: T.sub, marginBottom: 6 }}>Leaderboard</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.text }}>#6 · 2,840 pts</div>
          <div style={{ height: 5, background: T.bg, borderRadius: 3, marginTop: 10 }}><div style={{ height: 5, width: "70%", background: T.primary, borderRadius: 3 }} /></div>
        </div>
        <div style={{ background: T.sidebar, borderRadius: 14, padding: 18, width: 300, zIndex: 2, color: "#fff", boxShadow: "0 12px 32px rgba(21,24,33,0.2)" }}>
          <div style={{ fontSize: 11, opacity: 0.65, marginBottom: 6 }}>AI Tutor</div>
          <div style={{ fontSize: 13, fontWeight: 600 }}>"Explain Newton's Second Law"</div>
          <div style={{ fontSize: 12, opacity: 0.75, marginTop: 8, lineHeight: 1.5 }}>Force equals mass times acceleration (F=ma)...</div>
        </div>
        <div style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 14, padding: 18, width: 300, transform: "rotate(3deg)", marginLeft: -24, zIndex: 1, boxShadow: "0 8px 24px rgba(21,24,33,0.06)" }}>
          <div style={{ fontSize: 11, color: T.sub, marginBottom: 6 }}>MCQ Practice</div>
          <div style={{ fontSize: 13, fontWeight: 700, color: T.text }}>Physics — Kinematics</div>
          <div style={{ fontSize: 11, color: T.success, fontWeight: 700, marginTop: 8 }}>8/10 correct</div>
        </div>
      </div>

      {/* HOW IT WORKS */}
      <div style={{ maxWidth: 1000, margin: "0 auto" }}>
        <div id="features" style={{ textAlign: "center", marginBottom: 32 }}>
          <div style={{ display: "inline-block", background: "#E6F5F1", color: T.accent, fontSize: 12, fontWeight: 700, padding: "5px 12px", borderRadius: 20, marginBottom: 12 }}>HOW IT WORKS</div>
          <div style={{ fontSize: 26, fontWeight: 800, color: T.text }}>Everything you need, nothing you don't</div>
        </div>
        <div className="landing-features">
          {[
            ["📚", "Subjects", "Chapters ranked by how often they show up in real exams."],
            ["🤖", "AI Tutor", "Ask anything, get a clear explanation in seconds."],
            ["📄", "Past Papers", "Official BSEK & BIEK papers, organized by year."],
            ["🏆", "Leaderboard", "See your rank against your grade, board, and school."],
          ].map(([icon, title, desc]) => (
            <div key={title} style={{ background: T.card, border: `1px solid ${T.border}`, borderRadius: 12, padding: 20 }}>
              <div style={{ width: 38, height: 38, borderRadius: 9, background: T.bg, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 17, marginBottom: 12 }}>{icon}</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: T.text, marginBottom: 6 }}>{title}</div>
              <div style={{ fontSize: 12, color: T.sub, lineHeight: 1.5 }}>{desc}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ABOUT US */}
      <div id="about" className="landing-about">
        <div style={{ maxWidth: 700, margin: "0 auto", textAlign: "center" }}>
          <div style={{ display: "inline-block", background: "rgba(255,255,255,0.08)", color: "#fff", fontSize: 12, fontWeight: 700, padding: "5px 12px", borderRadius: 20, marginBottom: 16 }}>ABOUT US</div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#fff", marginBottom: 14 }}>Built by a student, for students</div>
          <div style={{ fontSize: 14, color: "#9AA3B5", lineHeight: 1.7 }}>
            WARAQ started as one student's frustration with scattered, outdated exam prep material for the Sindh Board.
            No app told you what actually mattered — what chapters show up year after year, what's worth your limited time before exams.
            So we built one. Free, made in Pakistan, for students preparing for BSEK and BIEK boards every year.
          </div>
        </div>
      </div>

      {/* ===== FAQ ===== */}
      <FaqSection />

      {/* FOOTER */}
      <div className="landing-footer">
        <div>
          <Logo />
          <div style={{ fontSize: 12, color: T.sub, marginTop: 10, lineHeight: 1.6 }}>Pakistan's board exam prep app — AI tutor, past papers, and live rankings, all free.</div>
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, marginBottom: 10, letterSpacing: 0.5 }}>PRODUCT</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13, color: T.sub }}>
            <span>How it works</span>
            <span>Subjects</span>
            <span>Leaderboard</span>
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, marginBottom: 10, letterSpacing: 0.5 }}>SUPPORT</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13, color: T.sub }}>
            <span>support@waraq.app</span>
          </div>
        </div>
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: T.muted, marginBottom: 10, letterSpacing: 0.5 }}>LEGAL</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13, color: T.sub }}>
            <span>Terms of Use</span>
            <span style={{ cursor: "pointer" }} onClick={() => setShowPrivacy(true)}>Privacy Policy</span>
          </div>
        </div>
      </div>
      <div className="landing-copyright">
        © 2026 WARAQ APEX · Made in Pakistan 🇵🇰
      </div>
      {showPrivacy && <PrivacyPolicy onClose={() => setShowPrivacy(false)} />}
    </div>
  );
}