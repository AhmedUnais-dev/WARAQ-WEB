import { Fragment, useState, useCallback } from 'react';
import './WaraqSidebar.css';

/* ------------------------------------------------------------------ *
 *  WaraqSidebar  ·  "Notebook" sidebar  (from the waraq-sidebar zip)
 *  No dependencies besides React. All CSS is scoped under `.wqs`.
 *
 *  Wired in Dashboard.jsx: page names map to the Dashboard's lowercase
 *  ids (dark mode has been removed from the app — light only), and
 *  the profile/class rows open the Account page.
 *
 *  The zip's phone parts (bottom dock + "More" sheet, ≤760px) were left
 *  out on purpose — this project keeps its own bottom nav at ≤768px
 *  (see .dash-sidebar / .dash-bottom-nav in Dashboard.css).
 * ------------------------------------------------------------------ */

const ICONS = {
  Home: 'M3 11l9-8 9 8v9a1 1 0 0 1-1-1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  Subjects: 'M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2zM9 8h6',
  'AI Tutor': 'M5 9h14v10H5zM12 5v4M9 13h.01M15 13h.01',
  'Exam Coach': 'M9 4h6v3H9zM7 5H5v15h14V5h-2M9 14l2 2 4-4',
  'Past Papers': 'M7 3h8l4 4v14H7zM15 3v4h4M10 12h6M10 16h6',
  'MCQ Practice':
    'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5M12 17h.01',
  Leaderboard: 'M7 4h10v5a5 5 0 0 1-10 0zM12 14v4M8 21h8',
  'Weak Spots':
    'M12 21a9 9 0 1 1 0-18 9 9 0 0 1 0 18zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zM12 12h.01',
  'Daily Streak': 'M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z',
  Moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
};

const DEFAULT_GROUPS = [
  { label: 'study', items: ['Home', 'Subjects', 'AI Tutor', 'Exam Coach'] },
  { label: 'practise', items: ['Past Papers', 'MCQ Practice', 'Weak Spots'] },
  { label: 'compete', items: ['Leaderboard', 'Daily Streak'] },
];

const DEFAULT_SUBJECTS = [
  { name: 'Mathematics', color: '#F59E0B', score: 40 },
  { name: 'Physics', color: '#7C5CFF', score: 100 },
  { name: 'Chemistry', color: '#16A34A', score: null },
  { name: 'Biology', color: '#14B8A6', score: null },
  { name: 'English', color: '#E5384D', score: 75 },
  { name: 'Computer Science', color: '#3B82F6', score: 72 },
];

const DEFAULT_BADGES = { 'Weak Spots': { count: 2, tone: 'alert' }, 'Daily Streak': { count: 12 } };
const DEFAULT_USER = { initials: 'UA', name: 'Your profile', sub: 'BSEK · Class 10' };

