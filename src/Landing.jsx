import { useCallback } from 'react';
import './Landing.css';
import Footer from './Footer';
import Nav from './landing/Nav';
import Hero from './landing/Hero';
import Margin from './landing/Margin';
import Drill from './landing/Drill';
import Archive from './landing/Archive';
import Constellation from './landing/Constellation';
import About from './landing/About';
import Faq from './landing/Faq';
import Cta from './landing/Cta';
import { DEFAULT_DATA, TUTOR_NOTES } from './landing/data';

/* ==========================================================================
   Landing  ·  WARAQ landing page

   Minimal use:
     <Landing onGetStarted={() => setScreen('auth')} />

   Props (all optional except onGetStarted):
     onGetStarted   () => void      Every "Start free" button calls this.
                                    Open your Auth screen / route here.
      onSignIn       () => void      Nav "Sign in" button -> your sign-in screen.
      onDashboard    () => void      Nav "Dashboard" button (shown when `user` is set).
      user           object|null    Signed-in user; truthy swaps the Nav button.
     onNavigate     (path) => void  Footer links (/terms, /privacy, /help, /report)
                                    call this. Leave it out and they behave as normal links.
     supportEmail   string          Shown in the FAQ and footer.
     studentsOnline number          Starting value of the live "studying now" counter.
     data           object          Real data to replace the samples. Keys: subjects, topics,
                                    questions, leaderboard, cities, faq  (see landing/data.js).
     sample         boolean         Show the "Illustrative data" notes. Default true. Set false
                                    once you pass real data.
   ========================================================================== */
export default function Landing({
  onGetStarted,
  onSignIn,
  onDashboard,
  user,
  onNavigate,
  supportEmail = 'supportwaraq.app@gmail.com',
  studentsOnline = 12400,
  data,
  sample = true,
}) {
  const d = { ...DEFAULT_DATA, ...(data || {}) };

  const start = useCallback(() => {
    if (onGetStarted) onGetStarted();
    else console.warn('[Landing] Pass an onGetStarted prop so the "Start free" buttons do something.');
  }, [onGetStarted]);

  return (
    <div className="wql">
      <Nav onStart={start} onSignIn={onSignIn} onDashboard={onDashboard} signedIn={!!user} />
      <main id="main">
        <Hero subjects={d.subjects} onStart={start} signedIn={!!user} />

        <section className="feat-intro" id="features">
          <div className="wrap">
            <span className="pill teal">How it works</span>
            <h2 className="h2" style={{ maxWidth: '14em' }}>Everything you need, nothing you don’t.</h2>
          </div>
        </section>

        <Margin notes={TUTOR_NOTES} />
        <Drill questions={d.questions} />
        <Archive topics={d.topics} sample={sample} />
        <Constellation cities={d.cities} leaderboard={d.leaderboard} studentsOnline={studentsOnline} sample={sample} />
        <About studentsOnline={studentsOnline} />
        <Faq faq={d.faq} supportEmail={supportEmail} />
        <Cta onStart={start} signedIn={!!user} />
      </main>
      <Footer supportEmail={supportEmail} studentsOnline={studentsOnline} onNavigate={onNavigate} />
    </div>
  );
}
