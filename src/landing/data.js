/* ==========================================================================
   data.js  ·  everything the landing page displays that is NOT fixed copy.

   All numbers below are SAMPLE data for the redesign. To use real data, pass
   an object to <Landing data={{ ... }} /> with any of these keys. Anything you
   leave out falls back to the sample here.

     subjects      hero map            { key: { label, perm, ch: [[chapter, pct], ...] } }
     topics        archive section     { key: { label, items: [[topic, pct], ...] } }
     questions     MCQ drill           [{ s, q, o: [4 options], a: index, why }]
     leaderboard   ranking + next goal [{ rank, name, city, points, me? }]
     cities        Sindh map           [{ name, lat, lon, count, side? }]
     faq           questions           [[question, answer], ...]
   ========================================================================== */

/* ---- Hero map. `ch` = chapter + % of past papers it appeared in (8 per subject).
        `perm` only decides where each ranked chapter sits on the map. ---- */
export const SUBJECTS = {
  physics: { label: 'Physics', perm: [0, 1, 2, 3, 4, 5, 6, 7], ch: [['Kinematics', 94], ['Dynamics', 88], ['Turning Effect of Forces', 66], ['Gravitation', 74], ['Work and Energy', 81], ['Properties of Matter', 58], ['Thermal Properties of Matter', 49], ['Transfer of Heat', 41]] },
  chemistry: { label: 'Chemistry', perm: [2, 5, 0, 6, 1, 3, 7, 4], ch: [['Fundamentals of Chemistry', 72], ['Structure of Atoms', 86], ['Periodic Table and Periodicity', 79], ['Structure of Molecules', 91], ['Physical States of Matter', 55], ['Solutions', 63], ['Electrochemistry', 47], ['Chemical Reactivity', 38]] },
  maths: { label: 'Maths', perm: [1, 0, 3, 2, 5, 4, 7, 6], ch: [['Matrices and Determinants', 92], ['Real and Complex Numbers', 71], ['Logarithms', 78], ['Algebraic Expressions and Formulas', 95], ['Factorization', 64], ['Linear Equations and Inequalities', 57], ['Basic Statistics', 46], ['Introduction to Trigonometry', 39]] },
  biology: { label: 'Biology', perm: [3, 2, 6, 0, 7, 1, 4, 5], ch: [['Introduction to Biology', 38], ['Biodiversity', 55], ['Cells and Tissues', 90], ['Cell Cycle', 63], ['Enzymes', 84], ['Bioenergetics', 77], ['Nutrition', 70], ['Transport', 47]] },
};

/* ---- Archive section: topics + exam frequency (%). Hot 80+, Medium 65-79, Low under 65. ---- */
export const TOPICS = {
  physics: { label: 'Physics', items: [['Kinematics', 94], ['Dynamics', 88], ['Work and Energy', 81], ['Gravitation', 74], ['Physical Quantities and Measurement', 69], ['Turning Effect of Forces', 66], ['Properties of Matter', 58], ['Thermal Properties of Matter', 49], ['Transfer of Heat', 41]] },
  chemistry: { label: 'Chemistry', items: [['Structure of Molecules', 91], ['Structure of Atoms', 86], ['Periodic Table and Periodicity', 79], ['Fundamentals of Chemistry', 72], ['Solutions', 63], ['Physical States of Matter', 55], ['Electrochemistry', 47], ['Chemical Reactivity', 38]] },
  maths: { label: 'Maths', items: [['Real and Complex Numbers', 92], ['Logarithms', 90], ['Algebraic Expressions and Formulas', 95], ['Factorization', 93], ['Linear Equations and Inequalities', 84], ['Quadratic Equations', 88], ['Linear Graphs and their Applications', 78], ['Parallelograms and Triangles', 76], ['Line Bisectors and Angle Bisectors', 72], ['Sides and Angles of a Triangle', 68], ['Practical Geometry - Triangles', 66], ['Theorems Related with Area', 74], ['Projection of a Side of a Triangle', 62]] },
  biology: { label: 'Biology', items: [['Cells and Tissues', 90], ['Enzymes', 84], ['Bioenergetics', 77], ['Nutrition', 70], ['Cell Cycle', 63], ['Biodiversity', 55], ['Transport', 47], ['Introduction to Biology', 38]] },
};

