import { test } from 'node:test';
import assert from 'node:assert/strict';
import { answerKind, keyPointsFor, illustrateCoverage, scoreSession, weakest, goalStatus, keepRecordings, trimHistory, compareFirstLatest, scoreTrend, WEIGHTS, firstRunScores, FIRST_RUN_WEIGHTS } from '../public/js/result-core.js';

const q = (id, type, cat) => ({ id, type, category: cat ? { en: cat } : null });
const metrics = (eye, gesture, answers) => ({
  eyePct: eye,
  gesturePct: gesture,
  asked: answers.map((a) => q(a.id, a.type || 'fixed', a.cat)),
  questions: answers.map((a) => ({ id: a.id, type: a.type || 'fixed', seconds: a.seconds, limit: 60, speakingPct: a.speaking ?? 60 })),
});

test('weights put content first and add to one', () => {
  assert.deepEqual(Object.keys(WEIGHTS), ['content', 'gesture', 'eye']);
  assert.equal(WEIGHTS.content + WEIGHTS.gesture + WEIGHTS.eye, 1);
});

test('answer kinds come from type and category, with 3 to 5 key points each', () => {
  assert.equal(answerKind(q('M01', 'fixed', 'Introductions and Motivation')), 'intro');
  assert.equal(answerKind(q('M20', 'field', 'Teamwork and Project Delivery')), 'story');
  assert.equal(answerKind(q('M40', 'field', 'Paid Advertising and Performance')), 'strategy');
  assert.equal(answerKind(q('M70', 'unexpected', 'Daily Life')), 'unexpected');
  assert.equal(answerKind(q('F7', 'reverse')), 'reverse');
  for (const kind of ['M01', 'M20', 'M40', 'M70'].map((id, i) => q(id, ['fixed', 'field', 'field', 'unexpected'][i], ['Introductions', 'Teamwork', 'Brand', 'Daily'][i]))) {
    const n = keyPointsFor(kind).length;
    assert.ok(n >= 3 && n <= 5);
    assert.ok(keyPointsFor(kind).every((p) => p.en && p.zh));
  }
});

test('a fuller answer covers more points; no answer covers none', () => {
  const story = q('M20', 'field', 'Teamwork');
  assert.equal(illustrateCoverage(story, null).covered, 0);
  const short = illustrateCoverage(story, { seconds: 10, limit: 60, speakingPct: 60 }).covered;
  const full = illustrateCoverage(story, { seconds: 50, limit: 60, speakingPct: 60 }).covered;
  assert.ok(short < full);
  assert.equal(full, 5);
});

test('the total is the weighted sum; the weakest measured skill is picked', () => {
  const s = scoreSession(metrics(80, 40, [{ id: 'M01', seconds: 60, cat: 'Introductions' }]));
  assert.equal(s.content, 100);
  assert.equal(s.total, Math.round(100 * 0.4 + 40 * 0.3 + 80 * 0.3));
  assert.equal(weakest(s), 'gesture');
  assert.equal(weakest({ eye: 20, gesture: 50 }), 'eye');
  assert.deepEqual(scoreSession(null), { total: 0, content: 0, gesture: 0, eye: 0, answers: [] });
});

test('stage goals check every target', () => {
  assert.equal(goalStatus(1, { eye: 55 }).met, true);
  const s2 = goalStatus(2, { eye: 65, gesture: 20 });
  assert.equal(s2.met, false);
  assert.deepEqual(s2.items.map((i) => i.met), [true, false]);
  assert.equal(goalStatus(3, { total: 70 }).met, true);
  assert.equal(goalStatus(9, {}).stage, 1);
});

test('recordings: keep the first and the latest three', () => {
  assert.deepEqual(keepRecordings([5, 1, 3]).drop, []);
  const r = keepRecordings([1, 2, 3, 4, 5, 6]);
  assert.deepEqual(r.keep, [1, 4, 5, 6]);
  assert.deepEqual(r.drop, [2, 3]);
});

test('history trimming never loses the first session', () => {
  const list = Array.from({ length: 35 }, (_, i) => ({ id: 35 - i })); // newest first
  const out = trimHistory(list, 30);
  assert.equal(out.length, 30);
  assert.equal(out[0].id, 35);
  assert.equal(out[29].id, 1);
});

test('the aha comparison needs two measured interviews and compares first with latest', () => {
  const first = { at: 1, metrics: metrics(30, 10, [{ id: 'M01', seconds: 20, cat: 'Introductions' }]) };
  const mid = { at: 2, metrics: metrics(50, 20, [{ id: 'M01', seconds: 40, cat: 'Introductions' }]) };
  const latest = { at: 3, metrics: metrics(70, 25, [{ id: 'M01', seconds: 55, cat: 'Introductions' }]) };
  assert.equal(compareFirstLatest([first]), null);
  const c = compareFirstLatest([latest, mid, first, { at: 0 }]);
  assert.equal(c.first, first);
  assert.equal(c.latest, latest);
  assert.equal(c.delta.eye, 40);
  assert.equal(c.delta.gesture, 15);
  assert.equal(c.best, 'eye');
  assert.equal(c.sessions, 3);
  assert.deepEqual(scoreTrend([latest, mid, first]).map((x) => x.at), [1, 2, 3]);
});

test('startup pitch questions get pitch, evidence or numbers points', () => {
  assert.equal(answerKind(q('S01', 'fixed', 'Startup Overview')), 'pitch');
  assert.equal(answerKind(q('S25', 'field', 'Market, Competition and Acquisition')), 'evidence');
  assert.equal(answerKind(q('S33', 'fixed', 'Revenue Model')), 'numbers');
  assert.equal(answerKind(q('S40', 'field', 'Business Model, Finance and Funding')), 'numbers');
  assert.equal(answerKind(q('X03', 'unexpected', 'Everyday Choices')), 'unexpected');
});

test('the first result leaves out the illustrative content score', () => {
  const first = firstRunScores({ total: 62, content: 25, gesture: 100, eye: 72 });
  assert.deepEqual(first, { total: 86, gesture: 100, eye: 72 });
  assert.equal('content' in first, false);
  assert.equal(FIRST_RUN_WEIGHTS.gesture + FIRST_RUN_WEIGHTS.eye, 1);
  assert.deepEqual(firstRunScores({}), { total: 0, gesture: 0, eye: 0 });
});
