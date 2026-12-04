import test from 'node:test';
import assert from 'node:assert/strict';
import { getJob, subscribeJob, startJob, patchJob, consumeJob, clearJob } from '../src/mcqJob.js';

test('a run reports progress and a finished quiz keeps its questions', () => {
  clearJob();
  startJob({ uid: 'u1', params: { subject: 'Physics', count: 5 }, genTotal: 5 });
  assert.equal(getJob().status, 'running');
  patchJob({ genDone: 3, genText: 'Writing question 3 of 5…' });
  assert.equal(getJob().genDone, 3);
  assert.equal(getJob().params.subject, 'Physics');

  const questions = [{ question: 'q1' }];
  patchJob({ status: 'ready', questions });
  assert.equal(getJob().questions.length, 1);
});

test('a subscriber sees every tick, including the finished quiz', () => {
  clearJob();
  const seen = [];
  const off = subscribeJob((j) => seen.push(j && j.status));
  startJob({ uid: 'u1', params: {} });
  patchJob({ genDone: 1 });
  patchJob({ status: 'ready', questions: [{ question: 'q' }] });
  off();
  patchJob({ genDone: 2 }); // after unsubscribe: not seen
  assert.deepEqual(seen, ['running', 'running', 'ready']);
  clearJob();
});

test('consumeJob hands the quiz over and forgets it, so leaving the quiz cannot resurrect it', () => {
  clearJob();
  startJob({ uid: 'u1', params: {} });
  patchJob({ status: 'ready', questions: [{ question: 'q' }] });
  const taken = consumeJob();
  assert.equal(taken.questions.length, 1);
  assert.equal(getJob(), null);
});

test('patching a gone job is a no-op instead of resurrecting it', () => {
  clearJob();
  assert.doesNotThrow(() => patchJob({ genDone: 9 }));
  assert.equal(getJob(), null);
});