function Icon({ name }) {
  return (
    <svg className="wqs-ic" viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

function readCollapsed(key) {
  if (!key) return false;
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

/**
 * Props
 *  active            current page name, e.g. 'Home'
 *  activeSubject     current subject name or null
 *  onNavigate(page, subject)   called on every item / subject click
 *  groups            [{ label, items: [pageName] }]
 *  subjects          [{ name, color, score }]   score: 0-100 or null
 *  badges            { [pageName]: number | { count, tone: 'alert' } }
 *  user              { initials, name, sub }
 *  classLabel        text of the dashed class chip
 *  onClassClick      click on the class chip (optional)
 *  onProfileClick    click on the profile row (optional)
 *  collapsed / defaultCollapsed / onCollapsedChange   fold the bar to icons
 *  persistKey        localStorage key for the fold choice ('' to disable)
 */
export default function WaraqSidebar({
  active = 'Home',
  activeSubject = null,
  onNavigate,
  groups = DEFAULT_GROUPS,
  subjects = DEFAULT_SUBJECTS,
  badges = DEFAULT_BADGES,
  user = DEFAULT_USER,
  classLabel = 'Class 10 · BSEK',
  onClassClick,
  onProfileClick,
  collapsed: collapsedProp,
  defaultCollapsed,
  onCollapsedChange,
  persistKey = 'waraq_sidebar_collapsed',
}) {
  const [subsOpen, setSubsOpen] = useState(active === 'Subjects' || !!activeSubject);
  const [collapsedState, setCollapsedState] = useState(() =>
    defaultCollapsed !== undefined ? !!defaultCollapsed : readCollapsed(persistKey)
  );

  const collapsed = collapsedProp !== undefined ? !!collapsedProp : collapsedState;

  const go = useCallback(
    (page, subject = null) => {
      if (onNavigate) onNavigate(page, subject);
    },
    [onNavigate]
  );

  const toggleFold = () => {
    const next = !collapsed;
    setCollapsedState(next);
    if (persistKey) {
      try {
        localStorage.setItem(persistKey, next ? '1' : '0');
      } catch {
        /* storage unavailable: the fold choice just is not remembered */
      }
    }
    if (onCollapsedChange) onCollapsedChange(next);
  };

  const badgeFor = (name) => {
    const b = badges[name];
    if (b === undefined || b === null) return null;
    const count = typeof b === 'object' ? b.count : b;
    const alert = typeof b === 'object' && b.tone === 'alert';
    return (
      <span className={'wqs-bd' + (alert ? ' wqs-bd-r' : '')} aria-label={`${count} ${name}`}>
        {count}
      </span>
    );
  };

  const renderItem = (name) => {
    const isSubjects = name === 'Subjects';
    const on = active === name && !activeSubject;
    const parent = active === name && !!activeSubject;
    const cls =
      'wqs-it' + (on ? ' wqs-on' : '') + (parent ? ' wqs-par' : '') + (isSubjects && subsOpen ? ' wqs-open' : '');
    return (
      <Fragment key={name}>
        <button
          type="button"
          className={cls}
          data-tip={name}
          aria-current={on ? 'page' : undefined}
          aria-expanded={isSubjects ? subsOpen : undefined}
          onClick={() => {
            if (isSubjects) setSubsOpen((o) => !o);
            go(name, null);
          }}
        >
          <Icon name={name} />
          <span className="wqs-t">{name}</span>
          {badgeFor(name)}
          {isSubjects && (
            <svg className="wqs-chev" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M9 5l7 7-7 7" />
            </svg>
          )}
        </button>
        {isSubjects && subsOpen && (
          <div className="wqs-kids">
            {subjects.map((s) => (
              <button
                type="button"
                key={s.name}
                className={'wqs-kid' + (activeSubject === s.name ? ' wqs-on' : '')}
                style={{ '--d': s.color }}
                aria-current={activeSubject === s.name ? 'page' : undefined}
                onClick={() => go('Subjects', s.name)}
              >
                <i />
                {s.name}
                <em>{s.score ? `${s.score}%` : '–'}</em>
              </button>
            ))}
          </div>
        )}
      </Fragment>
    );
  };

  return (
    <div className={'wqs' + (collapsed ? ' wqs-c' : '')}>
      <aside className="wqs-sb" aria-label="Sidebar">
        <div className="wqs-brand">
          <div className="wqs-lg">
            <svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 18l5-9 3 5 3-6 7 10z" fill="#fff" />
            </svg>
          </div>
          <div className="wqs-wm">WARAQ</div>
          <button
            type="button"
            className="wqs-fold"
            onClick={toggleFold}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
        </div>

        <button type="button" className="wqs-cls" onClick={onClassClick}>
          <svg className="wqs-ic wqs-ic-s" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 4h12a2 2 0 0 1 2 2v14H7a2 2 0 0 1-2-2z" />
          </svg>
          {classLabel}
        </button>

        <nav className="wqs-nav" aria-label="Main">
          {groups.map((g) => (
            <Fragment key={g.label}>
              <div className="wqs-gl">{g.label}</div>
              {g.items.map(renderItem)}
            </Fragment>
          ))}
        </nav>

        <div className="wqs-ft">
          <button type="button" className="wqs-me" data-tip="Your profile" onClick={onProfileClick}>
            <span className="wqs-av">{user.initials}</span>
            <div>
              <b>{user.name}</b>
              <span>{user.sub}</span>
            </div>
          </button>
        </div>
      </aside>
    </div>
  );
}
