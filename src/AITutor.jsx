// src/AITutor.jsx — AI Tutor notebook screen (from the "ai-tutor v3" zip),
// wired locally to our real /api/ai-chat:
//   * onAsk defaults to apiAsk(): Firebase token, Apex/Flare, the per-model
//     rate limits (Apex 25/3h, Flare 30/2h →429 + countdown), Stop-signal
//     handling, 20s timeout, quota/session/connectivity messages
//   * chats + model choice persist in localStorage (old-format chats migrate)
//   * theme comes from the shell's dark-mode state via the theme prop
//     (v3 CSS also follows body.dark-mode directly as a fallback)
import { useCallback, useEffect, useRef, useState } from 'react';
import './AITutor.css';
import { getAuthIdToken } from './firebase';

/*
  <AITutor
    user={{ name, grade, stream, initials?, subtitle? }}
    theme="light" | "dark"            optional. If omitted the page follows [data-theme="dark"], .dark or body.dark-mode
    models={[{ id, label, color }]}   optional, defaults to Apex (blue) and Flare (orange)
    initialChats={[{ id, title, entries: [] }]}   optional
    onAsk={async ({ text, kind, model, chatId, history, messages, previousStopped, signal }) => ({ lines: [...] })}
    onChatsChange={(chats) => {}}      optional; defaults to localStorage persistence
    onDeleteChat={(id) => {}}          optional
    maxChats={10}                      optional cap (delete buttons let users free a slot)
    onHome={() => {}}                  optional, shows the home icon in the history panel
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

const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁻': '−', '⁺': '+' };
const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9' };
// Caveat has no superscript glyphs, so 10¹⁴ and 10^14 are drawn as real <sup> / <sub>.
function rich(str) {
  return str.split(/(\^\{?-?\d+\}?|[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+|[₀₁₂₃₄₅₆₇₈₉]+)/).map((part, i) => {
    if (!part) return null;
    if (/^\^/.test(part)) return <sup key={i} className="wqt-sup">{part.replace(/[\^{}]/g, '').replace('-', '−')}</sup>;
    if (/^[⁰¹²³⁴⁵⁶⁷⁸⁹⁻⁺]+$/.test(part)) return <sup key={i} className="wqt-sup">{[...part].map((c) => SUP[c]).join('')}</sup>;
    if (/^[₀₁₂₃₄₅₆₇₈₉]+$/.test(part)) return <sub key={i} className="wqt-sub">{[...part].map((c) => SUB[c]).join('')}</sub>;
    return part;
  });
}

/** Turns the saved entries into chat messages for your AI. A stopped answer is flagged so the AI knows. */
export function historyToMessages(history = []) {
  const out = [];
  history.forEach((e) => {
    if (e.status && e.status !== 'done') return;
    out.push({ role: 'user', content: e.q });
    const who = e.model ? `[Answered by ${e.model}] ` : '';
    const text = (e.lines || [])
      .map((l) => (l.type === 'options' ? l.options.map((o, i) => `${'ABCDEF'[i]}. ${o}`).join('  ') : (l.text || '').replace('{ok}', '')))
      .join('\n');
    out.push({ role: 'assistant', model: e.model, content: who + text + (e.stopped ? '\n[The student stopped this answer before it finished.]' : '') });
  });
  return out;
}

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

