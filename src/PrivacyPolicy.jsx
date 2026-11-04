// src/PrivacyPolicy.jsx — Reusable privacy policy modal
import "./PrivacyPolicy.css";

export default function PrivacyPolicy({ onClose }) {
  return (
    <div className="pp-overlay" onClick={onClose}>
      <div className="pp-modal" onClick={(e) => e.stopPropagation()}>
        <div className="pp-header">
          <h2>Privacy Policy</h2>
          <button className="pp-close" onClick={onClose}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><path d="M18 6L6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <div className="pp-content">
          <p className="pp-updated">Effective Date: September 15, 2026</p>

          <p>Welcome to WARAQ. This Privacy Policy explains what we collect, how we use it, and your rights — written in plain language for students and parents.</p>

          <h3>1. What We Collect</h3>
          <p>When you create an account, we store:</p>
          <ul>
            <li><strong>Profile info:</strong> name, email, school, board, class, stream, and avatar choice</li>
            <li><strong>Quiz data:</strong> subjects, scores, chapters, dates, and difficulty levels</li>
            <li><strong>Progress:</strong> points, streaks, badges, quizzes completed, correct answers</li>
            <li><strong>Leaderboard profile:</strong> name, board, class, points, and quiz counts (see "What's Public" below)</li>
          </ul>

          <h3>2. What's Public</h3>
          <p>Only your <strong>leaderboard profile</strong> is visible to other students: your name, board, class, points, quizzes completed, and correct answers.</p>
          <p>Your school/college, email, creation date, and private quiz history are <strong>never</strong> visible to anyone else.</p>

          <h3>3. AI Features & Your Data</h3>
          <p>When you use the AI Tutor or generate MCQ quizzes:</p>
          <ul>
            <li>Your messages and quiz parameters are sent to AI providers (Google Gemini and Groq) through WARAQ's own secure server</li>
            <li>We use your login token to verify it's you — AI providers never see your email</li>
            <li>AI-generated quiz questions may be added to a shared question pool to improve the app for everyone</li>
          </ul>
          <p><strong>⚠️ Do not type personal information into AI chat.</strong> While we don't store chat logs permanently, messages are processed by AI services.</p>

          <h3>4. Where Your Data Is Stored</h3>
          <ul>
            <li><strong>Firebase (cloud):</strong> your account, quiz results, and leaderboard profile</li>
            <li><strong>Your browser (localStorage):</strong> chat history, AI model preference, question pool, anti-repeat lists, and app preferences (theme, onboarding)</li>
          </ul>
          <p>Clearing your browser data will remove local storage items but not your account or quiz history.</p>

          <h3>5. How We Protect Your Data</h3>
          <ul>
            <li>Firebase Security Rules ensure you can only read/write your own data</li>
            <li>Server-side data validation blocks stat tampering (bounded score & history writes)</li>
            <li>Anti-cheat systems enforce fair play (immutable quiz history; stats only change together with a matching history record)</li>
            <li>AI endpoints are rate-limited to prevent abuse</li>
            <li>We never sell your data to anyone</li>
            <li>No ads, no trackers, no third-party analytics</li>
          </ul>

          <h3>6. Data Sharing</h3>
          <p>We do <strong>not</strong> sell, rent, or share your personal data with third parties for marketing purposes.</p>
          <p>We use these services to run WARAQ:</p>
          <ul>
            <li><strong>Firebase</strong> (Google) — hosting, database, authentication</li>
            <li><strong>Vercel</strong> — app hosting and serverless functions</li>
            <li><strong>Google Gemini & Groq</strong> — AI features (processed through our server)</li>
          </ul>

          <h3>7. Data Retention</h3>
          <p>Your data is kept as long as your account exists. We don't automatically delete inactive accounts.</p>

          <h3>8. Deleting Your Account</h3>
          <p>You can request deletion of your account and all associated data by emailing us at <strong>supportwaraq.app@gmail.com</strong>. We'll process your request within 30 days.</p>
          <p>Once deleted, your data cannot be recovered.</p>

          <h3>9. For Students Under 18</h3>
          <p>WARAQ is designed for students in grades 9–12. If you are under 18, please have a parent or guardian review this Privacy Policy before using the app.</p>

          <h3>10. Cookies & Local Storage</h3>
          <p>WARAQ uses browser localStorage to remember your preferences (theme, AI model, chat history). We do not use tracking cookies or third-party analytics.</p>

          <h3>11. Changes to This Policy</h3>
          <p>We may update this policy from time to time. Changes will be reflected on this page with an updated effective date. Continued use of WARAQ after changes means you accept the updated policy.</p>

          <h3>12. Contact Us</h3>
          <p>Questions about this policy? Reach us at:</p>
          <p><strong>supportwaraq.app@gmail.com</strong></p>

          <p className="pp-footer-note">WARAQ is made in Pakistan 🇵🇰 for Sindh Board students. We respect your privacy and are committed to protecting your data.</p>
        </div>

        <div className="pp-footer">
          <button className="pp-done" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
