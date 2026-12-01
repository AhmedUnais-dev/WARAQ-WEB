/**
 * Demo-only data. Never import this in production code.
 * Chapters and weights are invented for the preview, they are not the Sindh syllabus.
 */

const chapters = (list) => list.map(([title, weight]) => ({ title, weight }));

export const SAMPLE_SUBJECTS = [
  {
    name: 'Mathematics',
    color: '#3B6CF6',
    score: 58,
    chapters: chapters([
      ['Sets and Functions', 12], ['Variations', 6], ['Matrices', 9], ['Quadratic Theory', 11],
      ['Partial Fractions', 4], ['Statistics', 9], ['Circle Theorems', 8], ['Trigonometry', 10],
    ]),
  },
  {
    name: 'Physics',
    color: '#E5384D',
    score: 41,
    chapters: chapters([
      ['Waves', 8], ['Sound', 6], ['Optics', 11], ['Electrostatics', 10],
      ['Current Electricity', 12], ['Electromagnetism', 9], ['Electronics', 5], ['Atomic Structure', 7],
    ]),
  },
  {
    name: 'Chemistry',
    color: '#0E9F9A',
    score: 66,
    chapters: chapters([
      ['Equilibrium', 10], ['Acids and Bases', 13], ['Organic Basics', 12], ['Biochemistry', 8],
      ['Atmosphere', 5], ['Water', 5], ['Analytical Methods', 4], ['Industrial Chemistry', 6],
    ]),
  },
  {
    name: 'Biology',
    color: '#D98300',
    score: 72,
    chapters: chapters([
      ['Gaseous Exchange', 9], ['Homeostasis', 10], ['Coordination', 9], ['Support and Movement', 6],
      ['Reproduction', 8], ['Inheritance', 11], ['Evolution', 5], ['Biotechnology', 6],
    ]),
  },
  { name: 'Sindhi', color: '#8A6A3D', chapters: [] },
];

export const SAMPLE_EVENTS = [
  { when: 'Last night, 2:00 AM', text: 'Moved Quadratic Theory to Day 1.', note: 'Your latest quiz on it scored 37%.' },
  { when: '2 nights ago, 2:00 AM', text: 'Took Sound off the skip list.', note: 'Practice score came in at 52%.' },
];

const BANK = {
  'Current Electricity': {
    q: "State Ohm's law and write its mathematical form.",
    a: 'Current through a conductor is directly proportional to the potential difference at constant temperature. V = IR.',
    l: [
      ['Derive the equivalent resistance of three resistors connected in series.', 'R = R₁ + R₂ + R₃, because the same current flows through each and the voltages add.', 2],
      ['Two resistors of 4 Ω and 6 Ω are connected in parallel across a 12 V battery. Find the total current.', 'R = (4 × 6) ÷ 10 = 2.4 Ω, so I = 12 ÷ 2.4 = 5 A.', 3],
    ],
  },
  Optics: {
    q: 'Define total internal reflection. State its two conditions.',
    a: 'Light is completely reflected back into the denser medium. Light must travel from a denser to a rarer medium, and the angle of incidence must exceed the critical angle.',
    l: [
      ['State the lens formula.', '1/f = 1/v − 1/u', 2],
      ['An object is placed 30 cm from a convex lens of focal length 10 cm. Find the image distance.', '1/v = 1/10 − 1/30 = 2/30, so v = 15 cm (real and inverted).', 3],
    ],
  },
  Electrostatics: {
    q: "State Coulomb's law.",
    a: 'The force between two point charges is directly proportional to the product of the charges and inversely proportional to the square of the distance between them. F = kq₁q₂/r².',
    l: [],
  },
  Electromagnetism: {
    q: 'What is electromagnetic induction?',
    a: 'The production of an emf in a conductor when the magnetic flux linked with it changes.',
    l: [],
  },
  'Sets and Functions': {
    q: 'If A = {1, 2, 3} and B = {3, 4}, find A ∪ B and A ∩ B.',
    a: 'A ∪ B = {1, 2, 3, 4} and A ∩ B = {3}.',
    l: [],
  },
  'Quadratic Theory': {
    q: 'Find the discriminant of x² − 4x + 4 and state the nature of its roots.',
    a: 'D = 16 − 16 = 0, so the roots are real and equal.',
    l: [
      ['Write the relations between the roots and coefficients of ax² + bx + c = 0.', 'α + β = −b/a and αβ = c/a.', 2],
      ['If α and β are the roots of x² − 5x + 6 = 0, find α + β and αβ.', 'α + β = 5 and αβ = 6.', 3],
    ],
  },
  'Acids and Bases': {
    q: 'Define an acid according to the Arrhenius theory.',
    a: 'A substance that gives H⁺ ions when dissolved in water.',
    l: [
      ['Distinguish between a strong and a weak acid with one example each.', 'A strong acid ionises completely (HCl). A weak acid ionises only partly (CH₃COOH).', 2],
      ['Calculate the pH of a solution in which [H⁺] = 1 × 10⁻³ M.', 'pH = −log(10⁻³) = 3.', 3],
    ],
  },
  'Organic Basics': {
    q: 'What is a functional group? Name the functional group of alcohols.',
    a: "An atom or group of atoms that decides a compound's chemical properties. Alcohols contain –OH.",
    l: [],
  },
};

/** Stand-in for the agent. Returns the raw sheet shape that normalizeSheet expects. */
export async function sampleGenerateSheet(plan) {
  const shorts = [];
  const longs = [];
  for (const c of plan.study) {
    const item = BANK[c.title];
    if (!item) continue;
    if (shorts.length < 8) shorts.push({ subject: c.subject, chapter: c.title, q: item.q, a: item.a });
    if (item.l.length && longs.length < 3) {
      longs.push({
        subject: c.subject,
        chapter: c.title,
        parts: item.l.map(([q, a, m]) => ({ q, a, m })),
      });
    }
  }
  await new Promise((resolve) => setTimeout(resolve, 600));
  return { shorts, longs, meta: { rejected: 1 } };
}
