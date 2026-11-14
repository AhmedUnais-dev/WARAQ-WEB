// src/AITutor.jsx — AI Tutor notebook screen (from the corrected "ai-tutor" zip),
// wired locally to our real /api/ai-chat:
//   * onAsk defaults to apiAsk(): Firebase token, Apex/Flare, quota/session/
//     connectivity messages ported from the previous screen
//   * chats + model choice persist in localStorage (old-format chats migrate)
//   * theme comes from the shell's dark-mode state via the theme prop
import { useCallback, useEffect, useRef, useState } from 'react';
import './AITutor.css';
import { getAuthIdToken } from './firebase';
import { timeoutSignal } from './timeoutSignal';

/*
  <AITutor
    user={{ name, grade, stream, initials?, subtitle? }}
    theme="light" | "dark"            optional. If omitted the page follows [data-theme="dark"] or .dark on any ancestor
    models={[{ id, label, color }]}   optional, defaults to Apex (blue) and Flare (orange)
    initialChats={[{ id, title, entries: [] }]}   optional
    onAsk={async ({ text, kind, model, chatId, history }) => ({ lines: [...] })}   optional; defaults to /api/ai-chat
    onHome={() => {}}                 optional, shows the home icon in the history panel
  />
*/

const DEFAULT_MODELS = [
  { id: 'apex', label: 'Apex', color: '#3A31C9' },
  { id: 'flare', label: 'Flare', color: '#D9531E' },
];
const CHIPS = ['Explain a concept', 'Solve an equation', 'Summarize a chapter', 'Quiz me on a topic'];
const TOOLS = [
  { kind: 'hint', label: 'Give me a hint', sub: 'A nudge, not the answer', tone: 'y' },
  { kind: 'solution', label: 'Show the full solution', sub: 'Every step, with a check', tone: 'b' },
  { kind: 'quiz', label: 'Quiz me on this', sub: 'Instant marking', tone: 'p' },
];

// Rough guess of what the student wants, passed to onAsk as `kind`. Replace freely.
function pickKind(text) {
  const t = text.toLowerCase();
  if (/hint/.test(t)) return 'hint';
  if (/x\s*(\^?2|²)|equation|solve|full solution/.test(t)) return 'solution';
  if (/quiz/.test(t)) return 'quiz';
  if (/summar|chapter/.test(t)) return 'summary';
  if (/newton|concept|explain/.test(t)) return 'concept';
  return undefined;
}

// ── Local wiring: /api/ai-chat ─────────────────────────────────────────────
const MAX_HISTORY_TURNS = 16;
const MAX_MSG_LEN = 1000;
const STORAGE_KEY = 'waraq_ai_chats';
const MODEL_KEY = 'waraq_ai_model';
const MODEL_NAMES = { apex: 'Apex', flare: 'Flare' };

