# WARAQ — Product Requirements Document (PRD)

> A concise, complete guide to what WARAQ is, what it does, and how the key systems work.
> Written to let a developer **or** a fresh AI agent on-board quickly and keep building safely.

---

## 1. Product Overview

WARAQ is a web study & practice app for **Sindh Board** students (BSEK / BIEK), grades **9–12**, covering
the four streams: **Pre-Engineering, Pre-Medical, Computer Science, Commerce**.

It helps students practice **MCQs** (AI-generated, from a shared pool, or a built-in static pool),
chat with an **AI Tutor**, see **weak subjects / chapters** with a radar chart, and stay motivated with a
**leaderboard** and **daily streak**.

---

## 2. Target Users

- Class 9–12 students in the Sindh Board system.
- Streams: Pre-Engineering, Pre-Medical, Computer Science, Commerce.
- Grades 11–12 also include English, Urdu, Islamiyat, and Pakistan Studies.

---

## 3. Tech Stack & Architecture

| Area | Choice |
|---|---|
| Frontend | React + Vite (plain JS/JSX, **no TypeScript**, **no router library**) |
| Routing | Hand-rolled `screen` state in `src/App.jsx` (`loading | landing | auth | onboarding | dashboard`) |
| Backend-as-a-Service | Firebase — Auth, Firestore (App Check NOT used; reCAPTCHA was removed) |
| Serverless | Vercel Functions (`api/`) for all AI + admin SDK work |
| Deploy | Git branch `main` → Vercel auto-deploy (never reintroduce `master`) |
| Verification | `npm run lint` (oxlint) + `npm run build` (no test framework) |

**Environment / secrets rules (critical):**
- Client reads only `VITE_*` vars from `.env` (gitignored).
- AI keys `GEMINI_KEY` / `GROQ_KEY` live on **Vercel only**, read only by `api/` functions — never in the bundle.
  Do **not** re-introduce `VITE_GEMINI_KEY` / `VITE_GROQ_KEY`.
- The Firebase service-account JSON (`FIREBASE DATA BASE KEY.json`) is a **private secret** — never read, print, upload, or commit.
- **App Check is NOT used** — reCAPTCHA Enterprise was removed. `src/firebase.js` references no `app-check`/`VITE_RECAPTCHA_SITE_KEY` code. Security relies on Firestore rules (bounded stat/history writes, own-doc reads, bounded lists) + per-endpoint Firebase ID-token verification and rate limiting.
- `api/package.json` holds server-only deps (`firebase-admin`); Vercel installs it separately. Not bundled client-side.

---

## 4. Auth & Profiles

- **Sign-in:** email/password + Google. `onAuthStateChanged` in `src/firebase.js` is the single source of truth for navigation.
- **Onboarding:** captures name, grade, stream, school, board. Google users get a "Complete your profile" overlay persisted via `updateUserProfile`.
- **Profile creation** must match `firestore.rules`: own-uid create with all-zero initial stats (`points`/`quizzesCompleted`/`correctAnswers` must be 0; the full field set is NOT required by the rule); updates only on own doc.
- **Public mirror:** `/users/{uid}` is private (own-only reads). Leaderboard data lives in `/public/{uid}`
  (name, school, board, grade, points, quizzesCompleted, correctAnswers), kept in sync by `ensurePublicProfile`,
  `saveQuizResult` and `updateUserProfile` (`mutatePublicDoc`).
- `App.jsx` retries profile fetch after signup (write race) with an `expectedUidRef` guard (logout/switch race) and an 8s loading watchdog.
- Use the local-timezone `dayStr()` helper — never `toISOString()` for "YYYY-MM-DD" (UTC shifts PKT dates at 00:00–05:00).

---

## 5. Shipped Features

### 5.1 Landing page
Marketing screen; “Get Started”, “Sign in”, and a dashboard entry for returning users.

### 5.2 Home Dashboard
- **Hero card** with stats: Points, Quizzes, Accuracy, Correct, Wrong (theme-aware colors).
- Quick-action cards (Study subjects / AI Tutor / Compete), recent topics, activity feed, daily-streak entry.
- Stats come from `getQuizStats` (accuracy = correct ÷ total questions, never >100%).

### 5.3 Subjects & Curriculum
- `src/curriculum.js` is the authoritative Sindh Board chapter data; `getSubjectsForUser` / `getChaptersForSubject`
  override per grade / stream.
- Per-chapter **heat** level (hot / medium / low) computed from quiz history.
- Keep `scripts/generate-mcq-pool.js` in sync with `curriculum.js` when curriculum changes.

### 5.4 MCQ Practice
Screenshot-worthy flow; details in §7. Wizard: class → stream (for 11–12) → subject → chapter → difficulty → question count.
Live summary card, progress, scoring, answer review, result banner, model picker (Flare/Apex).

