// Interviewer faces as continuous functions, not a handful of states.
// Every frame the scene asks faceTarget() where each feature should be, then eases toward it,
// so expressions blend (a strict interviewer warming up a little) and nothing snaps.
// Pure functions: no three.js, no DOM.

/** Neutral point for each personality, and how strongly it reacts. */
export const PERSONALITY = {
  strict: { browY: -0.18, browIn: -0.28, eyeOpen: 0.86, smile: -0.14, react: 0.35, drift: 0.6, nodRate: 0.04 },
  warm: { browY: 0.22, browIn: 0.06, eyeOpen: 1.0, smile: 0.42, react: 1.0, drift: 1.0, nodRate: 0.16 },
};

/** Allowed range of every output, so no combination produces a broken face. */
export const RANGE = {
  browY: [-1, 1],
  browIn: [-1, 1],
  eyeOpen: [0, 1.25],
  gazeX: [-1, 1],
  gazeY: [-1, 1],
  smile: [-1, 1],
  mouthOpen: [0, 1],
  headPitch: [-0.35, 0.35],
  headYaw: [-0.5, 0.5],
  headRoll: [-0.25, 0.25],
  lean: [-0.2, 0.25],
};

const clamp = (v, [lo, hi]) => Math.min(hi, Math.max(lo, v));

/** Smooth pseudo-noise in [-1, 1]: a few incommensurate sines, phase-shifted by seed and channel. */
export function drift(t, seed, channel) {
  const p = seed * 12.9898 + channel * 78.233;
  return (
    Math.sin(t * 0.61 + p) * 0.5 +
    Math.sin(t * 1.37 + p * 1.7) * 0.3 +
    Math.sin(t * 2.71 + p * 2.3) * 0.2
  );
}

/**
 * How closed the eyes are from blinking, 0 (open) .. 1 (shut), as a smooth bump.
 * Blinks come every 2.4–5 s at seeded, irregular times.
 */
export function blinkAt(t, seed = 1) {
  const DUR = 0.16;
  const SLOT = 3.6;
  // Blink k happens at a fixed time inside slot k, jittered by a hash of (seed, k): gaps 2.0–5.2 s.
  const at = (k) => k * SLOT + (((Math.sin((k + 1) * 91.7 + seed * 47.3) * 43758.5453) % 1) + 1) % 1 * 1.6;
  const k = Math.floor(t / SLOT);
  for (const j of [k, k - 1]) {
    const x = (t - at(j)) / DUR;
    if (x >= 0 && x <= 1) return Math.sin(Math.PI * x);
  }
  return 0;
}

/**
 * Where every feature should be right now.
 * @param {object} p
 * @param {'strict'|'warm'} p.personality
 * @param {'listen'|'speak'|'think'|'idle'} p.mode
 * @param {number} p.regard     -1 (losing interest) .. 1 (convinced), from the speaker's eyes, hands and pauses
 * @param {number} p.impressed  0 .. 1, a pulse that fades after a strong answer
 * @param {number} p.voice      0 .. 1, loudness envelope while this interviewer speaks
 * @param {number} p.t          seconds
 * @param {number} p.seed       per interviewer
 */
