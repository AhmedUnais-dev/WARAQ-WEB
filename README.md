# WARAQ — web app

Single-page React (Vite) app for Sindh Board students: subjects, MCQ practice, past papers, AI Tutor, Weak Spot Radar, leaderboard/streak — plus the **Exam Coach** (syllabus-driven study plan + a two-agent question sheet).

- Product spec: `docs/PRD.md`
- Agent notes / standing rules: `AGENTS.md`
- Backend: Vercel serverless functions in `api/` (Firebase Auth ID-token verified, per-user rate limits, Gemini)

## Scripts

```bash
npm run dev      # Vite dev server
npm run build    # production build (Exam Coach ships as its own lazy chunk)
npm run lint     # oxlint
npm test         # node --test test/*.test.js  (planner, sheet, reminders, nightly rules, coach agents)
npm run preview  # serve the built dist
```

## Deployment status (owner-confirmed, Dec 2026)

- **`firestore.rules` is deployed to Firebase** — `studyPlans/{uid}` (own-doc) plus the `/users` whitelist fields `lastActiveAt`, `emailReminders`, `lastReminder`.
- **Vercel Production env vars are created** (names only — values set by the owner, never printed or requested):
  `GEMINI_VERTEX_KEY`, `GEMINI_KEY`, `GEMINI_MODEL`, `FIREBASE_SERVICE_ACCOUNT`, `CRON_SECRET`, `UNSUBSCRIBE_SECRET`, `APP_URL`, `MAIL_USER`, `MAIL_APP_PASSWORD`, `MAIL_FROM_NAME`.
- **Key split (Option A):** AI Tutor and AI MCQ use **`GEMINI_KEY` (AI Studio)**; **`GEMINI_VERTEX_KEY` (Vertex AI)** is used **only by the Exam Coach** route `POST /api/coach`.
- **Crons:** `/api/cron/reminders` at `0 13 * * *` (6 PM PKT) and `/api/cron/nightly` at `0 21 * * *` (2 AM PKT), both guarded by `CRON_SECRET` (Vercel sends it as a Bearer header).
- **Mail:** Gmail SMTP via app password; display name from `MAIL_FROM_NAME`.
- **Still owner-side:** Vercel redeploy after a push, browser pass, cron 401/200 check, unsubscribe check, Google Cloud credits check.
