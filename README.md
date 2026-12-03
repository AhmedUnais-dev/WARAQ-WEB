<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/logo-full-dark.svg">
    <img src="public/logo-full.svg" width="168" alt="Waraq">
  </picture>
</p>

<h1 align="center">WARAQ</h1>

<p align="center"><b>Sindh's board exam prep, done right.</b></p>

<p align="center">
  Chapters ranked by exam frequency, an <b>Exam Coach</b> that builds your plan,<br>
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

Tell the coach when your exam is. It builds your days, picks what to study and what
to skip, then **writes a question sheet and checks every answer**.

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

## Everything else

### Dashboard

![Dashboard](assets/dashboard.png)

Chapters, streak and points for today, plus whatever the coach changed overnight.

### Subjects

![Subjects](assets/subjects.png)

The whole syllabus, sorted by how often each chapter turns up on the paper.

### AI Tutor

![AI Tutor](assets/ai-tutor.png)

A tutor who writes in your margin.

### Past Papers

![Past Papers](assets/past-papers.png)

Ten years of BSEK and BIEK papers, read for you and sorted by chapter.

### Weak Spot Radar

![Weak Spot Radar](assets/weak-spot-radar.png)

The chapters that keep costing you marks.

### Leaderboard

![Leaderboard](assets/leaderboard.png)

See where you stand against students across Sindh.

### Daily Streak

![Streak](assets/streak.png)

Come back every day and keep the chain going.

---

## Under the hood

| | |
| --- | --- |
| **Frontend** | React 19 + Vite, single-page app, code-split so the Exam Coach ships as its own chunk |
| **Backend** | Serverless functions in `api/` — `/api/coach`, `/api/ai-chat`, `/api/ai-mcq`, `/api/save-quiz`, `/api/unsubscribe`, plus 2 cron jobs |
| **Auth** | Every endpoint verifies the Firebase ID token server-side; Google sign-in only |
| **Rate limiting** | Per-user quotas on AI routes, plus an hourly cap on Exam Coach sheets |
| **AI** | Gemini on **Vertex AI** for the Exam Coach; Gemini (AI Studio) for the AI Tutor & MCQ practice |
| **Agents** | Writer + Checker pair for question sheets, plus a nightly planning agent |
| **Timeouts** | Hard time budgets per agent step with a fallback path, so a slow model never hangs a request |
| **Data** | **Google Cloud Firestore** — `firestore.rules` field whitelists, `createdAt == request.time`, no public write paths |
| **Security** | CSP + `frame-ancestors 'none'` headers, verified-email gate on AI routes, admin allowlist on internal jobs |
| **Cron** | 2 scheduled functions — nightly plan rebuild 2:00 AM PKT, email reminders 6:00 PM PKT |
| **Mail** | Reminder + one-click unsubscribe emails |
| **Testing** | 65 tests over the planner, sheet writer, reminders, nightly rules and coach agents |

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
  <a href="https://waraq-web-ten.vercel.app"><b>Start with the chapters that matter →</b></a><br>
  <sub>waraq-web-ten.vercel.app · free, no card needed</sub>
</p>
