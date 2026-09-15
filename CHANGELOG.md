# WARAQ Changelog

Daily changes log. Append each day's work at the top, newest entry above older ones.

---

## 2026-09-15

- **Privacy Policy** (partner + us): new `PrivacyPolicy` modal wired into Account (LEGAL row), Landing footer, and Auth agreement line; fixed partner's wiring bugs (broken `Auth` props, modal in wrong scope, missing re-render); effective date Sep 15, 2026.
- **Dark mode confined to dashboard**: `forceLightTheme` at module scope so landing/auth/onboarding never paint dark after visiting the dashboard.
- **Landing FAQ section** (partner) added; `README` → `WARAQ.md` rename.
- **Mobile AI Tutor drawer** (partner): hamburger toggle, off-canvas chat sidebar, backdrop.
- **Mobile nav + Weak Spot Radar** (partner): radar tab in mobile nav, mobile layout + dark-mode polish.
- **Audit fixes**: MCQ "Retry" no longer reuses a stale quiz id (result was silently lost); `saveQuizResult` idempotent; school "edit once" reflects on screen; dark-mode gradient live-reactive; radar empty-state + threshold const; Auth sign-in links to "Create one"; honest `#100+` leaderboard ranks; verification banner no longer overlaps AI Tutor chat.
- **Dead code removed**: unused CSS (`sb-search`/`sb-collapse`, `.sub-legend b`, duplicate WSR rules, `.mcq-chip svg`, old footer rules), `public/icons.svg`, `DailyStreak` React import, `api/_utils.js` `pickText`, `skipOnboardingRef`, `isDarkTheme`, `IconChevronRight`, unreachable try/catch, stray console.logs.
- **Mobile auth tap fix**: auth/onboarding cards made fluid-width so taps no longer misfire between "Continue with Google" and "Create account".
- **Branding**: real WARAQ wordmark (`public/logo.svg`) added to landing header, auth, onboarding; favicon replaced with dark tile + white W mark (Vite bolt removed, `?v=2` cache-buster).
- **Landing footer redesign**: new dark footer (`Footer.jsx` / `Footer.css`) — WARAQ mark, live-student stat pill, Pakistan flag pill; working links (FAQ, mailto, Privacy modal).
- **Official support email**: `supportwaraq.app@gmail.com` in footer + Privacy Policy.
- **Dated changelog** added.

## 2026-09-08

- **AI chat**: fixed layout/height/overflow, dark-mode invisible bubbles, aligned messages, removed duplicate dark toggle, theme-aware navy cards.
- **Theme**: instant toggle (no flash on load), theme-aware desktop sidebar/profile pic/hero stats, light-mode card text softened.
- **Models**: AI Tutor Apex/Flare switcher + durable server quotas; MCQ model picker; Gemini/Groq names hidden.

## 2026-09-07

- **Shared MCQ pool**: server-side writes to Firestore `mcqPool`, per-user localStorage backfill, anti-repeat (seen questions) for AI generation.
- **Anti-cheat**: restored strict bounded-delta rules (`quizzesCompleted`, `correctAnswers`, `points`) on `/users` + `/public`.
- (Partner audit fixes: security/data cleanup merged in this period.)