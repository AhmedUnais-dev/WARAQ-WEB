import { useState, useRef, useEffect } from "react";
import { T, G, IconSend } from "./theme";

// AI service: Gemini -> Groq -> fallback message
async function askAI(messages, user) {
  const systemPrompt = `You are WARAQ AI Tutor, a friendly expert tutor for Pakistani Sindh Board students (BSEK/BIEK). The student is in Class ${user.grade}${user.stream !== "none" ? ", " + user.stream : ""}. Keep answers concise, use examples relevant to Pakistani students. If explaining science, use everyday examples. For math, show step-by-step solutions. Reply in plain text only — no images, no markdown tables, no special formatting.`;

  const body = messages.map((m) => ({ role: m.role, content: m.text }));

  // Try Gemini first
  try {
    const geminiKey = import.meta.env.VITE_GEMINI_KEY;
    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${geminiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: systemPrompt + "\n\nUser: " + messages[messages.length - 1].text }] }],
          }),
          signal: AbortSignal.timeout(8000),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (text) return text;
      }
    }
  } catch (e) {
    /* Gemini failed, try Groq */
  }

  // Try Groq fallback
  try {
    const groqKey = import.meta.env.VITE_GROQ_KEY;
    if (groqKey) {
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqKey}` },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [{ role: "system", content: systemPrompt }, ...body],
          temperature: 0.7,
          max_tokens: 1024,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (res.ok) {
        const data = await res.json();
        const text = data.choices?.[0]?.message?.content;
        if (text) return text;
      }
    }
  } catch (e) {
    /* Groq failed too */
  }

  // Fallback
  return "I'm having trouble connecting right now. Please check your internet connection and try again. If this persists, the AI service may be temporarily unavailable.";
}

export default function AITutor({ user }) {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      text: `Hi ${user.name.split(" ")[0]}! I'm your WARAQ AI Tutor. Ask me anything about your Class ${user.grade} subjects — Physics, Chemistry, Biology, Math, English, Urdu, or Islamiyat.`,
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const chatEnd = useRef(null);

  useEffect(() => {
    chatEnd.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const send = async () => {
    const text = input.trim();
    if (!text || loading) return;
    setInput("");
    const userMsg = { role: "user", text };
    setMessages((prev) => [...prev, userMsg]);
    setLoading(true);
    try {
      const reply = await askAI([...messages, userMsg], user);
      setMessages((prev) => [...prev, { role: "assistant", text: reply }]);
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "assistant", text: "Something went wrong. Please try again." },
      ]);
    }
    setLoading(false);
  };

  const quickPrompts = [
    "Explain Newton's Second Law",
    "What is photosynthesis?",
    "Solve: 2x + 5 = 15",
    "Tips for essay writing",
  ];

  return (
    <div style={{ display: "flex", flexDirection: "column", height: "calc(100vh - 100px)" }}>
      {/* Chat messages */}
      <div style={{ flex: 1, overflowY: "auto", padding: "4px 0" }}>
        {messages.map((m, i) => (
          <div
            key={i}
            style={{
              display: "flex",
              justifyContent: m.role === "user" ? "flex-end" : "flex-start",
              marginBottom: 12,
            }}
          >
            <div
              style={{
                maxWidth: "75%",
                padding: "12px 16px",
                borderRadius: m.role === "user" ? "12px 12px 4px 12px" : "12px 12px 12px 4px",
                background: m.role === "user" ? T.primary : T.card,
                color: m.role === "user" ? "#fff" : T.text,
                border: m.role === "user" ? "none" : `1px solid ${T.border}`,
                fontSize: 13.5,
                lineHeight: 1.65,
                whiteSpace: "pre-wrap",
              }}
            >
              {m.text}
            </div>
          </div>
        ))}
        {loading && (
          <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 12 }}>
            <div
              style={{
                padding: "12px 16px",
                borderRadius: "12px 12px 12px 4px",
                background: T.card,
                border: `1px solid ${T.border}`,
                fontSize: 13,
                color: T.sub,
              }}
            >
              Thinking...
            </div>
          </div>
        )}
        <div ref={chatEnd} />
      </div>

      {/* Quick prompts (only show at start) */}
      {messages.length <= 1 && (
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 12 }}>
          {quickPrompts.map((p) => (
            <div
              key={p}
              onClick={() => { setInput(p); }}
              style={{
                padding: "8px 14px",
                borderRadius: 20,
                border: `1px solid ${T.border}`,
                background: T.card,
                fontSize: 12,
                color: T.sub,
                cursor: "pointer",
              }}
            >
              {p}
            </div>
          ))}
        </div>
      )}

      {/* Input */}
      <div
        style={{
          display: "flex",
          gap: 8,
          padding: "12px 0",
          borderTop: `1px solid ${T.border}`,
        }}
      >
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !e.shiftKey && send()}
          placeholder="Ask anything about your subjects..."
          style={{
            flex: 1,
            padding: "12px 16px",
            borderRadius: 10,
            border: `1px solid ${T.border}`,
            fontSize: 13.5,
            outline: "none",
            color: T.text,
            background: T.card,
          }}
        />
        <div
          onClick={send}
          style={{
            width: 42,
            height: 42,
            borderRadius: 10,
            background: loading ? T.muted : G,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: loading ? "not-allowed" : "pointer",
            color: "#fff",
            flexShrink: 0,
          }}
        >
          <IconSend />
        </div>
      </div>
    </div>
  );
}
