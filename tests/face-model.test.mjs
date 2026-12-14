import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faceTarget, blinkAt, easeFace, updateRegard, voiceEnvelope, RANGE, PERSONALITY } from '../public/js/face-model.js';

const MODES = ['listen', 'speak', 'think', 'idle'];

test('every output stays inside its range for any input', () => {
  for (const personality of Object.keys(PERSONALITY))
    for (const mode of MODES)
      for (const regard of [-5, -1, -0.3, 0, 0.5, 1, 5])
        for (const impressed of [0, 0.5, 1, 3])
          for (let t = 0; t < 20; t += 1.7) {
            const f = faceTarget({ personality, mode, regard, impressed, voice: 1, t, seed: 3 });
            for (const [k, [lo, hi]] of Object.entries(RANGE)) assert.ok(f[k] >= lo && f[k] <= hi, `${k}=${f[k]}`);
          }
});

test('continuous in time: a 1/60 s step never moves a feature by more than 0.05', () => {
  for (const personality of ['strict', 'warm'])
    for (const mode of MODES) {
      let prev = faceTarget({ personality, mode, regard: 0.3, t: 0, seed: 2 });
      for (let t = 1 / 60; t < 10; t += 1 / 60) {
        const f = faceTarget({ personality, mode, regard: 0.3, t, seed: 2 });
        for (const k of Object.keys(f)) if (k !== 'mouthOpen') assert.ok(Math.abs(f[k] - prev[k]) < 0.05, `${personality} ${mode} ${k} at ${t}`);
        prev = f;
      }
    }
});

test('continuous in regard: smile rises smoothly as the answer gets better', () => {
  let prev = -Infinity;
  for (let r = -1; r <= 1.0001; r += 0.05) {
    const s = faceTarget({ personality: 'warm', regard: r, t: 0 }).smile;
    assert.ok(s >= prev, `smile fell at ${r}`);
    assert.ok(prev === -Infinity || s - prev < 0.05);
    prev = s;
  }
});

test('warm smiles more than strict, and strict reacts less', () => {
  const at = (personality, regard) => faceTarget({ personality, regard, t: 0, seed: 1 });
  assert.ok(at('warm', 0).smile > at('strict', 0).smile + 0.3);
  const swing = (p) => at(p, 1).smile - at(p, -1).smile;
  assert.ok(swing('warm') > swing('strict') * 2);
  // A poor answer gives the warm interviewer a small frown: inner brows go down.
  assert.ok(at('warm', -1).browIn < at('warm', 0).browIn - 0.3);
});

test('impressed lifts the brows and opens the eyes', () => {
  const a = faceTarget({ personality: 'warm', t: 0 });
  const b = faceTarget({ personality: 'warm', impressed: 1, t: 0 });
  assert.ok(b.browY > a.browY + 0.3);
  assert.ok(b.eyeOpen > a.eyeOpen);
});

test('only a speaking face opens its mouth', () => {
  assert.equal(faceTarget({ mode: 'listen', voice: 1 }).mouthOpen, 0);
  assert.ok(faceTarget({ mode: 'speak', voice: 1 }).mouthOpen > 0.6);
  for (let t = 0; t < 5; t += 0.1) {
    const v = voiceEnvelope(t, 2);
    assert.ok(v >= 0 && v <= 1);
  }
});

test('blinks are short, smooth bumps a few seconds apart', () => {
  let blinks = 0;
  let wasClosed = false;
  let prev = 0;
  for (let t = 0; t < 60; t += 0.01) {
    const b = blinkAt(t, 4);
    assert.ok(b >= 0 && b <= 1);
    assert.ok(Math.abs(b - prev) < 0.25, `jump at ${t}`);
    prev = b;
    const closed = b > 0.5;
    if (closed && !wasClosed) blinks += 1;
    wasClosed = closed;
  }
  assert.ok(blinks >= 10 && blinks <= 26, `${blinks} blinks in a minute`);
});

test('easing moves toward the target without overshoot', () => {
  const cur = { smile: 0 };
  for (let i = 0; i < 30; i++) {
    easeFace(cur, { smile: 1 }, 1 / 30);
    assert.ok(cur.smile <= 1);
  }
  assert.ok(cur.smile > 0.99);
});

test('regard drifts toward eye contact and away from reading, without jumping', () => {
  let r = 0;
  for (let i = 0; i < 40; i++) r = updateRegard(r, { eyeOn: true, speaking: true });
  assert.ok(r > 0.4);
  const step = updateRegard(r, { down: true, speaking: true }) - r;
  assert.ok(step < 0 && step > -0.2);
  for (let i = 0; i < 60; i++) r = updateRegard(r, { down: true, speaking: true });
  assert.ok(r < -0.3);
});