### 5.5 AI Tutor
- Chat UI with welcome greeting, suggestion chips, message bubbles, typing indicator.
- History persisted in `localStorage`; `waraq_ai_model` remembers the chosen model.
- Generation via `api/ai-chat.js`; on total failure returns a friendly message (no static answers).
- Quota banners show remaining messages / reset time.

### 5.6 Past Papers
Paper listings for Sindh Board exams.

### 5.7 Leaderboard
- Reads `/public` with a single `orderBy("points","desc")` (automatic index); **client-side** board/grade filtering — no composite indexes.
- Highlights top rows and the current user.

### 5.8 Weak Spot Radar
- Recharts **RadarChart** + per-subject rows + expandable per-chapter bars from quiz history.
- Sections marked “needs work” / “strong”; practice CTA jumps to MCQ Practice; mobile-responsive layout.
- Accessible on mobile via the bottom-nav **Radar** tab.

### 5.9 Daily Streak
- Streak / best streak computed from quiz-history dates (`getAllQuizDates`), with fallback to stored user-doc streak fields.
- Badge progression based on days.

### 5.10 Account & Avatars
- Profile edit (name/school/board/grade/stream), **avatar picker** (fluentui-emoji 3D PNG set, with fallback initials), log out.

### 5.11 Dark Mode
- Persisted in `localStorage` (`waraq_dark`); applied **instantly on click** in `Dashboard.jsx`
  (toggles `.dark-mode` on `<html>` + `<body>` and mutates reactive color tokens in `theme.jsx`).
- Pre-applied at boot by an inline script in `index.html` → **no flash** on reload.
- `dark.css` holds scoped overrides under `body.dark-mode`; all color-token surfaces derive from `theme.jsx` `T`.
- Toggle location: **desktop sidebar** row (above Account). The mobile bottom nav currently has no dark toggle
  (partner moved it out to make room for the Radar tab).

---

## 6. AI Engine (shared approach)

**Branded models (no provider names in the UI):**
- **Apex** ⚡ = Gemini
- **Flare** 🔥 = Groq

Users switch models in AI Tutor (persisted `waraq_ai_model`) and MCQ Practice (persisted `waraq_mcq_model`, default **flare**, matching the reference design).

**Two Vercel functions:**
- `api/ai-chat.js` — AI Tutor chat.
- `api/ai-mcq.js` — MCQ generation.

Both:
- Require a **Firebase ID token** (`Authorization: Bearer`, verified via `firebase-admin` using `VITE_FIREBASE_PROJECT_ID` — no service account needed for verification).
- **Whitelist** `model: "apex" | "flare"` (default `apex`).
- Route `apex` → Gemini; `flare` → Groq, with **cross-fallback** to the other provider when one fails and quota allows.
- Enforce **durable per-model quotas** via `modelQuota` in `api/_utils.js` (writes `/rateLimits/{model:uid}` through the **admin SDK**; fails open to in-memory if the credential is missing — never blocks the app). 429 responses include `quotaResetsInMs`.

**Quotas:**
| Feature | Apex | Flare |
|---|---|---|
| AI Tutor | 25 msgs / 3h | 30 msgs / 2h |
| MCQ generation | 80 / 3h | 100 / 2h |

The client never calls Gemini/Groq directly — it fetches `/api/ai-chat` and `/api/ai-mcq` with the token from `getAuthIdToken()` (`src/firebase.js`).

---

## 7. MCQ Pool — generation, shared storage, and anti-repeat

### How a question gets generated (per-quiz flow)
1. User picks class → stream → subject → chapter → difficulty → count in the wizard.
2. Client builds the prompt (subject, chapter, grade, difficulty, board, **avoid-texts** from seen questions) and the chosen model.
3. `fetch("/api/ai-mcq")` → `api/ai-mcq.js` parses the questions JSON.
4. Client **validates** the AI `correct` index (integer 0–3), strips option letter prefixes, then starts the quiz.
5. Results persist to `quizHistory` + `users` (retry once + save-status banner); the generating screen has a **Cancel** button.

### Where questions come from (fallback chain: AI first, pools when AI is unavailable)
- **AI (server):** Gemini → Groq (whichever model is chosen first, other as fallback).
- **Static local pool:** `src/mcqPool.js` (+ `src/mcqPoolGrade10.js`) — bundled offline fallback when the AI path fails.
- **Shared + localStorage pools:** mixed in client-side before AI/gen below — see "Storage".

### Shared pool storage (the `/mcqPool` collection)
- **Every AI-generated MCQ is saved server-side only** by `api/ai-mcq.js` → `savePoolQuestion` (`api/_utils.js`).
- Tags: `subject`, `grades`, `difficulty`, `chapter` and a `key = subject::grade::difficulty` (used for lookup).
- Requires the **admin service account credential** (Vercel env). If missing, **pool writes silently skip** (degrade, no failure).
- **Clients can only READ it:** `getSharedPool` (`src/firebase.js`) queries `where("key","==",...)` +
  `limit(100)` — **no composite index needed**. `firestore.rules` denies **all client writes** to `mcqPool`.

