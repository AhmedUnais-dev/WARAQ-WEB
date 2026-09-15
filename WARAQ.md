# WARAQ

Study & MCQ practice app for Sindh Board (BSEK/BIEK) students, classes 9–12.

## Features

- MCQ Practice — AI-generated questions (Apex / Flare) with a shared pool + offline fallback
- AI Tutor — chat with Gemini (Apex) or Groq (Flare)
- Subjects & chapters by grade and stream
- Past Papers, Leaderboard, Weak Spot Radar, Daily Streak
- Dark mode, avatar picker, dashboard stats

## Commands

```bash
npm run dev      # dev server
npm run build    # production build
npm run lint     # oxlint
npm run preview  # serve build
```

## Stack

React + Vite · Firebase (Auth / Firestore / App Check) · Vercel serverless AI proxy

Branch: `main` (Vercel auto-deploys). See `PRD.md` for the full product spec, `AGENTS.md` for dev guidelines.