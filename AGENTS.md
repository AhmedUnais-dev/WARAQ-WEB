# Agent notes (Cursor + OpenCode)

Never open, print, or commit `.env` or Firebase service-account JSON.

Canvas how-to lives in **this file** (`AGENTS.md`). Product spec: `PRD.md`. Security: `SECURITY-AUDIT.md`.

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

## Standing rule: local-only docs (never commit)

`PRD.md`, `WARAQ.md`, and `CHANGELOG.md` are **local-only working notes** — never stage, commit, or push them. They live in `.gitignore` and are intentionally untracked (kept on disk so you can keep editing them). Security reference: `SECURITY-AUDIT.md`.

## Standing rule: security posture

- Deployment enforces: `firestore.rules` stats locked to immutable `quizHistory` records (client `saveQuizResult` adds `lastQuizHistory`), field whitelists everywhere, `createdAt == request.time`, `school` never in `/public`.
- AI endpoints (`api/ai-chat.js`, `api/ai-mcq.js`) require a **verified email**; `modelQuota` fails open only when the admin credential is missing (else fail closed).
- `api/backfill-pool.js` is gated by `POOL_ADMIN_UIDS` (Vercel env; unset = disabled).
- `vercel.json` ships CSP + `frame-ancestors 'none'`. `Auth.jsx` requires ≥8-char passwords.
- Never re-add App Check without a valid domain key.
