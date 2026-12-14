// Interviewer faces as continuous functions, not a handful of states.
// Every frame the scene asks faceTarget() where each feature should be, then eases toward it,
// so expressions blend (a strict interviewer warming up a little) and nothing snaps.
// Pure functions: no three.js, no DOM.

/**
 * Neutral point for each personality, and how it reacts.
 * up / down: how far good or poor signals move the face (the strict one is hard to please and quick to frown).
 * patience: how long a silence or a lowered gaze is tolerated before impatience shows (higher = longer).
 */
export const PERSONALITY = {
  strict: { browY: -0.15, browIn: -0.22, eyeOpen: 0.9, smile: -0.12, up: 0.75, down: 1.0, patience: 0.6, drift: 0.6, nodRate: 0.04 },
  warm: { browY: 0.18, browIn: 0.05, eyeOpen: 1.0, smile: 0.35, up: 1.0, down: 0.75, patience: 1.4, drift: 1.0, nodRate: 0.16 },
};

/** Allowed range of every output, so no combination produces a broken face. */
export const RANGE = {
  browY: [-1, 1],
  browIn: [-1, 1],
  browTilt: [-1, 1], // one brow up, the other down (sceptical)
  eyeOpen: [0, 1.25],
  squint: [0, 1], // lower lids rise: real smiles and glares
  gazeX: [-1, 1],
  gazeY: [-1, 1],
  smile: [-1, 1],
  mouthOpen: [0, 1],
  lipPress: [0, 1], // lips thin and tight
  mouthSide: [-1, 1], // mouth pulled to one side
  flush: [0, 1], // cheeks redden
  headPitch: [-0.35, 0.35],
  headYaw: [-0.5, 0.5],
  headRoll: [-0.25, 0.25],
  lean: [-0.25, 0.25],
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

const smoothstep = (a, b, x) => {
  const u = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return u * u * (3 - 2 * u);
};

/** 0..1: an impatient interviewer's glances away (at the clock, the door), about a quarter of the time. */
export function glanceAway(t, seed = 1) {
  return smoothstep(0.55, 0.85, 0.5 + 0.5 * Math.sin(t * 1.35 + seed * 2.1));
}

/** 0..1: a slow sigh every ~5 s, as a smooth bump. */
export function sighAt(t, seed = 1) {
  const x = (((t * 0.19 + seed * 0.37) % 1) + 1) % 1;
  return x < 0.12 ? Math.sin((Math.PI * x) / 0.12) : 0;
}

/**
 * Where every feature should be right now. Expressions are not states: they come from two continuous
 * signals, so a face can sit anywhere between them.
 *   regard      -1 .. 1   happy (1) → neutral (0) → frown (about -0.5) → angry (-1)
 *   impatience   0 .. 1   heavy lids, glances away, sighs, lips pulled aside, leaning back
 * @param {object} p
 * @param {'strict'|'warm'} p.personality
 * @param {'listen'|'speak'|'think'|'idle'} p.mode
 * @param {number} p.regard
 * @param {number} p.impatience
 * @param {number} p.impressed  0 .. 1, a pulse that fades after a strong answer
 * @param {number} p.voice      0 .. 1, loudness envelope while this interviewer speaks
 * @param {number} p.t          seconds
 * @param {number} p.seed       per interviewer
 */
export function faceTarget({ personality = 'warm', mode = 'listen', regard = 0, impatience = 0, impressed = 0, voice = 0, t = 0, seed = 1 } = {}) {
  const P = PERSONALITY[personality] || PERSONALITY.warm;
  const r = Math.max(-1, Math.min(1, regard));
  const pos = Math.max(0, r) * P.up;
  const neg = Math.max(0, -r) * P.down;
  const frown = Math.min(1, neg * 1.4);
  const anger = smoothstep(0.45, 1, neg); // only a clearly poor run turns a frown into anger
  const imp = Math.max(0, Math.min(1, impatience));
  const wow = Math.max(0, Math.min(1, impressed)) * (0.4 + 0.6 * P.up);
  const side = Math.sign(Math.sin(seed * 1.7)) || 1;
  const calm = 1 - 0.7 * anger; // an angry face stops drifting: a fixed stare
  const d = (ch, amp) => drift(t, seed, ch) * amp * P.drift;
  const glance = imp * glanceAway(t, seed);
  const sigh = imp * sighAt(t, seed);

  let browY = P.browY + 0.3 * pos - 0.3 * frown - 0.25 * anger - 0.1 * imp + 0.55 * wow + d(1, 0.05);
  let browIn = P.browIn + 0.3 * pos - 0.6 * frown - 0.45 * anger + 0.15 * wow + d(2, 0.04);
  const browTilt = 0.8 * imp * side;
  let eyeOpen = P.eyeOpen + 0.05 * pos - 0.08 * frown - 0.12 * anger - 0.38 * imp + 0.18 * wow;
  const squint = 0.55 * pos + 0.15 * frown + 0.55 * anger;
  let smile = P.smile + 0.65 * pos - 0.55 * frown - 0.35 * anger - 0.25 * imp + 0.35 * wow + d(3, 0.04);
  // A sigh opens the lips a little.
  let mouthOpen = 0.14 * sigh;
  let lipPress = 0.35 * frown + 0.7 * anger + 0.55 * imp;
  const mouthSide = 0.7 * imp * side;
  const flush = 0.9 * anger;
  let gazeX = d(4, 0.12) * calm - 0.85 * glance * side;
  let gazeY = d(5, 0.08) * calm - 0.35 * glance;
  let headPitch = d(6, 0.025) * calm + 0.07 * anger + 0.05 * glance - 0.06 * sigh;
  let headYaw = d(7, 0.035) * calm - 0.18 * glance * side;
  let headRoll = d(8, 0.02) + (personality === 'warm' && mode === 'listen' ? 0.06 + 0.05 * pos : 0) + 0.09 * imp * side;
  let lean = 0.04 + 0.1 * pos + 0.09 * anger - 0.04 * frown * (1 - anger) - 0.14 * imp;

  if (mode === 'speak') {
    const v = Math.max(0, Math.min(1, voice));
    mouthOpen = 0.12 + 0.7 * v;
    lipPress *= 0.3;
    browY += 0.18 * v; // brows lift on stressed syllables
    smile = smile * 0.6; // talking flattens the smile a little
    headPitch += 0.03 * Math.sin(t * 2.1 + seed);
  } else if (mode === 'think') {
    // Look up and aside, press the lips, inner brows up slightly.
    gazeX += 0.55 * side;
    gazeY += 0.5;
    browIn += 0.25;
    browY += 0.1;
    smile -= 0.18;
    lipPress += 0.25;
    headRoll += 0.06;
    headYaw += 0.08 * side;
  } else if (mode === 'idle') {
    gazeY -= 0.35; // glancing at notes on the desk
    headPitch += 0.12;
  }

  const out = { browY, browIn, browTilt, eyeOpen, squint, gazeX, gazeY, smile, mouthOpen, lipPress, mouthSide, flush, headPitch, headYaw, headRoll, lean };
  for (const k of Object.keys(out)) out[k] = clamp(out[k], RANGE[k]);
  return out;
}

/** Named points in the (regard, impatience) space, for the face lab and the demo. */
export const EXPRESSIONS = {
  happy: { regard: 1, impatience: 0 },
  neutral: { regard: 0, impatience: 0 },
  frown: { regard: -0.5, impatience: 0 },
  angry: { regard: -1, impatience: 0 },
  impatient: { regard: -0.2, impatience: 1 },
};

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

/**
 * Impatience builds while the interviewer waits (a long silence, eyes down on notes) and fades once
 * the candidate talks to them again. The strict interviewer runs out of patience sooner.
 */
export function updateImpatience(impatience, { silentFor = 0, down = false } = {}, dt = 0.25, personality = 'warm') {
  const P = PERSONALITY[personality] || PERSONALITY.warm;
  let target = Math.max(0, silentFor - 2.5 * P.patience) * (0.18 / P.patience) + (down ? 0.35 / P.patience : 0);
  target = Math.min(1, target);
  const rate = target > impatience ? 0.4 : 0.8; // patience returns faster than it runs out
  return impatience + (target - impatience) * (1 - Math.exp(-rate * dt));
}