// Default onAsk: call the API and shape the reply into notebook lines.
// The component's AbortSignal (Stop button) cancels the fetch; our own 20s
// timer aborts an internal controller, so a timeout still resolves the entry
// instead of leaving it stuck on "thinking".
async function apiAsk({ text, kind, model, history, messages, previousStopped, signal }, user) {
  if (text.length > MAX_MSG_LEN) {
    return { lines: [{ type: 'hand', text: 'Message too long. Please keep questions under 1000 characters.' }] };
  }
  const ctrl = new AbortController();
  const linkAbort = () => ctrl.abort();
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener('abort', linkAbort, { once: true });
  }
  const timer = setTimeout(() => ctrl.abort(), 20000);
  try {
    const token = await getAuthIdToken();
    if (!token) return { lines: [{ type: 'hand', text: 'Sign in to chat with the AI Tutor.' }] };
    // v3 hands us [{role, content}]; /api/ai-chat reads [{role, text}].
    const apiMessages = (messages && messages.length ? messages : historyToMessages(history))
      .slice(-MAX_HISTORY_TURNS)
      .map((m) => ({ role: m.role, text: m.content }));
    // previousStopped: the "[The student stopped…]" marker already sits in the
    // stopped answer; add the README's "pick up or ask what I want" nudge here.
    apiMessages.push({
      role: 'user',
      text: previousStopped
        ? `${text}\n\n(My last answer was stopped by me — continue from where it stopped, or ask what I want instead.)`
        : text,
    });
    const res = await fetch('/api/ai-chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      // Only the fields /api/ai-chat reads (grade/stream) — never ship the
      // whole profile (school, email, points, streaks) to the API.
      body: JSON.stringify({
        messages: apiMessages,
        user: user ? { grade: user.grade, stream: user.stream } : user,
        model,
      }),
      signal: ctrl.signal,
    });
    const data = await res.json().catch(() => null);
    // Rate limits: server enforces Apex 25 msgs/3h and Flare 30 msgs/2h.
    if (res.status === 429) {
      if (data?.quotaResetsInMs) {
        const mins = Math.ceil(data.quotaResetsInMs / 60000);
        const h = Math.floor(mins / 60);
        const m = mins % 60;
        return { lines: textToLines(`You've hit your ${MODEL_NAMES[model] || 'AI'} limit. It resets in ${h > 0 ? `${h}h ` : ''}${m}m.`) };
      }
      return { lines: textToLines("You're sending too many messages. Please wait a moment.") };
    }
    // Specific statuses before the generic "check your internet" fallback —
    // a dropped session is not a connectivity problem.
    if (res.status === 401) {
      return { lines: textToLines('Your session has expired. Sign in again to keep chatting with the AI Tutor.') };
    }
    if (res.status === 400) {
      return { lines: textToLines(data?.error || "That message couldn't be processed. Try rephrasing your question.") };
    }
    if (data?.ok && data.text) {
      return { lines: textToLines(data.text, { tick: kind === 'solution' }) };
    }
    return { lines: textToLines("I'm having trouble connecting right now. Please check your internet and try again.") };
  } catch (err) {
    if (signal?.aborted) throw err; // Stop pressed — the component already kept the partial answer
    if (ctrl.signal.aborted) return { lines: textToLines('This is taking too long. Please try again.') }; // our 20s timer
    return { lines: textToLines("I'm having trouble connecting right now. Please check your internet and try again.") };
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', linkAbort);
  }
}

// ── Persistence (ported from the previous screen) ──────────────────────────
// The first screen stored { id, title, messages: [{role,text}] }; later ones
// use { id, title, entries: [{id,q,lines,status,model,stopped}] }. Convert so
// history survives, keeping the ink colour and the Stopped-by-you marker.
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
      .filter((e) => e && e.q && Array.isArray(e.lines) && (e.lines.length || e.stopped))
      .map((e) => ({
        id: e.id || nid(),
        q: e.q,
        lines: e.lines,
        status: 'done',
        ...(e.model ? { model: e.model } : {}),
        ...(e.stopped ? { stopped: true } : {}),
        ...(e.picked != null ? { picked: e.picked } : {}),
      })),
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
// Called by the component's onChatsChange with finished entries only, so a
// half-written reply is never saved.
function saveChats(chats) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chats));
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