let seq = 0;
const nid = () => `wqt-${Date.now().toString(36)}-${(seq++).toString(36)}`;
const reduced = () => typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Plain API text → tutor lines: one line per paragraph; formula-ish lines get
// the bolder handwriting style. `{ok}` draws the green tick on the last line.
function isMathLine(s) {
  return s.includes('=') || /[×÷√²³^∫∑π]/.test(s);
}
function textToLines(text, { tick = false } = {}) {
  const rows = String(text)
    .replace(/\r/g, '')
    .split('\n')
    .map((s) => s.replace(/\*\*|`/g, '').trim())
    .filter(Boolean);
  const lines = (rows.length ? rows : ['…']).map((row) => ({ type: isMathLine(row) ? 'math' : 'hand', text: row }));
  if (tick && lines.length) {
    const last = lines.length - 1;
    lines[last] = { ...lines[last], text: `${lines[last].text} {ok}` };
  }
  return lines;
}

// Chat entries ({q, lines}) → the messages array /api/ai-chat expects.
function historyToMessages(history) {
  const msgs = [];
  for (const e of history || []) {
    if (e.q) msgs.push({ role: 'user', text: e.q });
    const answer = (e.lines || [])
      .filter((l) => l.type !== 'options')
      .map((l) => l.text)
      .join('\n')
      .replace(/\{ok\}/g, '')
      .trim();
    if (answer) msgs.push({ role: 'assistant', text: answer });
  }
  return msgs;
}

// Same contract as the previous screen's askAI: never throws, always returns
// a readable { text }; `real: true` marks a genuine model answer.
async function askAI(messages, user, model, signal) {
  const trimmed = messages.slice(-MAX_HISTORY_TURNS);
  const token = await getAuthIdToken();
  if (!token) return { text: 'Sign in to chat with the AI Tutor.' };
  try {
    const res = await fetch('/api/ai-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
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
        return { text: `You've hit your ${MODEL_NAMES[model] || 'AI'} limit. It resets in ${h > 0 ? `${h}h ` : ''}${m}m.` };
      }
      return { text: "You're sending too many messages. Please wait a moment." };
    }
    // Specific statuses before the generic "check your internet" fallback —
    // a dropped session is not a connectivity problem.
    if (res.status === 401) {
      return { text: 'Your session has expired. Sign in again to keep chatting with the AI Tutor.' };
    }
    if (res.status === 400) {
      return { text: data?.error || "That message couldn't be processed. Try rephrasing your question." };
    }
    if (data?.ok && data.text) {
      return { text: data.text, real: true, used: data.used || model };
    }
    return { text: "I'm having trouble connecting right now. Please check your internet and try again." };
  } catch {
    if (signal?.aborted) {
      // Our 20s controller fired (timeout) or the tutor unmounted.
      return { text: 'This is taking too long. Please try again.' };
    }
    return { text: "I'm having trouble connecting right now. Please check your internet and try again." };
  }
}

// Default onAsk: call the API and shape the reply into notebook lines.
async function apiAsk({ text, kind, model, history }, user, signal) {
  if (text.length > MAX_MSG_LEN) {
    return { lines: [{ type: 'hand', text: 'Message too long. Please keep questions under 1000 characters.' }] };
  }
  const messages = [...historyToMessages(history), { role: 'user', text }];
  const reply = await askAI(messages, user, model, signal);
  return { lines: textToLines(reply.text, { tick: reply.real === true && kind === 'solution' }) };
}

// ── Persistence (ported from the previous screen) ──────────────────────────
// The old screen stored { id, title, messages: [{role,text}] }; this one uses
// { id, title, entries: [{id,q,lines,status}] }. Convert so history survives.
function migrateChat(c) {
  if (!c || !Array.isArray(c.entries)) {
    const entries = [];
    const msgs = Array.isArray(c?.messages) ? c.messages : [];
    let open = null;
    for (const m of msgs) {
      if (m.role === 'user') {
        if (open) entries.push(open);
        open = { id: nid(), q: String(m.text || ''), lines: [], status: 'done' };
      } else if (open) {
        open.lines.push(...textToLines(m.text || ''));
      }
    }
    if (open) entries.push(open);
    return { id: c?.id || nid(), title: c?.title || 'New chat', entries };
  }
  return {
    id: c.id || nid(),
    title: c.title || 'New chat',
    entries: (c.entries || [])
      .filter((e) => e && e.q && Array.isArray(e.lines) && e.lines.length)
      .map((e) => ({ id: e.id || nid(), q: e.q, lines: e.lines, status: 'done', ...(e.picked != null ? { picked: e.picked } : {}) })),
  };
}
function loadChats() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    if (!Array.isArray(raw)) return [];
    return raw.map(migrateChat);
  } catch {
    return [];
  }
}
function saveChats(chats) {
  try {
    // Only finished exchanges — a mid-flight question would reload half-drawn.
    const clean = chats.map((c) => ({ ...c, entries: c.entries.filter((e) => e.status === 'done') }));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    /* storage full */
  }
}
function loadModel() {
  try {
    const saved = localStorage.getItem(MODEL_KEY);
    return saved === 'apex' || saved === 'flare' ? saved : 'apex';
  } catch {
    return 'apex';
  }
}
function saveModel(m) {
  try {
    localStorage.setItem(MODEL_KEY, m);
  } catch {
    /* storage full */
  }
}

