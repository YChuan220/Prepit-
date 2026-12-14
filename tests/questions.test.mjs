import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeBank, planInterview, questionText, DEFAULTS, OVERHEAD_SEC, FIELDS } from '../public/js/questions.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../public/data/questions/${f}.json`, import.meta.url), 'utf8'));

test('every shipped bank parses into the three types with defaults filled', () => {
  for (const f of FIELDS) {
    const bank = normalizeBank(load(f), f);
    assert.ok(bank.length >= 5, f);
    for (const type of ['fixed', 'unexpected', 'reverse']) assert.ok(bank.some((q) => q.type === type), `${f} ${type}`);
    for (const q of bank) {
      assert.ok(q.text.en && q.text.zh, q.id);
      assert.equal(q.difficulty, DEFAULTS.difficulty);
      assert.equal(q.answerSec, q.type === 'reverse' ? null : DEFAULTS.answerSec);
    }
  }
});

test('accepts plain strings, Chinese keys and grouped lists', () => {
  assert.deepEqual(
    normalizeBank(['請自我介紹'], 'finance').map((q) => [q.type, q.text.zh, q.text.en]),
    [['fixed', '請自我介紹', '請自我介紹']],
  );
  const grouped = normalizeBank({ 必考: ['A'], 意外題: [{ 題目: 'B' }], 反問: ['C'] }, 'startup');
  assert.deepEqual(grouped.map((q) => q.type), ['fixed', 'unexpected', 'reverse']);
  assert.equal(grouped[1].text.zh, 'B');
  assert.equal(grouped[2].open, true);
  assert.deepEqual(normalizeBank({ questions: [{ question: 'Q', type: '意外' }, { text: '' }] }).map((q) => q.type), ['unexpected']);
});

test('per-question settings win over defaults', () => {
  const [q] = normalizeBank([{ text: 'x', answerSec: 90, difficulty: 3, keyPoints: ['a', 'b'] }]);
  assert.equal(q.answerSec, 90);
  assert.equal(q.difficulty, 3);
  assert.deepEqual(q.keyPoints, ['a', 'b']);
  assert.equal(normalizeBank([{ text: 'x', open: true }])[0].answerSec, null);
});

test('a one-minute interview asks exactly the opener', () => {
  const bank = normalizeBank(load('startup'), 'startup');
  const plan = planInterview(bank, { durationSec: 60 });
  assert.deepEqual(plan.map((q) => q.id), ['stu-f1']);
});

test('longer interviews fit the time, alternate types and end with the reverse question', () => {
  const bank = normalizeBank(load('finance'), 'finance');
  const plan = planInterview(bank, { durationSec: 600, seed: 3 });
  assert.equal(plan[0].id, 'fin-f1');
  assert.equal(plan.at(-1).type, 'reverse');
  assert.equal(new Set(plan.map((q) => q.id)).size, plan.length);
  const used = plan.reduce((s, q) => s + (q.answerSec ?? 60) + OVERHEAD_SEC, 0);
  assert.ok(used <= 600, `used ${used}`);
  assert.equal(plan[1].type, 'unexpected');
});

test('no reverse question under three minutes; same seed, same plan', () => {
  const bank = normalizeBank(load('marketing'), 'marketing');
  assert.ok(!planInterview(bank, { durationSec: 170 }).some((q) => q.type === 'reverse'));
  assert.deepEqual(planInterview(bank, { durationSec: 400, seed: 9 }), planInterview(bank, { durationSec: 400, seed: 9 }));
  assert.deepEqual(planInterview([], { durationSec: 300 }), []);
});

test('questionText falls back to the other language', () => {
  assert.equal(questionText({ text: { en: 'Hi', zh: '' } }, 'zh'), 'Hi');
  assert.equal(questionText({ text: { en: 'Hi', zh: '嗨' } }, 'zh'), '嗨');
  assert.equal(questionText(null), '');
});