function HandLine({ text, math, active, onDone, onTick, onProgress, instant, pace = 22 }) {
  const hasTick = text.includes('{ok}');
  const plain = text.replace('{ok}', '').trimEnd();
  const [n, setN] = useState(active && !instant && !reduced() ? 0 : plain.length);
  const done = useRef(onDone);
  const tick = useRef(onTick);
  const prog = useRef(onProgress);
  useEffect(() => {
    done.current = onDone;
    tick.current = onTick;
    prog.current = onProgress;
  });

  const quick = instant || reduced();
  useEffect(() => {
    if (!active) return undefined;
    let t;
    if (quick) {
      t = setTimeout(() => done.current && done.current(), 60);
      return () => clearTimeout(t);
    }
    let i = 0;
    const step = () => {
      i += 1;
      setN(i);
      if (prog.current) prog.current(i);
      if (tick.current) tick.current();
      if (i >= plain.length) {
        t = setTimeout(() => done.current && done.current(), 140);
      } else {
        t = setTimeout(step, plain[i - 1] === ' ' ? pace * 0.36 : pace);
      }
    };
    t = setTimeout(step, 30);
    return () => clearTimeout(t);
  }, [active, quick, plain, pace]);

  const count = quick ? plain.length : n;
  const typing = active && count < plain.length;
  return (
    <div className="wqt-row">
      <span className={`wqt-hw${math ? ' is-math' : ''}${plain.length > 90 ? ' is-long' : ''}`}>
        {rich(plain.slice(0, count))}
        {typing && <i className="wqt-caret" />}
        {hasTick && count >= plain.length && <Tick />}
      </span>
    </div>
  );
}