/* ---- MCQ drill. `a` = index (0-3) of the correct option. ---- */
export const QUESTIONS = [
  { s: 'Physics', q: 'A car speeds up from rest to 20 m/s in 5 s. What is its acceleration?', o: ['2 m/s²', '4 m/s²', '5 m/s²', '100 m/s²'], a: 1, why: 'Acceleration = change in speed ÷ time = (20 − 0) ÷ 5 = 4 m/s².' },
  { s: 'Maths', q: 'Factorise x² − 9.', o: ['(x − 3)²', '(x + 9)(x − 1)', '(x + 3)(x − 3)', 'x(x − 9)'], a: 2, why: 'A difference of squares: a² − b² = (a + b)(a − b), so x² − 9 = (x + 3)(x − 3).' },
  { s: 'Chemistry', q: 'Which bond forms when two atoms share electrons?', o: ['Covalent', 'Ionic', 'Metallic', 'Hydrogen'], a: 0, why: 'Sharing electrons makes a covalent bond. In an ionic bond, electrons are transferred.' },
  { s: 'Maths', q: 'What is the value of log₁₀ 1000?', o: ['1', '2', '10', '3'], a: 3, why: '10³ = 1000, so log₁₀ 1000 = 3.' },
  { s: 'Biology', q: 'Which organelle is the main site of aerobic respiration?', o: ['Nucleus', 'Ribosome', 'Mitochondrion', 'Golgi body'], a: 2, why: 'Mitochondria release most of the cell’s energy from glucose when oxygen is present.' },
  { s: 'Physics', q: 'What is the SI unit of force?', o: ['Joule', 'Newton', 'Pascal', 'Watt'], a: 1, why: 'Force is measured in newtons. One newton gives a 1 kg mass an acceleration of 1 m/s².' },
];

/* ---- Leaderboard. Mark the signed-in student with `me: true` (their row is highlighted
        and the "points to reach the next place" card is worked out from it). ---- */
export const LEADERBOARD = [
  { rank: 1, name: 'Areeba K.', city: 'Karachi', points: 4120 },
  { rank: 2, name: 'Hamza R.', city: 'Hyderabad', points: 3780 },
  { rank: 3, name: 'Mehwish S.', city: 'Sukkur', points: 3415 },
  { rank: 4, name: 'Saad M.', city: 'Larkana', points: 3102 },
  { rank: 5, name: 'Noor F.', city: 'Mirpurkhas', points: 2960 },
  { rank: 6, name: 'You', city: '', points: 2840, me: true },
];

/* ---- Cities on the Sindh map. `count` = students studying now (sets dot brightness).
        `side: 'r'` moves the label to sit left of the dot (use it when a label would run off the card). Only the first 5 cities show a label. ---- */
export const CITIES = [
  { name: 'Karachi', lat: 24.86, lon: 67.01, count: 5100 },
  { name: 'Hyderabad', lat: 25.39, lon: 68.37, count: 1900 },
  { name: 'Sukkur', lat: 27.7, lon: 68.86, count: 1250 },
  { name: 'Larkana', lat: 27.56, lon: 68.21, count: 1050, side: 'r' },
  { name: 'Mirpurkhas', lat: 25.53, lon: 69.01, count: 820 },
  { name: 'Nawabshah', lat: 26.25, lon: 68.41, count: 760, side: 'r' },
  { name: 'Khairpur', lat: 27.53, lon: 68.76, count: 520 },
  { name: 'Jacobabad', lat: 28.28, lon: 68.44, count: 380 },
  { name: 'Thatta', lat: 24.75, lon: 67.92, count: 340 },
  { name: 'Badin', lat: 24.65, lon: 68.84, count: 280 },
];

export const FAQ = [
  ['Is Waraq really free?', 'Waraq is free to start, and we don’t ask for a card.'],
  ['Which boards and grades does it cover?', 'BSEK and BIEK, for grades 9 to 12.'],
  ['How are chapters ranked?', 'Questions from past board papers are tagged to their chapters, and we count how often each chapter appears. The more often it shows up, the higher it sits on your map. Past frequency is not a promise of what comes next, but it is a smart way to order your time.'],
  ['Can I trust the AI tutor?', 'It explains concepts in plain language and shows its working, so you can check the reasoning against your textbook. For anything that will be marked in your exam, your textbook and your teacher stay the source of truth.'],
  ['Who am I competing with on the leaderboard?', 'Students across Sindh. Points come from practice, such as MCQ sets, and your rank updates as you go.'],
  ['Does it work on my phone?', 'Waraq runs in your browser, so a phone or a laptop both work.'],
];

/* ---- Fixed demo content (not real data; safe to leave) ---- */
/* AI tutor demo: what the tutor "writes" for each button */
export const TUTOR_NOTES = {
  1: ['Expand it back to check:', '(x + 2)(x + 3) = x² + 5x + 6', 'The middle term is +5x. We need −5x.'],
  2: ['Hint: find two numbers that', 'multiply to +6 and add up to −5.', 'They will both be negative!'],
  3: ['Yes: −2 and −3. So…', '(x − 2)(x − 3) = 0', 'x = 2  or  x = 3', 'Check: 2² − 5(2) + 6 = 0 ✓'],
};

/* About section: the ranked list the scattered notes turn into */
export const ABOUT_RANKED = [
  ['Algebraic Expressions and Formulas', 95],
  ['Factorization', 93],
  ['Real and Complex Numbers', 92],
  ['Logarithms', 90],
  ['Quadratic Equations', 88],
];

export const DEFAULT_DATA = {
  subjects: SUBJECTS,
  topics: TOPICS,
  questions: QUESTIONS,
  leaderboard: LEADERBOARD,
  cities: CITIES,
  faq: FAQ,
};
