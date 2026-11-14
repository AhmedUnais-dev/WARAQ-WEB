// OPTIONAL example. Nothing imports this file, so it is safe to keep or delete.
// Try it with:  <AiTutor onAsk={demoReply} />   then replace it with your real AI call.
// A reply is { lines: Line[] }
//   { type: 'hand',    text }   handwritten line. Put {ok} where the green tick should be drawn.
//   { type: 'math',    text }   bolder handwritten line.
//   { type: 'options', options: string[], correct: number, right: string, wrong: string }   tappable answers
const R = {
  solution: [
    { type: 'hand', text: 'Find two numbers that multiply to 6' },
    { type: 'hand', text: 'and add up to −5.' },
    { type: 'hand', text: 'They are −2 and −3.' },
    { type: 'math', text: '(x − 2)(x − 3) = 0' },
    { type: 'math', text: 'x = 2   or   x = 3 {ok}' },
    { type: 'hand', text: 'Check: 4 − 10 + 6 = 0, so it works.' },
  ],
  concept: [
    { type: 'hand', text: 'Force = mass × acceleration.' },
    { type: 'math', text: 'F = m a' },
    { type: 'hand', text: 'Push the same trolley twice as hard,' },
    { type: 'hand', text: 'and it speeds up twice as fast.' },
    { type: 'hand', text: 'Make it twice as heavy: half the speed-up.' },
  ],
  summary: [
    { type: 'hand', text: '1. Speed is distance over time.' },
    { type: 'hand', text: '2. Velocity adds a direction.' },
    { type: 'hand', text: '3. Acceleration is change in velocity.' },
    { type: 'math', text: 'v = u + a t' },
    { type: 'hand', text: 'Asked in 9 of the last 10 papers.' },
  ],
  quiz: [
    { type: 'hand', text: 'Q1. A car goes 0 to 20 m/s in 5 s.' },
    { type: 'hand', text: 'What is its acceleration?' },
    { type: 'options', options: ['2 m/s²', '4 m/s²', '5 m/s²'], correct: 1, right: 'Yes! a = (20 − 0) ÷ 5 = 4.', wrong: 'Not quite: a = Δv ÷ t = 20 ÷ 5 = 4.' },
  ],
  hint: [
    { type: 'hand', text: 'Look at the last number, 6.' },
    { type: 'hand', text: 'Which two numbers multiply to 6?' },
    { type: 'hand', text: 'Now check: do they add up to −5?' },
  ],
  generic: [
    { type: 'hand', text: 'Good question. Tell me the subject' },
    { type: 'hand', text: 'and chapter, and I will write it out' },
    { type: 'hand', text: 'step by step in your margin.' },
  ],
};

function pickKind(text) {
  const s = text.toLowerCase();
  if (/hint/.test(s)) return 'hint';
  if (/x\s*(\^?2|²)|equation|solve|full solution/.test(s)) return 'solution';
  if (/newton|concept|explain/.test(s)) return 'concept';
  if (/summar|chapter/.test(s)) return 'summary';
  if (/quiz/.test(s)) return 'quiz';
  return 'generic';
}

export function demoReply({ text, kind }) {
  const lines = R[kind || pickKind(text)] || R.generic;
  return new Promise((res) => setTimeout(() => res({ lines }), 650));
}