/* ---------- small pieces ---------- */
function Icon({ d, size = 18, sw = 2 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
const Tick = () => (
  <svg className="wqt-ok" width="34" height="28" viewBox="0 0 34 28" aria-hidden="true"><path d="M4 15l8 8L30 4" /></svg>
);

function HandLine({ text, math, active, onDone, onTick, instant }) {
  const hasTick = text.includes('{ok}');
  const plain = text.replace('{ok}', '').trimEnd();
  const [n, setN] = useState(active && !instant && !reduced() ? 0 : plain.length);
  const done = useRef(onDone);
  const tick = useRef(onTick);
  done.current = onDone;
  tick.current = onTick;

  useEffect(() => {
    if (!active) return undefined;
    if (instant || reduced()) {
      setN(plain.length);
      const t = setTimeout(() => done.current && done.current(), 60);
      return () => clearTimeout(t);
    }
    let i = 0;
    let t;
    const step = () => {
      i += 1;
      setN(i);
      if (tick.current) tick.current();
      if (i >= plain.length) {
        t = setTimeout(() => done.current && done.current(), 140);
      } else {
        t = setTimeout(step, plain[i - 1] === ' ' ? 8 : 22);
      }
    };
    t = setTimeout(step, 30);
    return () => clearTimeout(t);
  }, [active, instant, plain]);

  const typing = active && n < plain.length;
  return (
    <div className="wqt-row">
      <span className={`wqt-hw${math ? ' is-math' : ''}`}>
        {plain.slice(0, n)}
        {typing && <i className="wqt-caret" />}
        {hasTick && n >= plain.length && <Tick />}
      </span>
    </div>
  );
}

function Options({ line, picked, onPick }) {
  return (
    <div className="wqt-row">
      <div className="wqt-opts" role="group" aria-label="Answer options">
        {line.options.map((o, i) => {
          let cls = '';
          if (picked != null) cls = i === line.correct ? 'is-right' : i === picked ? 'is-wrong' : '';
          return (
            <button key={o} type="button" className={cls} disabled={picked != null} onClick={() => onPick(i)}>
              {'ABCDEF'[i]}. {o}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Entry({ entry, index, onPlayed, onPick, onTick }) {
  const writing = entry.status === 'writing';
  const [shown, setShown] = useState(entry.status === 'done' ? entry.lines.length : 0);
  const lines = entry.lines;
  const finished = useRef(false);

  useEffect(() => {
    if (writing && lines.length && shown >= lines.length && !finished.current) {
      finished.current = true;
      onPlayed(entry.id);
    }
  }, [writing, shown, lines.length, entry.id, onPlayed]);

  const visible = writing ? Math.min(shown + 1, lines.length) : lines.length;
  const picked = entry.picked;
  const opt = lines.find((l) => l.type === 'options');

  return (
    <div className="wqt-entry">
      <div className="wqt-row">
        <span className="wqt-q"><small>Q{index + 1}.</small>{entry.q}</span>
      </div>
      <div className="wqt-row">
        <span className="wqt-tag"><Icon d="M4 20l4-1 11-11-3-3L5 16z" size={11} sw={2.4} />Waraq tutor</span>
      </div>
      {entry.status === 'thinking' && (
        <div className="wqt-row" aria-label="Tutor is writing">
          <span className="wqt-think"><i /><i /><i /></span>
        </div>
      )}
      {lines.slice(0, visible).map((l, i) =>
        l.type === 'options' ? (
          <Options key={i} line={l} picked={picked} onPick={(p) => onPick(entry.id, p)} />
        ) : (
          <HandLine
            key={i}
            text={l.text}
            math={l.type === 'math'}
            active={writing && i === shown}
            instant={!writing}
            onDone={() => setShown((s) => (s === i ? i + 1 : s))}
            onTick={onTick}
          />
        ),
      )}
      {writing && lines[shown] && lines[shown].type === 'options' && <OptionsAdvance onGo={() => setShown((s) => s + 1)} />}
      {picked != null && opt && <HandLine text={picked === opt.correct ? opt.right : opt.wrong} instant active={false} />}
      {(entry.status === 'done' || (writing && shown >= lines.length)) && <div className="wqt-sep" />}
    </div>
  );
}
function OptionsAdvance({ onGo }) {
  useEffect(() => {
    const t = setTimeout(onGo, 60);
    return () => clearTimeout(t);
  }, [onGo]);
  return null;
}

function Composer({ value, setValue, onSend, model, models, setModel, busy, autoFocus }) {
  const ta = useRef(null);
  const menuRef = useRef(null);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return undefined;
    const down = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setOpen(false); };
    const key = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', down);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', down); document.removeEventListener('keydown', key); };
  }, [open]);
  useEffect(() => {
    const el = ta.current;
    if (!el) return;
    el.style.height = '28px';
    el.style.height = `${Math.min(140, el.scrollHeight)}px`;
  }, [value]);
  useEffect(() => {
    if (autoFocus && ta.current && window.matchMedia && window.matchMedia('(hover: hover)').matches) ta.current.focus();
  }, [autoFocus]);
  const ready = value.trim().length > 0 && !busy;
  return (
    <form className="wqt-comp" onSubmit={(e) => { e.preventDefault(); if (ready) onSend(value); }}>
      <textarea
        ref={ta}
        rows={1}
        value={value}
        aria-label={`Ask ${model.label}`}
        placeholder={`Ask ${model.label} anything...`}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
            e.preventDefault();
            if (ready) onSend(value);
          }
        }}
      />
      <div className="wqt-crow">
        <div className="wqt-model" ref={menuRef}>
          <button type="button" className={`wqt-mbtn${open ? ' is-open' : ''}`} aria-haspopup="listbox" aria-expanded={open} aria-label={`Tutor: ${model.label}. Change tutor`} onClick={() => setOpen((o) => !o)}>
            <i style={{ background: model.color }} />{model.label}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M6 15l6-6 6 6" /></svg>
          </button>
          {open && (
            <ul className="wqt-menu" role="listbox" aria-label="Choose tutor">
              {models.map((m) => (
                <li key={m.id} role="option" aria-selected={m.id === model.id}>
                  <button type="button" className={m.id === model.id ? 'is-on' : ''} onClick={() => { setModel(m.id); setOpen(false); }}>
                    <i style={{ background: m.color }} /><span>{m.label}</span>
                    {m.id === model.id && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button type="submit" className={`wqt-send${ready ? ' is-ready' : ''}`} aria-label="Send" disabled={!ready}>
          <Icon d="M12 19V5M5 12l7-7 7 7" sw={2.4} />
        </button>
      </div>
    </form>
  );
}

/* ---------- page ---------- */
export default function AITutor({
  user = { name: 'Student' },
  theme,
  models = DEFAULT_MODELS,
  initialChats,
  onAsk,
  onHome,
}) {
  const [chats, setChats] = useState(() => {
    const saved = initialChats && initialChats.length ? initialChats : loadChats();
    return saved.length ? saved : [{ id: nid(), title: 'New chat', entries: [] }];
  });
  const [activeId, setActiveId] = useState(() => (initialChats && initialChats.length ? initialChats[0].id : null));
  const [modelId, setModelId] = useState(loadModel);
  const [draft, setDraft] = useState('');
  const [drawer, setDrawer] = useState(false);
  const scroller = useRef(null);
  const activeRef = useRef(null);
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

  useEffect(() => { saveChats(chats); }, [chats]);
  useEffect(() => { saveModel(modelId); }, [modelId]);

  const first = chats[0] && chats[0].id;
  const currentId = activeId || first;
  activeRef.current = currentId;
  const chat = chats.find((c) => c.id === currentId) || chats[0];
  const model = models.find((m) => m.id === modelId) || models[0];
  const started = chat.entries.length > 0;
  const busy = chats.some((c) => c.entries.some((e) => e.status === 'thinking' || e.status === 'writing'));

  const displayName = user.name || 'Student';
  const firstName = displayName.split(' ')[0] || 'there';
  const initials = user.initials || displayName.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'ST';
  const subtitle = user.subtitle || 'Waraq AI Tutor';

  const patchEntry = useCallback((cid, eid, fn) => {
    setChats((cs) => cs.map((c) => (c.id !== cid ? c : { ...c, entries: c.entries.map((e) => (e.id === eid ? { ...e, ...fn(e) } : e)) })));
  }, []);

  const toBottom = useCallback(() => {
    const el = scroller.current;
    if (!el) return;
    if (el.scrollHeight - el.scrollTop - el.clientHeight < 160) el.scrollTop = el.scrollHeight;
  }, []);

  useEffect(() => {
    const el = scroller.current;
    if (el && started) el.scrollTo({ top: el.scrollHeight, behavior: reduced() ? 'auto' : 'smooth' });
  }, [chat.entries.length, started]);

  const ask = useCallback(async (text, kind) => {
    const q = text.trim();
    if (!q || busy) return;
    const cid = currentId;
    const eid = nid();
    const k = kind || pickKind(q);
    setDraft('');
    setDrawer(false);
    setChats((cs) => cs.map((c) => (c.id !== cid ? c : {
      ...c,
      title: c.entries.length ? c.title : q.slice(0, 32),
      entries: [...c.entries, { id: eid, q, lines: [], status: 'thinking' }],
    })));
    try {
      const history = (chats.find((c) => c.id === cid) || { entries: [] }).entries;
      const ctrl = new AbortController();
      abortRef.current = ctrl;
      const timer = setTimeout(() => ctrl.abort(), 20000);
      let reply;
      try {
        reply = onAsk
          ? await onAsk({ text: q, kind: k, model: model.id, chatId: cid, history })
          : await apiAsk({ text: q, kind: k, model: model.id, history }, user, ctrl.signal);
      } finally {
        clearTimeout(timer);
        if (abortRef.current === ctrl) abortRef.current = null;
      }
      if (!mountedRef.current) return;
      const lines = reply && reply.lines && reply.lines.length ? reply.lines : [{ type: 'hand', text: 'Hmm, I have nothing to write yet. Try asking again.' }];
      patchEntry(cid, eid, () => ({ lines, status: activeRef.current === cid ? 'writing' : 'done' }));
    } catch {
      if (!mountedRef.current) return;
      patchEntry(cid, eid, () => ({ lines: [{ type: 'hand', text: 'Something went wrong. Please try again.' }], status: 'writing' }));
    }
  }, [busy, currentId, chats, model.id, onAsk, user, patchEntry]);

  const played = useCallback((eid) => {
    setChats((cs) => cs.map((c) => ({ ...c, entries: c.entries.map((e) => (e.id === eid ? { ...e, status: 'done' } : e)) })));
  }, []);
  const pick = useCallback((eid, p) => {
    setChats((cs) => cs.map((c) => ({ ...c, entries: c.entries.map((e) => (e.id === eid ? { ...e, picked: p } : e)) })));
  }, []);

  const newChat = () => {
    if (!started) { setDrawer(false); return; }
    const c = { id: nid(), title: 'New chat', entries: [] };
    setChats((cs) => [c, ...cs.filter((x) => x.entries.length || x.id === currentId)]);
    setActiveId(c.id);
    setDrawer(false);
  };
  const openChat = (id) => {
    setChats((cs) => cs.map((c) => ({ ...c, entries: c.entries.map((e) => (e.status === 'writing' ? { ...e, status: 'done' } : e)) })));
    setActiveId(id);
    setDrawer(false);
  };

  const composer = (
    <Composer value={draft} setValue={setDraft} onSend={(t) => ask(t)} model={model} models={models} setModel={setModelId} busy={busy} autoFocus />
  );

  return (
    <div className="wqt" data-theme={theme} data-started={started ? 'true' : 'false'} style={{ '--wqt-pen': model.color }}>
      <section className="wqt-stage" aria-label="AI Tutor">
        <header className="wqt-bar">
          <span className="wqt-bar-t"><Icon d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" size={16} />AI Tutor</span>
          <button type="button" className="wqt-bar-b" onClick={() => setDrawer(true)} aria-label="Open chat history"><Icon d="M4 5h16v11H9l-5 4z" size={19} /></button>
        </header>

        <div className="wqt-scroll" ref={scroller}>
          {!started ? (
            <div className="wqt-fresh">
              <svg className="wqt-spark" viewBox="0 0 64 64" aria-hidden="true">
                <defs><linearGradient id="wqt-g" x1="0" y1="0" x2="1" y2="1"><stop stopColor="#E5384D" /><stop offset="1" stopColor="#4F46E5" /></linearGradient></defs>
                <circle cx="32" cy="32" r="28" fill="none" stroke="url(#wqt-g)" strokeWidth="3.5" />
                <path d="M32 14l5 13 13 5-13 5-5 13-5-13-13-5 13-5z" fill="#4F46E5" />
              </svg>
              <h1>Hey {firstName}, <mark>welcome back</mark></h1>
              <p>Ask anything. {models.map((m) => m.label).join(' and ')} are ready.</p>
              <div className="wqt-fresh-comp">{composer}</div>
              <div className="wqt-chips">
                {CHIPS.map((c) => <button key={c} type="button" disabled={busy} onClick={() => ask(c)}>{c}</button>)}
              </div>
            </div>
          ) : (
            <div className="wqt-wrap">
              <div className="wqt-nb" aria-live="polite">
                <div className="wqt-spir" aria-hidden="true" />
                <div className="wqt-hd"><span>Waraq notebook</span><span>{new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span></div>
                {chat.entries.map((e, i) => <Entry key={e.id} entry={e} index={i} onPlayed={played} onPick={pick} onTick={toBottom} />)}
                <div className="wqt-sep" />
              </div>
              <aside className="wqt-tools" aria-label="Tutor tools">
                <div className="wqt-stag">Tutor tools</div>
                {TOOLS.map((t) => (
                  <button key={t.kind} type="button" className={`wqt-stk is-${t.tone}`} disabled={busy} onClick={() => ask(t.label, t.kind)}>
                    <b>{t.label}</b><span>{t.sub}</span>
                  </button>
                ))}
                <div className="wqt-tip">Switch tutor below to hear from {models.find((m) => m.id !== model.id)?.label || model.label}.</div>
              </aside>
            </div>
          )}
        </div>

        {started && <div className="wqt-dock">{composer}</div>}
      </section>

      {drawer && <button type="button" className="wqt-scrim" aria-label="Close chat history" onClick={() => setDrawer(false)} />}
      <aside className={`wqt-hist${drawer ? ' is-open' : ''}`} aria-label="Chat history">
        <div className="wqt-hh">
          <Icon d="M12 2l2.4 7.6L22 12l-7.6 2.4L12 22l-2.4-7.6L2 12l7.6-2.4z" size={16} />
          <span>AI Tutor</span>
          {drawer && <button type="button" className="wqt-ib" onClick={() => setDrawer(false)} aria-label="Close"><Icon d="M6 6l12 12M18 6L6 18" size={16} /></button>}
          {!drawer && onHome && <button type="button" className="wqt-ib" onClick={onHome} aria-label="Home"><Icon d="M3 11l9-8 9 8v9H4z" size={16} /></button>}
        </div>
        <button type="button" className="wqt-newc" onClick={newChat}><Icon d="M12 5v14M5 12h14" size={16} />New chat</button>
        <div className="wqt-hl">
          {chats.map((c) => (
            <button key={c.id} type="button" className={`wqt-hi${c.id === currentId ? ' is-on' : ''}`} aria-current={c.id === currentId ? 'true' : undefined} onClick={() => openChat(c.id)}>
              <Icon d="M4 5h16v11H9l-5 4z" size={15} sw={1.8} /><span>{c.title}</span>
            </button>
          ))}
        </div>
        <div className="wqt-me">
          <div className="wqt-av">{initials}</div>
          <div><b>{displayName}</b><span>{subtitle}</span></div>
        </div>
      </aside>
    </div>
  );
}
