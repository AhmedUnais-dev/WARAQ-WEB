# AGENTS.md

## Git / branch
- **Always push to `main`** — it is the only branch and the GitHub/Vercel default. `master` was deleted (was a duplicate of `main`); do NOT reintroduce it.
- Verify branch before committing/pushing: `git branch --show-current` should print `main`.

## Commands
- `npm run dev` — Vite dev server (HMR)
- `npm run build` — production build
- `npm run lint` — **oxlint** (not ESLint); config in `.oxlintrc.json`
- `npm run preview` — serve production build

No test framework is configured. Verify changes with `npm run lint` then `npm run build`.

## Environment / secrets
- **`FIREBASE DATA BASE KEY.json` (anywhere on disk, e.g. Downloads) is the user's private Firebase credential — a SECRET. NEVER read, inspect, print, upload, commit, or modify it, even if the user mentions it. Do not touch it, period.**
- All config is read from `.env` via `import.meta.env.VITE_*` (Firebase keys). `.env` is gitignored and contains secrets — never read, print, or commit it.
- Vite only exposes env vars prefixed `VITE_`. Any client-side secret must use that prefix.
- **App Check is NOT used** — reCAPTCHA Enterprise was removed (the misconfigured key caused 400 loops and Auth App Check token-retrieval errors). `src/firebase.js` references no `app-check`/`VITE_RECAPTCHA_SITE_KEY` code. Security relies on Firestore rules (bounded stat/history writes, own-doc reads, bounded lists) + per-endpoint Firebase ID-token verification and rate limiting. Do NOT re-add App Check without a key valid for the deployed domain.
- **AI keys are SERVER-SIDE ONLY now.** `GEMINI_KEY`/`GROQ_KEY` (no `VITE_` prefix) live in Vercel env, read only by `api/` functions — they never ship to the browser bundle. Do NOT reintroduce `VITE_GEMINI_KEY`/`VITE_GROQ_KEY` in `src/`, or the keys leak into the bundle again.

## Serverless AI proxy (Vercel Functions)
- `api/ai-chat.js` (AI Tutor) and `api/ai-mcq.js` (MCQ generation) proxy Gemini → Groq. They hold the keys, require a **Firebase ID token** (`Authorization: Bearer`, verified via `firebase-admin` using only `VITE_FIREBASE_PROJECT_ID` — no service account needed), and rate-limit per UID in-memory (`_utils.js`).
- **Branded models**: **Apex = Gemini**, **Flare = Groq** (user-switchable in the UI, persisted in localStorage `waraq_ai_model`). Client sends `model: "apex" | "flare"` in the body; server whitelists it (default `apex`). AI Tutor quota: Apex **25 msgs / 3h**, Flare **30 msgs / 2h**. MCQ quota (when wired): Apex **80 / 3h**, Flare **100 / 2h**. Quotas are **durable** — `modelQuota` in `api/_utils.js` writes to Firestore `/rateLimits/{model:uid}` via the **admin SDK** (fails OPEN to in-memory if the credential is missing or on error, never blocks the app). `firestore.rules` denies all client access to `/rateLimits`.
- Client calls `fetch("/api/ai-chat")` / `fetch("/api/ai-mcq")` with the token from `getAuthIdToken()` (`src/firebase.js`). The client no longer calls Gemini/Groq directly; if the fetch fails it falls back to the static pool (MCQ) or a friendly message (AI Tutor).
- `api/package.json` holds server-only deps (`firebase-admin`); Vercel installs it separately. It is NOT bundled into the client.
- Verify after changes: client bundle must NOT contain `generativelanguage.googleapis.com`, `api.groq.com`, `GEMINI_KEY`, or `GROQ_KEY` (`npm run build`, then grep `dist/assets/*.js`).