### Pool merge order (client side)
`getFromPool(subject, grade)` combines:
1. **Shared Firestore** `mcqPool` → 2. **localStorage** (`waraq_mcq_pool`) → 3. **static** `mcqPool.js`.
Deduped by normalized question text. Entries may carry a `grades: [11,12]` tag and are filtered by grade
(untagged match every grade; falls back to subject-only if grade-tagging leaves nothing).

### One-time local backfill
`api/backfill-pool.js` pulls questions into the user's `localStorage` pool once per user
(flag `waraq_pool_backfilled_<uid>`).

### Anti-repeat
Seen questions are tracked per user (`localStorage` `waraq_seen_questions_<uid>`, cap 400), fed into the
AI prompt as avoid-texts and filtered out of pool reads.

### Batch pre-generation tool (dev-only, not in the app)
`scripts/generate-mcq-pool.js` (needs `GEMINI_KEY`) writes `data/mcq-pool.json` — it does **not** build into the
app (runtime fallback is the hardcoded `src/mcqPool.js`). A subject/grade/difficulty combo is only marked
`generated` if ≥1 question succeeded (resume-safe). Subject names must match `curriculum.js` exactly
(e.g. `Pakistan Studies`, not `Pak Studies`).

---

## 8. Data, Privacy & Anti-Cheat (Firestore rules)

**`/users/{uid}`**
- Create requires own uid and **all-zero initial stats** (`points == 0 && quizzesCompleted == 0 && correctAnswers == 0`); any other fields are allowed.
- Update only on own doc; reads own-only (emails/`createdAt` never leave the owner's doc).
- `email` / `createdAt` are **strict-immutable**.
- Bounded client stat deltas per save: `points` ≤ +2000, `quizzesCompleted` ≤ +1, `correctAnswers` ≤ +100. Everything runs in a **single transaction** (stat increments + history record + public mirror together), so a client can earn at most the quiz maximum and cannot set values arbitrarily. Profile-only updates keep all three at 0. Streak fields are also bounded (`currentStreak` +≤1/day or reset, ≤365; `longestStreak` ≤365; `lastActiveDate` string; `weeklyActivity` list ≤7).

**`/public/{uid}`**
- Same bounded client deltas (points ≤ +2000, quizzesCompleted ≤ +1, correctAnswers ≤ +100) plus profile-field typing. The first quiz may create this mirror in the same client transaction, so `create` bounds the absolute values (points 0–2000, quizzesCompleted ≤1, correctAnswers ≤100).

**`/users/{uid}/quizHistory/{docId}`**
- **Subcollection under each user** (per-user list protection is airtight — no top-level list).
- Owner read; owner list capped at `limit <= 200` — **every collection query must set an explicit `.limit()`** (`getAllQuizDates`, `getQuizStats` use 200).
- Client creates are allowed but **strictly shaped**: `subject` string (1–100 chars), `score` int 0–100, `total` int 1–100 (`score ≤ total`), `grade` string, `points` int 0–2000, `createdAt` timestamp.
- **Immutable after create** — `update`/`delete` denied; re-creating the same `docId` is a no-op, so history cannot be backdated or altered post-hoc (only bounded on creation).

**`/mcqPool`** — authed clients can `read`/`list` (list capped at 100); writes are server-only (`api/ai-mcq.js` → admin SDK `savePoolQuestion`), no client create/update/delete.

**`/rateLimits`** — deny-all block for clients; durable `modelQuota` writes come from the admin SDK (`api/_utils.js`, fails open to in-memory). **Block is present in the current `firestore.rules`** — it only takes effect once the file is deployed to the Firebase console.

> Changing a rule means deploying it in the Firebase console too; a client field without a matching rule breaks writes.

---

## 9. Verification checklist (for any change)

1. `npm run lint` — oxlint (warnings OK, no errors).
2. `npm run build` — must succeed.
3. If AI/module touched: `npm run build`, then grep `dist/assets/*.js` — must **not** contain
   `generativelanguage.googleapis.com`, `api.groq.com`, `GEMINI_KEY`, or `GROQ_KEY`.
4. Branch is always `main`; push via a single-line `-m` commit.

---

## 10. Pending / Roadmap

- **[User action]** Deploy the current `firestore.rules` to the Firebase console (Firestore → Rules). It contains the `/rateLimits` deny-all block, the `/users/{uid}/quizHistory` subcollection rules, the bounded client stat deltas, and immutable-history rules — none of these take effect until deployed. Until then, durable `modelQuota` degrades to in-memory and new client-side quiz saves may be denied by the older rules.
- Consider a mobile dark-mode toggle (currently desktop-sidebar only after the Radar tab took the bottom-nav slot).