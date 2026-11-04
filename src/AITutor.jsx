// src/AITutor.jsx — AI Tutor with Apex / Flare model switcher
import { useState, useRef, useEffect, useCallback } from "react";
import "./AITutor.css";
import { getAuthIdToken } from "./firebase";
import { timeoutSignal } from "./timeoutSignal";

const MAX_HISTORY_TURNS = 16;
const MAX_CHATS = 10;
const STORAGE_KEY = "waraq_ai_chats";
const MODEL_KEY = "waraq_ai_model";

const MODELS = {
  apex: {
    key: "apex",
    name: "Apex",
    desc: "Deep reasoning for hard problems",
    color: "#5b6ee8",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 3l9 18H3L12 3zm0 5.5L7.2 18h2.1l1.1-2.4h3.2L14.7 18h2.1L12 8.5z" />
      </svg>
    ),
  },
  flare: {
    key: "flare",
    name: "Flare",
    desc: "Fast and expressive for everyday work",
    color: "#e85d2c",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor">
        <path d="M12 2c1 4-3 5-3 9a3 3 0 006 0c1.2 1 2 2.6 2 4.2A5.2 5.2 0 0112 20.4a5.2 5.2 0 01-5-5.2c0-4.6 4-6 5-13z" />
      </svg>
    ),
  },
};

const CHIPS = ["Explain a concept", "Solve an equation", "Summarize a chapter", "Quiz me on a topic"];

function BrandMark({ size = 22 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 34 34" fill="none">
      <path d="M17 8L20 15L27 17L20 19L17 26L14 19L7 17L14 15L17 8Z" fill="url(#gMark)" />
      <defs>
        <linearGradient id="gMark" x1="7" y1="8" x2="27" y2="26" gradientUnits="userSpaceOnUse">
          <stop stopColor="#e85d2c" />
          <stop offset="1" stopColor="#5b6ee8" />
        </linearGradient>
      </defs>
    </svg>
  );
}

async function askAI(messages, user, model, signal) {
  const trimmed = messages.slice(-MAX_HISTORY_TURNS);
  const token = await getAuthIdToken();
  if (!token) return { text: "Sign in to chat with the AI Tutor." };
  try {
    const res = await fetch("/api/ai-chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
      // Only the fields /api/ai-chat reads (grade/stream) — never ship the
      // whole profile (school, email, points, streaks) to the API.
      body: JSON.stringify({
        messages: trimmed,
        user: user ? { grade: user.grade, stream: user.stream } : user,
        model,
      }),
      // Caller owns the abort (20s timeout + unmount cancel); the helper is a
      // fallback for old WebViews without AbortSignal.timeout.
      signal: signal || timeoutSignal(20000),
    });
    const data = await res.json().catch(() => null);
    if (res.status === 429) {
      if (data?.quotaResetsInMs) {
        const mins = Math.ceil(data.quotaResetsInMs / 60000);
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return { text: `You've hit your ${MODELS[model]?.name || "AI"} limit. It resets in ${h > 0 ? `${h}h ` : ""}${m}m.` };
      }
      return { text: "You're sending too many messages. Please wait a moment." };
    }
    // Specific statuses before the generic "check your internet" fallback —
    // a dropped session is not a connectivity problem.
    if (res.status === 401) {
      return { text: "Your session has expired. Sign in again to keep chatting with the AI Tutor." };
    }
    if (res.status === 400) {
      return { text: data?.error || "That message couldn't be processed. Try rephrasing your question." };
    }
    if (data?.ok && data.text) {
      return { text: data.text, fallback: !!data.fallback, used: data.used || model };
    }
    return { text: "I'm having trouble connecting right now. Please check your internet and try again." };
  } catch {
    if (signal?.aborted) {
      // Our 20s controller fired (timeout) or the tutor unmounted — the
      // caller decides whether to surface this.
      return { text: "This is taking too long. Please try again.", timedOut: true };
    }
    return { text: "I'm having trouble connecting right now. Please check your internet and try again." };
  }
}

