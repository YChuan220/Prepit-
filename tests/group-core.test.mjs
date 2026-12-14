import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CANDIDATES, turnOrder, candidateLine, shouldInterrupt, INTERRUPT } from '../public/js/group-core.js';

test('three other candidates with names in both languages', () => {
  assert.deepEqual(CANDIDATES.map((c) => c.id), ['bold', 'steady', 'slow']);
  for (const c of CANDIDATES) assert.ok(c.name.en && c.name.zh);
});

test('every turn order has you and the three others exactly once', () => {
  for (let seed = 1; seed < 40; seed++) {
    for (let qi = 0; qi < 8; qi++) {
      const o = turnOrder(qi, seed);
      assert.equal(o.length, 4);
      assert.deepEqual([...o].sort(), ['bold', 'slow', 'steady', 'you']);
    }
  }
});

test('the bold candidate usually goes first; you are never first or last on question one', () => {
  let boldFirst = 0;
  let n = 0;
  for (let seed = 1; seed < 200; seed++) {
    for (let qi = 0; qi < 5; qi++) {
      const o = turnOrder(qi, seed);
      n += 1;
      if (o[0] === 'bold') boldFirst += 1;
      if (qi === 0) {
        assert.notEqual(o[0], 'you');
        assert.notEqual(o[3], 'you');
      }
    }
  }
  assert.ok(boldFirst / n > 0.55 && boldFirst / n < 0.8, `bold first ${boldFirst / n}`);
});

test('your place moves around between questions', () => {
  const places = new Set();
  for (let qi = 0; qi < 10; qi++) places.add(turnOrder(qi, 3).indexOf('you'));
  assert.ok(places.size >= 2);
});

test('lines exist in both languages and are stable', () => {
  for (const c of CANDIDATES) {
    assert.ok(candidateLine(c.id, 0, 'en').length > 20);
    assert.ok(candidateLine(c.id, 0, 'zh').length > 10);
    assert.equal(candidateLine(c.id, 2, 'en'), candidateLine(c.id, 2, 'en'));
  }
  assert.ok(INTERRUPT.waiting.zh && INTERRUPT.pause.en);
});

test('the bold one cuts in when you hesitate, or pause with a real mic, once per question', () => {
  assert.equal(shouldInterrupt({ step: 'waiting', waitingFor: 3 }), null);
  assert.equal(shouldInterrupt({ step: 'waiting', waitingFor: 6 }), 'waiting');
  assert.equal(shouldInterrupt({ step: 'answering', silentFor: 5, micReady: false }), null);
  assert.equal(shouldInterrupt({ step: 'answering', silentFor: 5, micReady: true }), 'pause');
  assert.equal(shouldInterrupt({ step: 'waiting', waitingFor: 9, alreadyThisQuestion: true }), null);
  assert.equal(shouldInterrupt({ step: 'others', waitingFor: 9 }), null);
});
