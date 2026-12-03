// What the LLM is allowed to read about a practice session, and nothing else.
// Pure functions: no DOM, no storage, no network. The caller reads storage and passes the pieces in.
// Video, audio and per-frame tracking signals never reach the model: every field below is copied
// by name, so anything not listed here (a recording, raw signals, a new field someone adds) stays out.
// Design: docs/LLM_PIPELINE.md

import { FOCUS } from './presets.js';

export const LLM_INPUT_VERSION = 1;

/** Caps that keep the packet small enough for a 4B model running on the user's device. */
export const LIMITS = {
  moments: 8,
  keyPoints: 7,
  keyPointChars: 160,
  transcriptLines: 60,
  lineChars: 200,
  history: 3,
  hintsPerPoint: 2,
};

/** Moments the model may cite. Same vocabulary as insights.js; 'phone' is noise, like there. */
const MOMENT_TYPES = new Set(['reading', 'silence', 'left', 'warning', 'ended', 'confused', 'eye_good', 'question']);

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const clip = (s, n) => {
  const str = String(s ?? '').replace(/\s+/g, ' ').trim();
  return str.length > n ? `${str.slice(0, n - 1)}…` : str;
};

/** 75 -> "01:15" */
export function mmss(sec) {
  const s = Math.max(0, Math.round(num(sec) ?? 0));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/**
 * The speaker's own prepared points, from what they typed in setup.
 * keyMessages first (one point per line), then the script. The onboarding warm-up stores its
 * question in keyMessages, so a warm-up has a prompt but no prepared points.
 */
export function keyPointsFrom(config = {}) {
  if (config.challengeId === 'warmup') return [];
  const source = String(config.keyMessages || '').trim() || String(config.script || '').trim();
  if (!source) return [];
  let parts = source
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*(?:[-*•‧·]|\d+[.)、])\s*/, '').trim())
    .filter(Boolean);
  // A single paragraph: split into sentences instead.
  if (parts.length === 1) parts = parts[0].split(/(?<=[。！？!?；;]|\.\s)/).map((p) => p.trim()).filter(Boolean);
  return parts.slice(0, LIMITS.keyPoints).map((p) => clip(p, LIMITS.keyPointChars));
}

/**
 * Everything that could be "the one thing to fix first", most important first.
 * Same thresholds and order as firstFixFrom() in insights.js, which keeps picking the default.
 * The model may only choose from this list.
 */
export function fixCandidates(m = {}) {
  const out = [];
  const types = new Set((m.events || []).map((e) => e.type));
  const coverage = Array.isArray(m.coverage) && m.coverage.length ? Math.min(...m.coverage) : null;
  if (m.endedByRoom) out.push('ended');
  if (m.notesPct >= 25) out.push('reading');
  if (m.left > 0) out.push('left');
  if (m.eyePct < 55) out.push('eye');
  if (m.venue !== 'office' && coverage !== null && coverage < 12) out.push('coverage');
  if (types.has('silence')) out.push('silence');
  if (types.has('confused')) out.push('confused');
  if (!out.length) out.push('keep');
  return out;
}

function attentionSummary(series) {
  const a = Array.isArray(series) ? series.filter((v) => num(v) !== null) : [];
  if (!a.length) return null;
  const min = Math.min(...a);
  return { start: a[0], min, minAt: mmss(a.indexOf(min)), end: a[a.length - 1] };
}

function metricsFrom(m) {
  return {
    seconds: num(m.seconds),
    eyePct: num(m.eyePct),
    notesPct: num(m.notesPct),
    facePct: num(m.facePct),
    // Without body tracking the gesture number is meaningless; say so instead of sending 0.
    gesturePct: m.hasPose || m.simulated ? num(m.gesturePct) : null,
    speakingPct: num(m.speakingPct),
    coverageLeftMiddleRight: Array.isArray(m.coverage) ? m.coverage.map(num) : null,
    attention: attentionSummary(m.attention),
    audienceLeft: num(m.left),
    audienceTotal: num(m.total),
    endedByRoom: Boolean(m.endedByRoom),
    simulated: Boolean(m.simulated),
  };
}

function momentsFrom(events) {
  return (Array.isArray(events) ? events : [])
    .filter((e) => MOMENT_TYPES.has(e?.type) && num(e.t) !== null)
    .sort((a, b) => a.t - b.t)
    .slice(0, LIMITS.moments)
    .map((e) => ({ type: e.type, at: mmss(e.t) }));
}