const isItem = (l) => !!l && l.type !== 'options' && /^\s*(\d{1,2}[.)]\s|[-•*]\s|Q\d{1,2}[.):]\s)/.test(l.text || '');
// One blank ruled row after a long paragraph, and before a new numbered / bulleted item that follows
// a non-item line (an intro sentence, or a "Your answer:" line). Items in an unbroken list stay tight.
function gapAfter(lines, i) {
  const l = lines[i];
  const next = lines[i + 1];
  if (!l || !next || l.type === 'options') return false;
  if (l.text && l.text.length > 90) return true;
  return isItem(next) && !isItem(l);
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

function Entry({ entry, index, color, onPlayed, onPick, onTick, onProgress }) {
  const writing = entry.status === 'writing';
  const [shown, setShown] = useState(entry.status === 'done' ? entry.lines.length : 0);
  const lines = entry.lines;
  const finished = useRef(false);
  const [skipped, setSkipped] = useState(false);
  const total = lines.reduce((n, l) => n + (l.text ? l.text.length : 0), 0);
  const pace = Math.max(3, Math.min(22, 6000 / Math.max(total, 1)));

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
    <div className="wqt-entry" style={{ '--pen': color }} onClick={() => writing && !skipped && setSkipped(true)}>
      <div className="wqt-row">
        <span className="wqt-q"><small>Q{index + 1}.</small>{entry.q}</span>
      </div>
      <div className="wqt-row">
        <span className="wqt-tag"><Icon d="M4 20l4-1 11-11-3-3L5 16z" size={11} sw={2.4} />Waraq tutor</span>
        {writing && !skipped && lines.length > 0 && shown < lines.length && <button type="button" className="wqt-skip" onClick={(e) => { e.stopPropagation(); setSkipped(true); }}>Tap to skip</button>}
      </div>
      {entry.status === 'thinking' && (
        <div className="wqt-row" aria-label="Tutor is writing">
          <span className="wqt-think"><i /><i /><i /></span>
        </div>
      )}
      {lines.slice(0, visible).map((l, i) => [
        l.type === 'options' ? (
          <Options key={i} line={l} picked={picked} onPick={(p) => onPick(entry.id, p)} />
        ) : (
          <HandLine
            key={i}
            text={l.text}
            math={l.type === 'math'}
            active={writing && i === shown}
            instant={!writing || skipped}
            pace={pace}
            onDone={() => setShown((s) => (s === i ? i + 1 : s))}
            onTick={onTick}
            onProgress={(c) => onProgress && onProgress(entry.id, i, c)}
          />
        ),
        gapAfter(lines, i) && (!writing || i < shown) ? <div key={`g${i}`} className="wqt-gap" /> : null,
      ])}
      {entry.stopped && <div className="wqt-row"><span className="wqt-stopped">Stopped by you</span></div>}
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

function Composer({ value, setValue, onSend, onStop, model, models, setModel, busy, autoFocus }) {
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
        {busy ? (
          <button type="button" className="wqt-send is-stop" aria-label="Stop writing" title="Stop" onClick={onStop}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="3" fill="currentColor" /></svg>
          </button>
        ) : (
          <button type="submit" className={`wqt-send${ready ? ' is-ready' : ''}`} aria-label="Send" disabled={!ready}>
            <Icon d="M12 19V5M5 12l7-7 7 7" sw={2.4} />
          </button>
        )}
      </div>
    </form>
  );
}

/* ---------- page ---------- */
export default function AiTutor({
  user = { name: 'Student', initials: 'ST', subtitle: 'Waraq AI Tutor' },
  theme,
  models = DEFAULT_MODELS,
  initialChats,
  onAsk,
  onHome,
  onChatsChange = saveChats,
  onDeleteChat,
  maxChats = 10,
}) {
  const [chats, setChats] = useState(() => {
    const saved = initialChats && initialChats.length ? initialChats : loadChats();
    return saved.length ? saved : [{ id: nid(), title: 'New chat', entries: [] }];
  });
  const [activeId, setActiveId] = useState(() => (initialChats && initialChats.length ? initialChats[0].id : null));
  const [modelId, setModelId] = useState(loadModel);
  const [draft, setDraft] = useState('');
  const [drawer, setDrawer] = useState(false);
  const [confirmId, setConfirmId] = useState(null);
  const scroller = useRef(null);
  const activeRef = useRef(null);

  useEffect(() => { saveModel(modelId); }, [modelId]);

  const first = chats[0] && chats[0].id;
  const currentId = activeId || first;
  useEffect(() => { activeRef.current = currentId; });
  const chat = chats.find((c) => c.id === currentId) || chats[0];
  const model = models.find((m) => m.id === modelId) || models[0];
  const started = chat.entries.length > 0;
  const busy = chats.some((c) => c.entries.some((e) => e.status === 'thinking' || e.status === 'writing'));

  const displayName = user.name || 'Student';
  const firstName = displayName.split(' ')[0] || 'there';
  const initials = user.initials || displayName.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase() || 'ST';
  const subtitle = user.subtitle || 'Waraq AI Tutor';

  useEffect(() => {
    if (!onChatsChange) return;
    // Only finished entries are handed out, so a half-written reply is never saved.
    onChatsChange(chats.map((c) => ({ ...c, entries: c.entries.filter((e) => e.status === 'done') })));
  }, [chats, onChatsChange]);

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

  const abortRef = useRef(null);
  // Unmount: cancel the in-flight request (don't waste the API call or patch
  // state on a dead component). apiAsk rethrows the abort, and ask() ignores it.
  useEffect(() => () => { abortRef.current?.abort(); }, []);
  const progRef = useRef({});
  const onProgress = useCallback((eid, line, chars) => { progRef.current[eid] = { line, chars }; }, []);

  const ask = useCallback(async (text, kind) => {
    const q = text.trim();
    if (!q || busy) return;
    const cid = currentId;
    const eid = nid();
    const k = kind || pickKind(q);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    setDraft('');
    setDrawer(false);
    setChats((cs) => cs.map((c) => (c.id !== cid ? c : {
      ...c,
      title: c.entries.length ? c.title : q.slice(0, 32),
      entries: [...c.entries, { id: eid, q, lines: [], status: 'thinking', model: model.id }],
    })));
    try {
      const history = (chats.find((c) => c.id === cid) || { entries: [] }).entries;
      const last = history[history.length - 1];
      const askFn = onAsk || ((a) => apiAsk(a, user));
      const reply = await askFn({ text: q, kind: k, model: model.id, chatId: cid, history, messages: historyToMessages(history), previousStopped: !!(last && last.stopped), signal: ctrl.signal });
      if (ctrl.signal.aborted) return;
      const lines = reply && reply.lines && reply.lines.length ? reply.lines : [{ type: 'hand', text: 'Hmm, I have nothing to write yet. Try asking again.' }];
      patchEntry(cid, eid, () => ({ lines, status: activeRef.current === cid ? 'writing' : 'done' }));
    } catch {
      if (ctrl.signal.aborted) return;
      patchEntry(cid, eid, () => ({ lines: [{ type: 'hand', text: 'Something went wrong. Please try again.' }], status: 'writing' }));
    }
  }, [busy, currentId, chats, model.id, onAsk, user, patchEntry]);

  // Stop: cancels the request, keeps whatever was already written, and flags the entry so the AI knows on the next turn.
  const stop = useCallback(() => {
    if (abortRef.current) { abortRef.current.abort(); abortRef.current = null; }
    setChats((cs) => cs.map((c) => ({
      ...c,
      entries: c.entries.map((e) => {
        if (e.status !== 'thinking' && e.status !== 'writing') return e;
        const pr = progRef.current[e.id];
        let kept = [];
        if (e.status === 'writing' && pr) {
          kept = e.lines.slice(0, pr.line);
          const cur = e.lines[pr.line];
          if (cur && cur.text && pr.chars > 0) {
            const plain = cur.text.replace('{ok}', '').trimEnd();
            kept.push({ ...cur, text: pr.chars >= plain.length ? cur.text : `${plain.slice(0, pr.chars).trimEnd()}…` });
          }
        }
        return { ...e, lines: kept, status: 'done', stopped: true };
      }),
    })));
  }, []);

  const played = useCallback((eid) => {
    setChats((cs) => cs.map((c) => ({ ...c, entries: c.entries.map((e) => (e.id === eid ? { ...e, status: 'done' } : e)) })));
  }, []);
  const pick = useCallback((eid, p) => {
    setChats((cs) => cs.map((c) => ({ ...c, entries: c.entries.map((e) => (e.id === eid ? { ...e, picked: p } : e)) })));
  }, []);

  const atCap = chats.length >= maxChats;
  const deleteChat = (id) => {
    setConfirmId(null);
    setChats((cs) => {
      const next = cs.filter((c) => c.id !== id);
      return next.length ? next : [{ id: nid(), title: 'New chat', entries: [] }];
    });
    if (id === currentId) setActiveId(null);
    if (onDeleteChat) onDeleteChat(id);
  };
  const newChat = () => {
    if (!started) { setDrawer(false); return; }
    if (atCap) return;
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
    <Composer value={draft} setValue={setDraft} onSend={(t) => ask(t)} onStop={stop} model={model} models={models} setModel={setModelId} busy={busy} autoFocus />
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
                {chat.entries.map((e, i) => <Entry key={e.id} entry={e} index={i} color={(models.find((m) => m.id === e.model) || models[0]).color} onPlayed={played} onPick={pick} onTick={toBottom} onProgress={onProgress} />)}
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
        <button type="button" className="wqt-newc" onClick={newChat} disabled={started && atCap}><Icon d="M12 5v14M5 12h14" size={16} />New chat</button>
        {started && atCap && <p className="wqt-cap">Chat limit reached. Delete one to start a new chat.</p>}
        <div className="wqt-hl">
          {chats.map((c) => (
            <div key={c.id} className={`wqt-hrow${c.id === currentId ? ' is-on' : ''}`}>
              {confirmId === c.id ? (
                <div className="wqt-confirm" role="alertdialog" aria-label={`Delete ${c.title}?`}>
                  <span>Delete this chat?</span>
                  <button type="button" className="wqt-yes" onClick={() => deleteChat(c.id)}>Delete</button>
                  <button type="button" onClick={() => setConfirmId(null)}>Keep</button>
                </div>
              ) : (
                <>
                  <button type="button" className={`wqt-hi${c.id === currentId ? ' is-on' : ''}`} aria-current={c.id === currentId ? 'true' : undefined} onClick={() => openChat(c.id)}>
                    <Icon d="M4 5h16v11H9l-5 4z" size={15} sw={1.8} /><span>{c.title}</span>
                  </button>
                  <button type="button" className="wqt-del" aria-label={`Delete chat ${c.title}`} onClick={() => setConfirmId(c.id)}>
                    <Icon d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" size={15} sw={1.9} />
                  </button>
                </>
              )}
            </div>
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
