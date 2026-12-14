import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faceTarget, blinkAt, easeFace, updateRegard, updateImpatience, voiceEnvelope, RANGE, PERSONALITY, EXPRESSIONS } from '../public/js/face-model.js';

const MODES = ['listen', 'speak', 'think', 'idle'];

test('every output stays inside its range for any input', () => {
  for (const personality of Object.keys(PERSONALITY))
    for (const mode of MODES)
      for (const regard of [-5, -1, -0.3, 0, 0.5, 1, 5])
        for (const impressed of [0, 0.5, 1, 3])
          for (const impatience of [-1, 0, 0.6, 1, 4])
          for (let t = 0; t < 20; t += 1.7) {
            const f = faceTarget({ personality, mode, regard, impatience, impressed, voice: 1, t, seed: 3 });
            for (const [k, [lo, hi]] of Object.entries(RANGE)) assert.ok(f[k] >= lo && f[k] <= hi, `${k}=${f[k]}`);
          }
});

test('continuous in time: a 1/60 s step never moves a feature by more than 0.05', () => {
  for (const personality of ['strict', 'warm'])
    for (const mode of MODES)
    for (const [regard, impatience] of [[0.3, 0], [-1, 0], [-0.2, 1]]) {
      let prev = faceTarget({ personality, mode, regard, impatience, t: 0, seed: 2 });
      for (let t = 1 / 60; t < 10; t += 1 / 60) {
        const f = faceTarget({ personality, mode, regard, impatience, t, seed: 2 });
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
    assert.ok(prev === -Infinity || s - prev < 0.1);
    prev = s;
  }
});

test('warm smiles more and is easier to please; strict gets angry', () => {
  const at = (personality, regard) => faceTarget({ personality, regard, t: 0, seed: 1 });
  assert.ok(at('warm', 0).smile > at('strict', 0).smile + 0.3);
  const gain = (p) => at(p, 1).smile - at(p, 0).smile;
  assert.ok(gain('warm') > gain('strict') * 1.2);
  assert.ok(at('warm', 1).smile > at('strict', 1).smile + 0.4);
  // A poor answer: inner brows go down for both; only the strict one flushes fully.
  assert.ok(at('warm', -1).browIn < at('warm', 0).browIn - 0.3);
  assert.ok(at('strict', -1).flush > 0.85 && at('warm', -1).flush < 0.7);
});

test('the five named expressions are clearly different faces', () => {
  const f = Object.fromEntries(Object.entries(EXPRESSIONS).map(([k, v]) => [k, faceTarget({ personality: 'strict', t: 0, seed: 1, ...v })]));
  assert.ok(f.happy.smile > f.neutral.smile + 0.3 && f.happy.squint > 0.2);
  assert.ok(f.frown.browIn < f.neutral.browIn - 0.4 && f.frown.smile < f.neutral.smile);
  assert.ok(f.angry.browIn < f.frown.browIn - 0.2 && f.angry.lipPress > 0.8 && f.angry.flush > 0.8);
  assert.ok(f.impatient.eyeOpen < f.neutral.eyeOpen - 0.3 && Math.abs(f.impatient.mouthSide) > 0.5 && f.impatient.lean < f.neutral.lean - 0.1);
});

test('impatience builds in silence, faster for the strict interviewer, and fades when talking resumes', () => {
  const run = (personality, sig, n, start = 0) => {
    let v = start;
    for (let i = 0; i < n; i++) v = updateImpatience(v, sig, 0.25, personality);
    return v;
  };
  assert.ok(run('warm', { silentFor: 1 }, 40) < 0.01);
  const strict = run('strict', { silentFor: 8 }, 40);
  const warm = run('warm', { silentFor: 8 }, 40);
  assert.ok(strict > 0.8 && strict > warm + 0.3, `${strict} vs ${warm}`);
  assert.ok(run('strict', { silentFor: 0 }, 20, 1) < 0.1);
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
