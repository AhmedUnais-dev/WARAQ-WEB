<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-full-dark.svg">
    <img src="public/logo-full.svg" width="168" alt="Waraq">
  </picture>
</p>

<h1 align="center">WARAQ</h1>

<p align="center"><b>Pakistan's board exam prep, done right.</b></p>

<p align="center">
  Chapters ranked by exam frequency, an <b>Exam Coach</b> that actually does the work,<br>
  and a live leaderboard against students across Sindh — all in one place.
</p>

<p align="center">
  <a href="https://waraq-web-ten.vercel.app"><b>Live demo →</b></a>
    ·   BSEK & BIEK
    ·   Grades 9–12
    ·   Free, no card needed
</p>

<p align="center"><i>Built for <b>Agents of Change — DevFest Pakistan 2026</b></i></p>

![Waraq landing page](assets/landing.png)

---

## The Exam Coach — two agents, one paper

Most study apps hand you a schedule and wish you luck. WARAQ's **Exam Coach** is an
agent that does the work: it reads your past quizzes, decides what to study and what
to skip, builds the timetable, then **writes a question sheet and checks every answer
it wrote**.

<p align="center"><b>A second agent re-solves each answer.</b> Bad ones are thrown out before you ever see them.</p>

| Tell it your exam | Watch it work | Get the plan |
| :---: | :---: | :---: |
| ![Setup](assets/exam-coach-setup.png) | ![Agent run](assets/exam-coach-run.png) | ![Plan](assets/exam-coach-plan.png) |
| *Exam in 3 days, 3h a day — pick the subjects* | *7 steps, every one logged* | *Plan, skipped chapters, question sheet, agent log* |

**What happens next, in order:**

1. **Reads your past quizzes** — finds the chapters you keep missing
2. **Decides what to study and skip** — heavy marks first, weak subjects first
3. **Builds a timetable** — study, practice and breaks for every day
4. **Writes and checks questions** — *a second agent re-solves each answer*

> **The coach runs while you sleep.** A nightly agent at 2:00 AM reads your latest
> quizzes and rewrites tomorrow's plan.

---

## Everything else, in one place

### Dashboard

![Dashboard](assets/dashboard.png)

Your whole prep in one screen — today's chapters, streak, points, and what the coach
changed overnight.

### Subjects

![Subjects](assets/subjects.png)

Your syllabus ranked by exam frequency, so you know which chapters actually show up
on the paper.

### AI Tutor

![AI Tutor](assets/ai-tutor.png)

A tutor who writes in your margin — explains the exact thing you're stuck on, in the
moment, instead of dumping a wall of text.

### Past Papers

![Past Papers](assets/past-papers.png)

Ten years of BSEK and BIEK papers, read for you and sorted by chapter.

### Weak Spot Radar

![Weak Spot Radar](assets/weak-spot-radar.png)

The chapters quietly costing you marks — surfaced before the exam does.

### Leaderboard

![Leaderboard](assets/leaderboard.png)

You're not studying alone. Live rankings against students across Sindh.

### Daily Streak

![Streak](assets/streak.png)

Show up, keep the chain. Small daily reps beat one heroic night before the paper.

---

## Under the hood

| | |
| --- | --- |
| **Frontend** | React + Vite, single-page app |
| **Backend** | Vercel serverless functions in `api/` |
| **AI** | Gemini on **Vertex AI** for the Exam Coach; Gemini (AI Studio) for the AI Tutor & MCQ practice |
| **Agents** | Writer + Checker pair for question sheets, plus a nightly planning agent |
| **Data** | **Google Cloud Firestore** with `firestore.rules` field whitelists |
| **Auth** | Google sign-in via Firebase Auth |
| **Cron** | Nightly agent 2:00 AM PKT · email reminders 6:00 PM PKT |
| **Mail** | Reminder + unsubscribe emails |

**Not a mockup. Deployed and working** → [waraq-web-ten.vercel.app](https://waraq-web-ten.vercel.app)

### Built with Google Cloud

The Exam Coach runs on **Gemini via Vertex AI**, funded by Google Cloud credits
through the DevFest Pakistan 2026 buildathon.

---

## By the numbers

```
17,802   hand-written lines of code
  109   source files
   65   tests — all passing
```

---

## Run it locally

```bash
npm install
npm run dev      # Vite dev server
npm run build    # production build (Exam Coach ships as its own lazy chunk)
npm run lint     # oxlint
npm test         # node --test — planner, sheet, reminders, nightly rules, coach agents
npm run preview  # serve the built dist
```

Backend endpoints live in `api/` and require Firebase Auth ID tokens. Copy the
environment variable *names* from `.env.example` — values are set by the project owner
and are never committed.

---

<p align="center">
  <b>Start with the chapters that matter.</b><br>
  <a href="https://waraq-web-ten.vercel.app">waraq-web-ten.vercel.app</a>
</p>
