import { useState, useRef, useEffect } from "react";
import "./AITutor.css";
import { getAuthIdToken } from "./firebase";

// AI service runs behind a serverless proxy (Vercel) that holds the keys and
// requires a Firebase ID token. Fallback to a friendly message on failure.
const MAX_HISTORY_TURNS = 16;

async function askAI(messages, user) {
  const trimmed = messages.slice(-MAX_HISTORY_TURNS);
  const token = await getAuthIdToken();
  if (!token) return "Sign in to chat with the AI Tutor.";

  try {
    const res = await fetch("/api/ai-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages: trimmed, user }),
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 429) return "You're sending too many messages. Please wait a moment.";
    const data = await res.json();
    if (data?.ok && data.text) return data.text;
    return "I'm having trouble connecting right now. Please check your internet and try again.";
  } catch {
    return "I'm having trouble connecting right now. Please check your internet and try again.";
  }
}

const SUGGESTED_PROMPTS = [
  {
    text: "Explain Newton's Second Law",
    tint: "indigo",
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" />
      </>
    ),
  },
  {
    text: "What is photosynthesis?",
    tint: "teal",
    icon: (
      <>
        <path d="M12 2l9 5-9 5-9-5 9-5z" />
        <path d="M3 7v6a9 3 0 0018 0V7" />
      </>
    ),
  },
  {
    text: "Solve: 2x + 5 = 15",
    tint: "ember",
    icon: <path d="M4 19.5A2.5 2.5 0 016.5 17H20M4 4.5A2.5 2.5 0 016.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15z" />,
  },
  {
    text: "Tips for essay writing",
    tint: "indigo",
    icon: (
      <>
        <path d="M4 19.5A2.5 2.5 0 016.5 17H20M4 4.5A2.5 2.5 0 016.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15z" />
        <path d="M8 7h8M8 11h8M8 15h5" />
      </>
    ),
  },
];

export default function AITutor({ user, onHome }) {
  const firstName = (user.name || "Student").split(" ")[0];
  const initials = (user.name || "Student").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatEnd = useRef(null);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const send = async (text) => {
    const value = (text ?? input).trim();
    if (!value || loading) return;
    if (value.length > 1000) {
      setMessages((prev) => [...prev, { role: "assistant", text: "Message too long. Please keep questions under 1000 characters." }]);
      return;
    }
    setInput("");
    const userMsg = { role: "user", text: value };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    try {
      const reply = await askAI([...messages, userMsg], user);
      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
    } catch {
      setMessages((prev) => [...prev, { role: "assistant", text: "Something went wrong. Please try again." }]);
    }
    setLoading(false);
  };

  const hasMessages = messages.length > 0;

  return (
    <div className="tutor-page">
      {/* Topbar — in-screen Home button (Dashboard header is for Landing, this is for Dashboard Home) */}
      <div className="tutor-topbar">
        <div className="tutor-identity">
          <div className="tutor-avatar">{initials}</div>
          <div>
            <h1>AI Tutor</h1>
            <div className="tutor-tag-row">
              <span className="tutor-tag">{user.board}</span>
              <span className="tutor-tag">Class {user.grade}</span>
            </div>
          </div>
        </div>
        <button className="tutor-home-btn" onClick={onHome}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <path d="M15 6l-6 6 6 6" />
          </svg>
          Home
        </button>
      </div>

      {/* Chat body */}
      <div className="tutor-chat-body">
        {!hasMessages ? (
          <div className="tutor-welcome">
            <div className="tutor-orb">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 2a3 3 0 013 3v1h1a3 3 0 013 3v3a3 3 0 01-3 3h-1v1a3 3 0 01-3 3 3 3 0 01-3-3v-1H8a3 3 0 01-3-3v-3a3 3 0 013-3h1V5a3 3 0 013-3z" />
                <circle cx="9" cy="10" r="1" fill="currentColor" stroke="none" />
                <circle cx="15" cy="10" r="1" fill="currentColor" stroke="none" />
              </svg>
            </div>
            <h2>Hi {firstName}! I'm your Waraq AI Tutor</h2>
            <p>Ask me anything about your Class {user.grade} subjects, or try one of these to get started.</p>

            <div className="tutor-prompt-grid">
              {SUGGESTED_PROMPTS.map((p) => (
                <button className="tutor-prompt-card" key={p.text} onClick={() => send(p.text)}>
                  <div className={`tutor-prompt-icon tint-${p.tint}`}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      {p.icon}
                    </svg>
                  </div>
                  <span>{p.text}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="tutor-message-list">
            {messages.map((m, i) => (
              <div className={`tutor-message ${m.role}`} key={i}>
                {m.text}
              </div>
            ))}
            {loading && (
              <div className="tutor-loading">
                <div className="tutor-dot" />
                <div className="tutor-dot" />
                <div className="tutor-dot" />
              </div>
            )}
            <div ref={chatEnd} />
          </div>
        )}
      </div>

      {/* Input bar */}
      <div className="tutor-input-bar">
        <div className="tutor-input-wrap">
          <input
            type="text"
            placeholder="Ask anything about your subjects..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && send()}
          />
          <button className="tutor-send-btn" onClick={() => send()} disabled={loading || !input.trim()}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3">
              <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z" />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
}
