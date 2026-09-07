// src/AITutor.jsx — AI Tutor with chat sidebar (max 10 chats)
import { useState, useRef, useEffect, useCallback } from "react";
import "./AITutor.css";
import { getAuthIdToken } from "./firebase";

const MAX_HISTORY_TURNS = 16;
const MAX_CHATS = 10;
const STORAGE_KEY = "waraq_ai_chats";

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

function loadChats() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch { return []; }
}
function saveChats(chats) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(chats)); } catch { /* storage full */ }
}
function makeId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
function chatTitle(messages) {
  const first = messages.find((m) => m.role === "user");
  if (!first) return "New chat";
  return first.text.length > 40 ? first.text.slice(0, 40) + "…" : first.text;
}

const SUGGESTED_PROMPTS = [
  { text: "Explain Newton's Second Law", tint: "indigo", icon: (<><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>) },
  { text: "What is photosynthesis?", tint: "teal", icon: (<><path d="M12 2l9 5-9 5-9-5 9-5z" /><path d="M3 7v6a9 3 0 0018 0V7" /></>) },
  { text: "Solve: 2x + 5 = 15", tint: "ember", icon: <path d="M4 19.5A2.5 2.5 0 016.5 17H20M4 4.5A2.5 2.5 0 016.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15z" /> },
  { text: "Tips for essay writing", tint: "indigo", icon: (<><path d="M4 19.5A2.5 2.5 0 016.5 17H20M4 4.5A2.5 2.5 0 016.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15z" /><path d="M8 7h8M8 11h8M8 15h5" /></>) },
];

export default function AITutor({ user, onHome }) {
  const firstName = (user.name || "Student").split(" ")[0];
  const initials = (user.name || "Student").split(" ").map(w => w[0]).join("").slice(0, 2).toUpperCase();

  const [chats, setChats] = useState(() => {
    const saved = loadChats();
    return saved.length > 0 ? saved : [];
  });
  const [activeChatId, setActiveChatId] = useState(() => chats[0]?.id || null);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== "undefined" && window.innerWidth > 768);
  const chatEnd = useRef(null);

  const activeChat = chats.find((c) => c.id === activeChatId) || null;
  const messages = activeChat?.messages || [];

  // Persist chats to localStorage
  useEffect(() => { saveChats(chats); }, [chats]);

  // Scroll to top on mount
  useEffect(() => {
    const container = document.querySelector(".tutor-page")?.closest("div[style]")?.parentElement;
    if (container) container.scrollTop = 0;
    window.scrollTo(0, 0);
  }, []);

  // Scroll to bottom on new messages
  useEffect(() => {
    if (messages.length > 0) {
      chatEnd.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading]);

  const updateChat = useCallback((chatId, updater) => {
    setChats((prev) => prev.map((c) => c.id === chatId ? { ...c, ...updater(c) } : c));
  }, []);

  const newChat = () => {
    if (chats.length >= MAX_CHATS) return;
    const id = makeId();
    const chat = { id, title: "New chat", messages: [] };
    setChats((prev) => [chat, ...prev]);
    setActiveChatId(id);
  };

  const deleteChat = (chatId) => {
    setChats((prev) => prev.filter((c) => c.id !== chatId));
    setActiveChatId((prev) => {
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
    setInput("");

    // Create a new chat if none active
    let chatId = activeChatId;
    if (!chatId || !chats.find((c) => c.id === chatId)) {
      if (chats.length >= MAX_CHATS) return;
      chatId = makeId();
      const chat = { id: chatId, title: "New chat", messages: [] };
      setChats((prev) => [chat, ...prev]);
      setActiveChatId(chatId);
    }

    const userMsg = { role: "user", text: value };
    updateChat(chatId, (c) => ({
      messages: [...c.messages, userMsg],
      title: c.messages.length === 0 ? chatTitle([userMsg]) : c.title,
    }));
    setLoading(true);
    try {
      const currentMsgs = chats.find((c) => c.id === chatId)?.messages || [];
      const reply = await askAI([...currentMsgs, userMsg], user);
      updateChat(chatId, (c) => ({ messages: [...c.messages, { role: "assistant", text: reply }] }));
    } catch {
      updateChat(chatId, (c) => ({ messages: [...c.messages, { role: "assistant", text: "Something went wrong. Please try again." }] }));
    }
    setLoading(false);
  };

  const hasMessages = messages.length > 0;

  return (
    <div className="tutor-layout">
      {/* Sidebar */}
      <aside className={`tutor-sidebar ${sidebarOpen ? "open" : ""}`}>
        <div className="sidebar-header">
          <button className="sidebar-new-chat" onClick={newChat} disabled={chats.length >= MAX_CHATS}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" /></svg>
            New Chat
          </button>
        </div>
        <div className="sidebar-list">
          {chats.map((chat) => (
            <div
              key={chat.id}
              className={`sidebar-chat-item ${chat.id === activeChatId ? "active" : ""}`}
              onClick={() => { setActiveChatId(chat.id); if (window.innerWidth <= 768) setSidebarOpen(false); }}
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="sidebar-chat-icon">
                <path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z" />
              </svg>
              <span className="sidebar-chat-title">{chat.title}</span>
              <button
                className="sidebar-delete-btn"
                onClick={(e) => { e.stopPropagation(); deleteChat(chat.id); }}
                title="Delete chat"
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>
          ))}
        </div>
        {chats.length >= MAX_CHATS && (
          <div className="sidebar-limit">Max {MAX_CHATS} chats. Delete one to start a new chat.</div>
        )}
      </aside>

      {/* Mobile backdrop */}
      {sidebarOpen && <div className="tutor-sidebar-backdrop" onClick={() => setSidebarOpen(false)} />}

      {/* Main chat area */}
      <div className="tutor-main">
        {/* Topbar */}
        <div className="tutor-topbar">
          <div className="tutor-topbar-left">
            <button className="tutor-sidebar-toggle" onClick={() => setSidebarOpen((p) => !p)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M3 12h18M3 6h18M3 18h18" /></svg>
            </button>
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
          </div>
          <div className="tutor-topbar-right">
            {hasMessages && (
              <button className="tutor-new-btn" onClick={newChat} disabled={chats.length >= MAX_CHATS} title="New chat">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M12 5v14M5 12h14" /></svg>
                New Chat
              </button>
            )}
            <button className="tutor-home-btn" onClick={onHome}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M15 6l-6 6 6 6" /></svg>
              Home
            </button>
          </div>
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
                      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">{p.icon}</svg>
                    </div>
                    <span>{p.text}</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="tutor-message-list">
              {messages.map((m, i) => (
                <div className={`tutor-message ${m.role}`} key={i}>{m.text}</div>
              ))}
              {loading && (
                <div className="tutor-loading">
                  <div className="tutor-dot" /><div className="tutor-dot" /><div className="tutor-dot" />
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
    </div>
  );
}
