import "./Footer.css";

export default function Footer({ onShowPrivacy }) {
  return (
    <footer className="waraq-footer">
      <div className="footer-wrap">
        <div className="footer-top">
          <div className="footer-brand">
            <div className="footer-mark">
              <img src="/favicon.svg" alt="WARAQ" width="26" height="26" />
              WARAQ
            </div>
            <p className="footer-tagline">
              Pakistan's board exam prep app — AI tutor, past papers, and
              live rankings, all free.
            </p>
            <div className="footer-live-stat">
              <span className="footer-dot" />
              <span>
                <strong>12,400+</strong> students studying right now
              </span>
            </div>
          </div>

          <div className="footer-col">
            <h4>Product</h4>
            <ul>
              <li><a href="#how-it-works">How it works</a></li>
              <li><a href="#subjects">Subjects</a></li>
              <li><a href="#leaderboard">Leaderboard</a></li>
              <li><a href="#past-papers">Past papers</a></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Support</h4>
            <ul>
              <li><a href="mailto:supportwaraq.app@gmail.com">supportwaraq.app@gmail.com</a></li>
              <li><a href="#faq">Help centre</a></li>
              <li><a href="mailto:supportwaraq.app@gmail.com?subject=Report%20an%20issue">Report an issue</a></li>
            </ul>
          </div>

          <div className="footer-col">
            <h4>Legal</h4>
            <ul>
              <li><a href="#terms">Terms of use</a></li>
              <li>
                <a
                  href="#privacy"
                  onClick={(e) => {
                    e.preventDefault();
                    onShowPrivacy?.();
                  }}
                >
                  Privacy policy
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="footer-copy">© 2026 WARAQ APEX</div>
          <div className="footer-made-in">
            <span className="footer-flag">
              <span className="footer-flag-stripe" />
              <span className="footer-flag-field" />
            </span>
            Made in Pakistan
          </div>
        </div>
      </div>
    </footer>
  );
}