function loadChats() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
}
function saveChats(chats) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chats)); } catch { /* storage full */ }
}
function loadModel() {
  try {
    const saved = localStorage.getItem(MODEL_KEY);
    return MODELS[saved] ? saved : "apex";
  } catch { return "apex"; }
}
function saveModel(m) {
  try { localStorage.setItem(MODEL_KEY, m); } catch { /* storage full */ }
}
function makeId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function chatTitle(messages) {
  const first = messages.find((m) => m.role === "user");
  if (!first) return "New chat";
  return first.text.length > 40 ? first.text.slice(0, 40) + "…" : first.text;
}

export default function AITutor({ user, onHome }) {
  const firstName = (user.name || "Student").split(" ")[0];
  const initials = (user.name || "Student").split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();

  const [chats, setChats] = useState(() => {
    const saved = loadChats();
    return saved.length > 0 ? saved : [];
  });
  const [activeChatId, setActiveChatId] = useState(() => chats[0]?.id || null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedModel, setSelectedModel] = useState(loadModel);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const pillRef = useRef(null);
  const menuRef = useRef(null);
  const chatEnd = useRef(null);
  // In-flight request: abort on unmount (don't waste the API call or touch
  // state on a dead component) and enforce the 20s timeout from here.
  const abortRef = useRef(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true; // StrictMode re-runs mount after cleanup
    return () => {
      mountedRef.current = false;
      abortRef.current?.abort();
    };
  }, []);

  const activeChat = chats.find((c) => c.id === activeChatId) || null;
  const messages = activeChat?.messages || [];
  const hasMessages = messages.length > 0;

  // Close the model dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e) {
      if (
        pillRef.current && !pillRef.current.contains(e.target) &&
        menuRef.current && !menuRef.current.contains(e.target)
      ) {
        setMenuOpen(false);
      }
    }
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, []);

  const activeModel = MODELS[selectedModel];

  useEffect(() => { saveChats(chats); }, [chats]);
  useEffect(() => { saveModel(selectedModel); }, [selectedModel]);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeChatId]);

  useEffect(() => {
    if (messages.length > 0) {
      chatEnd.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages.length, loading]);

  const updateChat = useCallback((chatId, updater) => {
    setChats((prev) => prev.map((c) => c.id === chatId ? { ...c, ...updater(c) } : c));
  }, []);

  const newChat = () => {
    if (chats.length >= MAX_CHATS) return;
    const id = makeId();
    const chat = { id, title: "New chat", messages: [] };
    setChats((prev) => [chat, ...prev]);
    setActiveChatId(id);
    setMenuOpen(false);
  };

  const deleteChat = (chatId) => {
    setChats((prev) => prev.filter((c) => c.id !== chatId));
    setActiveChatId(() => {
      const remaining = chats.filter((c) => c.id !== chatId);
      return remaining[0]?.id || null;
    });
  };

  const send = async (text) => {
    const value = (text ?? input).trim();
    if (!value || loading) return;
    if (value.length > 1000) {
      if (activeChatId) updateChat(activeChatId, (c) => ({ messages: [...c.messages, { role: "assistant", text: "Message too long. Please keep questions under 1000 characters." }] }));
      return;
    }

    let chatId = activeChatId;
    if (!chatId || !chats.find((c) => c.id === chatId)) {
      // Clear the input only AFTER this guard — the old order wiped the
      // user's typed message without sending it when the chat cap was hit.
      if (chats.length >= MAX_CHATS) return;
      chatId = makeId();
      const chat = { id: chatId, title: "New chat", messages: [] };
      setChats((prev) => [chat, ...prev]);
      setActiveChatId(chatId);
    }
    setInput("");
    setMenuOpen(false);

    const userMsg = { role: "user", text: value };
    updateChat(chatId, (c) => ({
      messages: [...c.messages, userMsg],
      title: c.messages.length === 0 ? chatTitle([userMsg]) : c.title,
    }));
    setLoading(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    const timer = setTimeout(() => ctrl.abort(), 20000);
    try {
      const currentMsgs = chats.find((c) => c.id === chatId)?.messages || [];
      const reply = await askAI([...currentMsgs, userMsg], user, selectedModel, ctrl.signal);
      if (!mountedRef.current) return;
      updateChat(chatId, (c) => ({ messages: [...c.messages, { role: "assistant", text: reply.text }] }));
    } finally {
      clearTimeout(timer);
      if (abortRef.current === ctrl) abortRef.current = null;
      if (mountedRef.current) setLoading(false);
    }
  };

  return (
    <div className="tutor-app">
      {/* ===== MAIN (chat) ===== */}
      <div className={"main" + (hasMessages ? " chat-mode" : "")}>
        <div className="stage">
          {/* Mobile sidebar toggle */}
          <div className="sb-mobile-toggle" onClick={() => setSidebarOpen(!sidebarOpen)}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M3 12h18M3 6h18M3 18h18" />
            </svg>
          </div>

          {!hasMessages ? (
            <>
              <div className="greeting">
                <svg className="mark" viewBox="0 0 34 34" fill="none">
                  <circle cx="17" cy="17" r="16" stroke="url(#g1)" strokeWidth="2" />
                  <path d="M17 8L20 15L27 17L20 19L17 26L14 19L7 17L14 15L17 8Z" fill="url(#g1)" />
                  <defs>
                    <linearGradient id="g1" x1="7" y1="8" x2="27" y2="26" gradientUnits="userSpaceOnUse">
                      <stop stopColor="#e85d2c" />
                      <stop offset="1" stopColor="#5b6ee8" />
                    </linearGradient>
                  </defs>
                </svg>
                <h1>Hey {firstName}, welcome back</h1>
                <p>Ask anything — {activeModel.name} and {selectedModel === "apex" ? MODELS.flare.name : MODELS.apex.name} are ready.</p>
              </div>

              <div className="composer">
                <textarea
                  rows="1"
                  placeholder={`Ask ${activeModel.name} anything...`}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                />
                <div className="composer-row">
                  <div className="composer-right">
                    <div
                      className={`model-pill${menuOpen ? " open" : ""}`}
                      ref={pillRef}
                      onClick={() => setMenuOpen((v) => !v)}
                    >
                      <span className="glyph" style={{ color: activeModel.color }}>{activeModel.icon}</span>
                      <span>{activeModel.name}</span>
                      <span className="chev">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                          <path d="M18 15l-6-6-6 6" />
                        </svg>
                      </span>
                    </div>

                    <div className={`model-menu${menuOpen ? " visible" : ""}`} ref={menuRef}>
                      {Object.entries(MODELS).map(([key, model]) => (
                        <div
                          key={key}
                          className={`model-option${selectedModel === key ? " selected" : ""}`}
                          onClick={() => { setSelectedModel(key); setMenuOpen(false); }}
                        >
                          <span className={`glyph-wrap ${key}`}>{model.icon}</span>
                          <div className="copy">
                            <span className="name">{model.name}</span>
                            <span className="desc">{model.desc}</span>
                          </div>
                          <span className="check">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                              <path d="M20 6L9 17l-5-5" />
                            </svg>
                          </span>
                        </div>
                      ))}
                      <div className="menu-divider" />
                      <div className="menu-row">
                        <span>Model</span>
                        <span className="row-right">{activeModel.name}</span>
                      </div>
                    </div>

                    <button className="send-btn" title="Send" onClick={() => send()} disabled={loading || !input.trim()}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 19V5M5 12l7-7 7 7" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              <div className="chips">
                {CHIPS.map((label) => (
                  <div className="chip" key={label} onClick={() => send(label)}>{label}</div>
                ))}
              </div>
            </>
          ) : (
            <div className="chat-view">
              <div className="chat-head">
                <button className="tutor-back" onClick={() => setActiveChatId(null)}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 6l-6 6 6 6" /></svg>
                  New chat
                </button>
                <div className="chat-model-tag">
                  <span className="glyph" style={{ color: activeModel.color }}>{activeModel.icon}</span>
                  <span>{activeModel.name}</span>
                </div>
              </div>
              <div className="message-list">
                {messages.map((m, i) => (
                  <div className={`message ${m.role}`} key={i}>{m.text}</div>
                ))}
                {loading && (
                  <div className="tutor-loading">
                    <div className="tutor-dot" /><div className="tutor-dot" /><div className="tutor-dot" />
                  </div>
                )}
                <div ref={chatEnd} />
              </div>
              <div className="composer">
                <textarea
                  rows="1"
                  placeholder={`Ask ${activeModel.name} anything...`}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } }}
                />
                <div className="composer-row">
                  <div className="composer-right">
                    <div
                      className={`model-pill${menuOpen ? " open" : ""}`}
                      ref={pillRef}
                      onClick={() => setMenuOpen((v) => !v)}
                    >
                      <span className="glyph" style={{ color: activeModel.color }}>{activeModel.icon}</span>
                      <span>{activeModel.name}</span>
                      <span className="chev">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
                          <path d="M18 15l-6-6-6 6" />
                        </svg>
                      </span>
                    </div>

                    <div className={`model-menu${menuOpen ? " visible" : ""}`} ref={menuRef}>
                      {Object.entries(MODELS).map(([key, model]) => (
                        <div key={key} className={`model-option${selectedModel === key ? " selected" : ""}`} onClick={() => { setSelectedModel(key); setMenuOpen(false); }}>
                          <span className={`glyph-wrap ${key}`}>{model.icon}</span>
                          <div className="copy">
                            <span className="name">{model.name}</span>
                            <span className="desc">{model.desc}</span>
                          </div>
                          <span className="check">
                            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M20 6L9 17l-5-5" /></svg>
                          </span>
                        </div>
                      ))}
                      <div className="menu-divider" />
                      <div className="menu-row">
                        <span>Model</span>
                        <span className="row-right">{activeModel.name}</span>
                      </div>
                    </div>

                    <button className="send-btn" title="Send" onClick={() => send()} disabled={loading || !input.trim()}>
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M12 19V5M5 12l7-7 7 7" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Mobile sidebar overlay backdrop */}
      {sidebarOpen && <div className="sb-mobile-backdrop" onClick={() => setSidebarOpen(false)} />}

      {/* ===== SIDEBAR (right) ===== */}
      <div className={`sidebar${sidebarOpen ? " open" : ""}`}>
        <div className="sb-top">
          <div className="sb-brand">
            <BrandMark />
            <span>AI Tutor</span>
          </div>
          <div className="sb-home" onClick={onHome} title="Home">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 10.5L12 3l9 7.5V21a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1v-10.5z" /></svg>
          </div>
          <div className="sb-close-mobile" onClick={() => setSidebarOpen(false)}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </div>
        </div>

        <div className="sb-newchat" onClick={newChat} disabled={chats.length >= MAX_CHATS} aria-disabled={chats.length >= MAX_CHATS}>
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          New chat
        </div>

        <div className="sb-list">
          {chats.length === 0 && <div className="sb-empty">No chats yet — ask your first question.</div>}
          {chats.map((chat) => (
            <div
              key={chat.id}
              className={`sb-item${chat.id === activeChatId ? " active" : ""}`}
              onClick={() => setActiveChatId(chat.id)}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" /></svg>
              <span className="sb-item-title">{chat.title}</span>
              <button
                className="sb-delete"
                onClick={(e) => { e.stopPropagation(); deleteChat(chat.id); }}
                title="Delete chat"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>
          ))}
        </div>

        {chats.length >= MAX_CHATS && <div className="sb-limit">Max {MAX_CHATS} chats. Delete one to start a new chat.</div>}

        <div className="sb-bottom">
          <div className="sb-avatar">{initials || "AU"}</div>
          <div className="who">
            <span className="name">{user.name || "Ahmed"}</span>
            <span className="plan">Waraq AI Tutor</span>
          </div>
        </div>
      </div>
    </div>
  );
}
