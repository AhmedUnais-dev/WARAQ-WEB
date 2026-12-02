# Agent notes (Cursor + OpenCode)

Never open, print, or commit `.env` or Firebase service-account JSON.

Canvas how-to lives in **this file** (`AGENTS.md`). Product spec: `docs/PRD.md`.

## Standing rule: no deletion without confirmation (STRICT)

**Never delete, remove, or overwrite anything on your own — not files, not folders, not git history, not database records.** This applies always:

1. **Even if the user asked for cleanup/reorg**, list exactly what you *plan* to delete and **wait for an explicit "yes, delete it"** before running any delete command. Moving/renaming is fine; deleting is not.
2. **Never interpret a broad instruction as delete permission.** "Move X to a folder", "clean up", "tidy the project" = move + reorganize only. If leftovers exist after a move, **keep them and ask** what to do with them.
3. **If you are confused at any point — about intent, scope, or what something is — STOP and ask questions BEFORE acting.** One clarifying question beats irreversible damage. (Incident: an AI moved `brag-main/skills` out and deleted the rest of `brag-main` on Oct 13, 2026 — demos, docs site, and package files were lost because "move" was misread as "move + delete leftovers".)
4. Prefer `Move-Item`/rename over `Remove-Item`. Prefer keeping clutter over losing data.
5. When in doubt: **do nothing, ask, then act.**

This is permanent for this project, for every AI working in it.

## Standing rule: no folder/database deletion or env access without permission (STRICT)

**Never delete, remove, or overwrite folders or database records on your own.** This applies always:

1. **Folders & databases**: Even if the user asks for cleanup/reorg, list exactly what you *plan* to delete and **wait for an explicit “yes, delete it”** before running any delete command. Moving/renaming is fine; deleting is not.
2. **Database records**: Never drop collections, delete documents, or truncate tables without explicit confirmation per record/collection.
3. **”.env” and secrets**: Never open, read, print, or push `.env`, `.env.*`, or any service-account JSON — even if the file “already has it.” If you need a value, ask the user to provide it or confirm it's safe to proceed.
4. **”Ask it again” protocol**: If the user says **”ask it again without doing it”** (or similar phrasing), **STOP and ask a clarifying question** — do not proceed with the action. This is a deliberate pause signal; treat it as “confirm intent before acting.”

When in doubt: **do nothing, ask, then act.**

This is permanent for this project, for every AI working in it.

## Standing rule: “create canvas”

Whenever the user says **create canvas**, **make a canvas**, **architecture canvas**, or similar:

1. Read this section first (do not invent a different output format).
2. Write a `.canvas.tsx` to the Cursor canvases folder below.
3. Use kebab-case names, e.g. `waraq-architecture.canvas.tsx`.
4. Tell the user to open it in Cursor: `Ctrl+Shift+P` → **Open Canvas**.
5. Also keep a short markdown copy in `waraq-web` only if they ask; the canvas file is the visual one.

This is permanent for this project, not a one-off.

## Cursor canvases from OpenCode

OpenCode cannot render a Cursor canvas in the terminal. It **can** write the same file Cursor already watches. Then you open it in Cursor: `Ctrl+Shift+P` → **Open Canvas**.

**Write here (exact folder, no subfolders):**

`C:\Users\Hp\.cursor\projects\e-Waraq-app\canvases\<name>.canvas.tsx`

Example: `waraq-status.canvas.tsx`

If your tool blocks writes outside `E:\Waraq-app`, ask the user to allow writing that path (or paste the file). Do **not** put `.canvas.tsx` under `src/` (Vite would try to treat it as app code).

### File rules

- Import **only** `cursor/canvas` (no React, no npm, no relative imports).
- Default-export one component.
- Put all data in the file. No `fetch`.
- No gradients, no emojis, no box-shadows.

### Minimal template