function transcriptFrom(segments) {
  const list = (Array.isArray(segments) ? segments : []).filter((s) => String(s?.text ?? '').trim());
  return {
    lines: list.slice(0, LIMITS.transcriptLines).map((s) => `[${mmss(s.t)}] ${clip(s.text, LIMITS.lineChars)}`),
    truncated: list.length > LIMITS.transcriptLines,
  };
}

function hintsFrom(hints, pointCount) {
  const perPoint = {};
  return (Array.isArray(hints) ? hints : [])
    .filter((h) => Number.isInteger(h?.point) && h.point >= 0 && h.point < pointCount && num(h.score) !== null)
    .sort((a, b) => b.score - a.score)
    .filter((h) => (perPoint[h.point] = (perPoint[h.point] || 0) + 1) <= LIMITS.hintsPerPoint)
    .sort((a, b) => a.point - b.point)
    .map((h) => ({ point: h.point + 1, at: mmss(h.t), score: Math.round(h.score * 100) / 100 }));
}

function historyFrom(history, currentId) {
  return (Array.isArray(history) ? history : [])
    .filter((h) => h && h.id !== currentId)
    .slice(0, LIMITS.history)
    .map((h) => ({
      eyePct: num(h.eyePct),
      notesPct: num(h.notesPct),
      attentionEnd: num(h.attentionEnd),
      fix: h.fix?.type ?? null,
      simulated: Boolean(h.simulated),
    }));
}

function focusFrom(profile) {
  const worries = profile?.answers?.worries?.value;
  const id = Array.isArray(worries) && worries.length && !worries.includes('unsure') ? worries[0] : 'unsure';
  return { id, label: FOCUS[id]?.en ?? FOCUS.unsure.en };
}

/**
 * The single place that decides what the LLM reads.
 *
 * @param {object}  p
 * @param {object}  p.session     getSession(): { id, situation, metrics }
 * @param {object}  [p.config]    getConfig(): scenario, practiceLanguage, keyMessages, script, challengeId
 * @param {object}  [p.profile]   getProfile(): onboarding answers
 * @param {Array}   [p.history]   getHistory(): newest first
 * @param {Array}   [p.transcript]  [{ t: seconds, text }] from on-device speech-to-text
 * @param {Array}   [p.hints]     [{ point: 0-based index, t, score }] from on-device embeddings
 * @param {string}  [p.prediction]  what the user expected before this rep
 * @param {object}  [p.options]   { allowTranscript: true } — the user can turn the transcript off
 * @returns {object|null} null when the session has no measurements
 */
export function buildLlmInput({ session, config = {}, profile = null, history = [], transcript = [], hints = [], prediction = '', options = {} } = {}) {
  const m = session?.metrics;
  if (!m || !(m.seconds > 0)) return null;
  const allowTranscript = options.allowTranscript !== false;
  const keyPoints = keyPointsFrom(config);
  const words = allowTranscript ? transcriptFrom(transcript) : { lines: [], truncated: false };

  return {
    version: LLM_INPUT_VERSION,
    context: {
      scenario: config.scenario ?? null,
      situation: session.situation ?? null,
      venue: m.venue ?? null,
      language: config.practiceLanguage ?? null,
      prompt: config.challengeId === 'warmup' ? clip(config.keyMessages, LIMITS.keyPointChars) || null : null,
      focus: focusFrom(profile),
      targetDate: profile?.answers?.when?.value ?? null,
    },
    prediction: clip(prediction, LIMITS.lineChars) || null,
    metrics: metricsFrom(m),
    moments: momentsFrom(m.events),
    keyPoints,
    transcript: allowTranscript ? words.lines : null,
    transcriptTruncated: words.truncated,
    similarityHints: allowTranscript ? hintsFrom(hints, keyPoints.length) : [],
    history: historyFrom(history, session.id),
    candidates: fixCandidates(m),
  };
}

/** "keyPoints" -> "key_points" */
const tagOf = (key) => key.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);

/**
 * The packet as XML-tagged blocks for the user message, so data never mixes with instructions.
 * Transcript lines go in as plain text; everything else as compact JSON.
 */
export function promptBlocks(input, keys) {
  return keys
    .filter((k) => input && k in input)
    .map((k) => {
      const v = input[k];
      const body = k === 'transcript' && Array.isArray(v) ? v.join('\n') : JSON.stringify(v);
      return `<${tagOf(k)}>\n${body}\n</${tagOf(k)}>`;
    })
    .join('\n');
}