## Architecture
- Plain JS/JSX React + Vite app (no TypeScript, no router lib). Routing is hand-rolled via a `screen` state in `src/App.jsx` (`loading | landing | auth | dashboard`); `onAuthStateChanged` in `src/firebase.js` is the single source of truth for navigation.
- App.jsx auth listener: shows a zeros-only fallback profile immediately, then fetches the real profile with **retries** (signup write race); stale resolves are dropped via an `expectedUidRef` uid guard (logout/account-switch race). There is an 8s watchdog that un-sticks the `loading` screen. Google's "Complete your profile" overlay data is persisted via `updateUserProfile`.
- `src/firebase.js` exports a local-timezone `dayStr()` helper — **never** derive "YYYY-MM-DD" strings from `toISOString()` (that's UTC and shifts dates for PKT 00:00–05:00).
- Quiz generation fallback chain in `src/MCQPractice.jsx` and `src/AITutor.jsx`: **Gemini → Groq → static local pool** (`src/mcqPool.js`). Keep this order and timeout handling if you touch either. MCQPractice: AI `correct` index is validated (integer 0–3), option prefixes stripped, one single-slot `scheduleNextRef` advance scheduler (answer + runout can't double-fire), result persist retried once with a save-status banner, and the generating screen has a Cancel button.
- **Shared MCQ pool (`/mcqPool`)**: every AI-generated MCQ is saved to the Firestore `mcqPool` collection **server-side only** (`api/ai-mcq.js` → `savePoolQuestion` in `api/_utils.js`), tagged with subject/grades/difficulty/chapter + a `key` (`subject::grade::difficulty`). Clients can only READ it (`getSharedPool` in `src/firebase.js`, `where("key","==",...)` + `limit(100)` — no composite indexes; rules at the `mcqPool` block deny all client writes). `getFromPool` merges shared + localStorage (`waraq_mcq_pool`) + static `mcqPool.js`, deduped by normalized question text. Server writes need the **admin service account credential** (configured in Vercel); if it is missing, pool writes silently skip (degrade, no failure). One-time localStorage backfill fires per user via `api/backfill-pool.js` (flag `waraq_pool_backfilled_<uid>`). Anti-repeat: seen questions tracked per user (`waraq_seen_questions_<uid>`, cap 400) and fed to the AI prompt + filtered out of pool reads.

## Firestore rules (`firestore.rules`)
Runtime Realtime rejections come from this file, not the client — client writes must match it exactly or silently fail:
- `/users/{uid}`: create requires the exact full field set, all-zero initial stats; update only allows own doc.
- **Privacy**: `/users/{uid}` reads are own-only — emails/`createdAt` never leave the owner's doc. Leaderboard reads come from the separate `/public/{uid}` collection (mirrors name/school/board/grade/points/quizzesCompleted/correctAnswers; `getLeaderboard` queries it). Legacy signups are backfilled on next profile load via `ensurePublicProfile` (`src/App.jsx`), and `updateUserProfile` mirror deltas/fields with `mutatePublicDoc`. **Quiz saves are client-side + rules-guarded**: `saveQuizResult` (`src/firebase.js`) runs a single transaction that writes `/users` stat increments + the immutable `users/{uid}/quizHistory` record + the `/public` mirror. `firestore.rules` bound the deltas (points +≤2000, quizzesCompleted +≤1, correctAnswers +≤100) and make history immutable after create, so a tampering client cannot farm unbounded points. `api/save-quiz.js` (server-authoritative) is kept but NOT called by the client anymore.
- **Anti-cheat**: `email`/`createdAt` are strict-immutable; stat fields (`points`, `quizzesCompleted`, `correctAnswers`) are **bounded client writes** — the rules cap per-save deltas (+2000/+1/+100) and every save runs in a single transaction, so a client can earn at most the quiz maximum and cannot set values arbitrarily. `/quizHistory` docs are client-created but strictly shaped and immutable after create (update/delete denied; re-creating the same quizId is a no-op), so history cannot be backdated or altered post-hoc — only bounded on creation.
- `/quizHistory/{docId}`: immutable after create (no update/delete); **list reads capped at `request.query.limit <= 200` — every collection query in the app must set an explicit `.limit()`** (`getAllQuizDates`, `getQuizStats` use 200). NOTE: this top-level list rule cannot be user-scoped in the rules language (WHERE clauses aren't visible to rules); the only airtight fix is a `/users/{uid}/quizHistory` subcollection migration — app queries DO filter by owner uid today.
- `getQuizStats` (accuracy/correct aggregates and recent activity) is the dashboard source of truth — accuracy = correct ÷ total questions, never >100%.
- Change a rule → deploy it in the Firebase console too; adding a client field without a matching rule breaks writes.

## Leaderboard
- `getLeaderboard` uses a single `orderBy("points","desc")` (automatic index) with **client-side** board/grade filtering — no composite indexes to deploy.

## Curriculum & MCQs
- `src/curriculum.js` is the authoritative Sindh Board (BSEK/BIEK) chapter data; `getSubjectsForUser`/`getChaptersForSubject` override per grade/stream. `scripts/generate-mcq-pool.js` duplicates this curriculum — keep both in sync if curriculum changes.
- `GRADES_11_12` (curriculum.js + generator) includes `English`, `Urdu`, `Islamiyat`, and `Pakistan Studies` chapters. In the generator, grade 12 resolves Islamiyat → Pakistan Studies; the CS stream generates Physics **and** Statistics (OR elective); Commerce = Accounting, Business Mathematics, Commercial Geography, Banking & Business Statistics.
- `scripts/generate-mcq-pool.js` is a one-off batch tool (needs `VITE_GEMINI_KEY`/`GEMINI_KEY`) that writes `data/mcq-pool.json` — it does NOT build into the app; the app uses the hardcoded `src/mcqPool.js` pool as runtime fallback. A failed combo is only marked `generated` if ≥1 question succeeded (resume-safe).
- `src/mcqPool.js`: subject names must match curriculum exactly (`Pakistan Studies`, not `Pak Studies`). Entries may carry a `grades: [11,12]` tag and are filtered by `getFromPool(subject, grade)` in `MCQPractice.jsx` (untagged entries match every grade; falls back to subject-only if grade-tagging leaves nothing).