```tsx
import { H1, Stack, Table, Text } from "cursor/canvas";

export default function Report() {
  return (
    <Stack gap={16}>
      <H1>Title</H1>
      <Text>Short summary.</Text>
      <Table
        headers={["Item", "Notes"]}
        rows={[["Example", "Replace with real findings."]]}
      />
    </Stack>
  );
}
```

Useful exports: `H1`, `H2`, `H3`, `Text`, `Stack`, `Row`, `Grid`, `Card`, `CardHeader`, `CardBody`, `Table`, `Stat`, `Callout`, `Pill`, `Divider`, `Code`.

After writing the file, tell the user: open Cursor → Command Palette → **Open Canvas**.

## Standing rule: markdown stays local (never commit unless the user says)

**Default for EVERY `.md` file in this repo: local-only. Do not stage, commit, or push any markdown file (new or modified) unless the user explicitly says "commit this md" (or names that file).** This is permanent — if the user stays silent on MDs, they stay untracked/uncommitted forever.

Known local-only set (but the rule covers ALL mds, not just these):
- `docs/PRD.md`, `docs/WARAQ.md`, `docs/CHANGELOG.md`, `docs/style.md` (gitignored working notes)
- `BRIEF.md` copies, `waraq-launch/*.md` (storyboard/brief/CLAUDE notes)
- Other agent notes: `.freebuff/CONTEXT.md` (Freebuff/Codebuff)
- Skills: brag + brag-slim + vercel-react-best-practices + impeccable (design critique/audit) live in `.opencode/skills/` (gitignored; never commit). Impeccable's engine binary only downloads when the skill is RUN — never run it without asking the user first.
- Archived brag package: `.opencode/brag-package/` (docs, examples, plugin manifests — local-only storage, not a skill)

Exception: `AGENTS.md` itself and `PAST_PAPERS_UPLOAD_GUIDE.md` are already tracked in git (they must stay in the repo so agents/guides work) — but even their *changes* should only be committed when the user explicitly asks.

## Standing rule: security posture

- Deployment enforces: `firestore.rules` stats locked to immutable `quizHistory` records (client `saveQuizResult` adds `lastQuizHistory`), field whitelists everywhere, `createdAt == request.time`, `school` never in `/public`.
- AI endpoints (`api/ai-chat.js`, `api/ai-mcq.js`) require a **verified email**; `modelQuota` fails open only when the admin credential is missing (else fail closed).
- `api/backfill-pool.js` is gated by `POOL_ADMIN_UIDS` (Vercel env; unset = disabled).
- `vercel.json` ships CSP + `frame-ancestors 'none'`. `Auth.jsx` requires ≥8-char passwords.
- Never re-add App Check without a valid domain key.

## Deployment status (owner-confirmed, Dec 2026)

- **`firestore.rules` is deployed to Firebase** — includes `studyPlans/{uid}` (own-doc only), and the `/users` whitelist entries `lastActiveAt`, `emailReminders`, `lastReminder`.
- **Vercel env vars exist in Production** (names only — values are set by the owner; never ask for, read, or print them):
  `GEMINI_VERTEX_KEY`, `GEMINI_KEY`, `GEMINI_MODEL`, `FIREBASE_SERVICE_ACCOUNT`, `CRON_SECRET`, `UNSUBSCRIBE_SECRET`, `APP_URL`, `MAIL_USER`, `MAIL_APP_PASSWORD`, `MAIL_FROM_NAME`.
- **Key split (Option A):** AI Tutor (`api/ai-chat.js`) and AI MCQ (`api/ai-mcq.js`) use **`GEMINI_KEY` (AI Studio)**; **`GEMINI_VERTEX_KEY` (Vertex AI)** is used **only by the Exam Coach** — `api/coach.js` via `geminiToolArgs`/`vertexGenerate`. (The nightly job makes no LLM calls.)
- **Mail:** reminders go out through an existing Gmail account with a Google app password; the display name comes from `MAIL_FROM_NAME`.
- **Still on the owner's side:** Vercel redeploy after each push, the browser pass, the cron 401/200 check, the unsubscribe check, and the Google Cloud credits check.
