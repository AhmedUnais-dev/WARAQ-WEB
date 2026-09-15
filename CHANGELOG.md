# WARAQ Changelog

Daily changes log. Append each day's work at the top, newest entry above older ones.

---

## 2026-09-15

- **Audit bug fixes**: MCQ "Retry" no longer reuses a stale quiz id (result was silently lost); `saveQuizResult` made idempotent; school "edit once" now reflects on screen; dark-mode gradient made live-reactive; Weak Spot Radar empty-state and threshold const; Auth sign-in mode now links to "Create one"; Leaderboard shows honest `#100+` ranks; verification banner no longer overlaps AI Tutor chat.
- **Dead code removed**: unused CSS (`sb-search`/`sb-collapse`, `.sub-legend b`, duplicate WSR rules, `.mcq-chip svg`, old landing footer rules), `public/icons.svg`, unused `DailyStreak` React import, `api/_utils.js` `pickText`, `skipOnboardingRef`, `isDarkTheme`, `IconChevronRight`, unreachable try/catch blocks, stray console.logs.
- **Mobile auth tap fix**: auth/onboarding cards made fluid-width so taps no longer misfire between "Continue with Google" and "Create account".
- **Branding**: real WARAQ wordmark (`public/logo.svg`) added to landing header, auth, and onboarding; favicon replaced with the dark tile + white W mark (bolt/Vite favicon removed, `?v=2` cache-buster).
- **Landing footer redesign**: new dark footer component (`src/Footer.jsx` / `src/Footer.css`) — WARAQ mark, live-student stat pill, Pakistan flag pill; links wired to sections, FAQ, and the Privacy Policy modal.
- **Official support email**: `supportwaraq.app@gmail.com` wired into the footer and Privacy Policy.