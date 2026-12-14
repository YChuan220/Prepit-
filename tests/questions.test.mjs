import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { normalizeBank, planInterview, questionText, DEFAULTS, OVERHEAD_SEC, mergeRounds, bankRules, planRound, randomIdsOf } from '../public/js/questions.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../public/data/questions/${f}.json`, import.meta.url), 'utf8'));

test('placeholder banks parse into the three types with defaults filled', () => {
  for (const f of ['finance']) {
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
  const bank = normalizeBank(load('finance'), 'finance');
  const plan = planInterview(bank, { durationSec: 60 });
  assert.deepEqual(plan.map((q) => q.id), ['fin-f1']);
});

test('the startup pitch bank follows its round rules', () => {
  const raw = load('startup');
  const rules = bankRules(raw);
  const bank = normalizeBank(raw, 'startup');
  assert.equal(bank.length, 80);
  assert.equal(bank.filter((q) => q.case).length, 13);
  assert.deepEqual(planRound(bank, rules, { seed: 2, durationSec: 60 }).map((q) => q.id), ['S01']);
  const full = planRound(bank, rules, { seed: 4 });
  assert.equal(full.length, 10);
  assert.deepEqual([full[0].id, full[1].id], ['S01', 'S02']);
  assert.equal(full.at(-1).id, 'S33');
  assert.equal(full.filter((q) => q.type === 'unexpected').length, 1);
  assert.ok(bank.every((q) => q.text.en && q.text.zh));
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
  const bank = normalizeBank(load('startup'), 'startup');
  assert.ok(!planInterview(bank, { durationSec: 170 }).some((q) => q.type === 'reverse'));
  assert.deepEqual(planInterview(bank, { durationSec: 400, seed: 9 }), planInterview(bank, { durationSec: 400, seed: 9 }));
  assert.deepEqual(planInterview([], { durationSec: 300 }), []);
});

test('questionText falls back to the other language', () => {
  assert.equal(questionText({ text: { en: 'Hi', zh: '' } }, 'zh'), 'Hi');
  assert.equal(questionText({ text: { en: 'Hi', zh: '嗨' } }, 'zh'), '嗨');
  assert.equal(questionText(null), '');
});

/* ---------- the team's marketing rounds ---------- */
const src = (lang) => JSON.parse(readFileSync(new URL(`../data/questions/marketing.${lang}.json`, import.meta.url), 'utf8'));
const marketing = load('marketing');
const mBank = normalizeBank(marketing, 'marketing');
const mRules = bankRules(marketing);

test('the shipped marketing bank is the merge of the two source files', () => {
  assert.deepEqual(marketing, JSON.parse(JSON.stringify(mergeRounds(src('zh'), src('en'), 'marketing'))));
  assert.equal(mBank.length, 80);
  for (const q of mBank) {
    assert.ok(q.text.en && q.text.zh, q.id);
    assert.ok(q.category.en && q.category.zh, q.id);
    assert.equal(q.answerSec, 60);
  }
  assert.equal(mBank.filter((q) => q.type === 'fixed').length, 4);
  assert.equal(mBank.filter((q) => q.type === 'unexpected').length, 20);
});

test('mergeRounds refuses files that disagree', () => {
  const en = src('en');
  en.items = en.items.filter((q) => q.id !== 'M05');
  assert.throws(() => mergeRounds(src('zh'), en), /M05 missing/);
});

test('a round follows base_order: fixed ids in place, one per pool, one curveball at 4–9', () => {
  for (let seed = 1; seed < 60; seed++) {
    const plan = planRound(mBank, mRules, { seed });
    assert.equal(plan.length, 10);
    assert.equal(new Set(plan.map((q) => q.id)).size, 10);
    const ids = plan.map((q) => q.id);
    const at = ids.findIndex((id) => id.startsWith('X')) + 1;
    assert.ok(at >= 4 && at <= 9, `curveball at ${at}`);
    const rest = plan.filter((q) => q.type !== 'unexpected');
    assert.deepEqual([rest[0].id, rest[1].id, rest[3].id, rest[8].id], ['M01', 'M02', 'M13', 'M33']);
    const pools = mRules.baseOrder.filter((e) => typeof e === 'object').map((e) => e.pool);
    assert.deepEqual([rest[2], rest[4], rest[5], rest[6], rest[7]].map((q) => q.pool), pools);
  }
});

test('the next round avoids the previous random questions', () => {
  const first = planRound(mBank, mRules, { seed: 5 });
  const prev = randomIdsOf(first);
  assert.equal(prev.length, 6);
  for (let seed = 6; seed < 40; seed++) {
    const next = planRound(mBank, mRules, { seed, previous: prev });
    assert.ok(!next.some((q) => prev.includes(q.id)), `seed ${seed}`);
  }
});

test('a timed round keeps the questions that fit, in order', () => {
  assert.deepEqual(planRound(mBank, mRules, { seed: 2, durationSec: 60 }).map((q) => q.id), ['M01']);
  const five = planRound(mBank, mRules, { seed: 2, durationSec: 300 });
  assert.equal(five.length, 4);
  assert.deepEqual(five.slice(0, 2).map((q) => q.id), ['M01', 'M02']);
});