export function faceTarget({ personality = 'warm', mode = 'listen', regard = 0, impressed = 0, voice = 0, t = 0, seed = 1 } = {}) {
  const P = PERSONALITY[personality] || PERSONALITY.warm;
  const r = Math.max(-1, Math.min(1, regard)) * P.react;
  const imp = Math.max(0, Math.min(1, impressed)) * (0.35 + 0.65 * P.react);
  const d = (ch, amp) => drift(t, seed, ch) * amp * P.drift;

  let browY = P.browY + 0.18 * r + 0.55 * imp + d(1, 0.05);
  // Negative regard pulls the inner brows down: a small frown, smaller for the strict one (already low).
  let browIn = P.browIn + (r < 0 ? 0.75 * r : 0.1 * r) + 0.15 * imp + d(2, 0.04);
  let eyeOpen = P.eyeOpen + 0.06 * r + 0.18 * imp;
  let smile = P.smile + 0.4 * r + 0.35 * imp + d(3, 0.04);
  let mouthOpen = 0;
  let gazeX = d(4, 0.12);
  let gazeY = d(5, 0.08);
  let headPitch = d(6, 0.025);
  let headYaw = d(7, 0.035);
  let headRoll = d(8, 0.02) + (personality === 'warm' && mode === 'listen' ? 0.06 + 0.04 * r : 0);
  let lean = 0.04 + 0.08 * Math.max(0, r) - 0.06 * Math.max(0, -r);

  if (mode === 'speak') {
    const v = Math.max(0, Math.min(1, voice));
    mouthOpen = 0.12 + 0.7 * v;
    browY += 0.18 * v; // brows lift on stressed syllables
    smile = smile * 0.6; // talking flattens the smile a little
    headPitch += 0.03 * Math.sin(t * 2.1 + seed);
  } else if (mode === 'think') {
    // Look up and aside, press the lips, inner brows up slightly.
    gazeX += 0.55 * Math.sign(Math.sin(seed * 3.1) || 1);
    gazeY += 0.5;
    browIn += 0.25;
    browY += 0.1;
    smile -= 0.18;
    headRoll += 0.06;
    headYaw += 0.08 * Math.sign(Math.sin(seed * 3.1) || 1);
  } else if (mode === 'idle') {
    gazeY -= 0.35; // glancing at notes on the desk
    headPitch += 0.12;
  }

  return {
    browY: clamp(browY, RANGE.browY),
    browIn: clamp(browIn, RANGE.browIn),
    eyeOpen: clamp(eyeOpen, RANGE.eyeOpen),
    gazeX: clamp(gazeX, RANGE.gazeX),
    gazeY: clamp(gazeY, RANGE.gazeY),
    smile: clamp(smile, RANGE.smile),
    mouthOpen: clamp(mouthOpen, RANGE.mouthOpen),
    headPitch: clamp(headPitch, RANGE.headPitch),
    headYaw: clamp(headYaw, RANGE.headYaw),
    headRoll: clamp(headRoll, RANGE.headRoll),
    lean: clamp(lean, RANGE.lean),
  };
}

/** Ease every feature toward its target; rate is per second. Mutates and returns cur. */
export function easeFace(cur, target, dt, rate = 6) {
  const k = 1 - Math.exp(-rate * dt);
  for (const key of Object.keys(target)) cur[key] = (cur[key] ?? target[key]) + (target[key] - (cur[key] ?? target[key])) * k;
  return cur;
}

/** Loudness envelope for a speaking mouth when the real audio is not available (syllable-like). */
export function voiceEnvelope(t, seed = 1) {
  const v = 0.55 + 0.35 * Math.sin(t * 11.3 + seed) + 0.25 * Math.sin(t * 6.7 + seed * 2) - 0.2 * Math.max(0, Math.sin(t * 1.9 + seed));
  return Math.max(0, Math.min(1, v));
}

/**
 * How the interviewer feels about the answer so far, from what the camera can see.
 * Returns the new regard after dt seconds: it drifts toward a target, never jumps.
 */
export function updateRegard(regard, { eyeOn = false, down = false, gesturing = false, speaking = false, silentFor = 0 } = {}, dt = 0.25) {
  let target = 0.1;
  if (eyeOn) target += 0.45;
  if (down) target -= 0.65;
  if (gesturing) target += 0.2;
  if (!speaking && silentFor > 4) target -= Math.min(0.6, (silentFor - 4) * 0.12);
  target = Math.max(-1, Math.min(1, target));
  const k = 1 - Math.exp(-0.45 * dt); // about 2 s to move most of the way
  return regard + (target - regard) * k;
}
