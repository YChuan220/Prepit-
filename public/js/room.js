// Interview room: a full-screen 3D interview seen from the candidate's chair.
// The interviewer asks (voice + caption), the candidate taps the mouth button to answer within the
// question's time, and the interviewer's face reacts to eye contact, hands and pauses as they go.
// No scores on screen; eye contact and gestures are measured over answer time for the review.
import { t, getLang } from './i18n.js';
import { getConfig, saveConfig, getProfile, saveSession, saveRecording, loadDeck } from './store.js';
import { bootPage, esc, icon, fmtTime, refreshIcons } from './ui.js';
import { normalizeBank, planInterview, planRound, bankRules, randomIdsOf, questionText, FIELDS } from './questions.js';
import { updateRegard, updateImpatience, PERSONALITY } from './face-model.js';
import { runTour } from './spotlight.js';
import { CANDIDATES, turnOrder, candidateLine, shouldInterrupt, INTERRUPT, HAND_BACK, GROUP_TIME_FACTOR } from './group-core.js';

const config = getConfig();
// First visit from onboarding: a spotlight tour of the room before the camera is asked for.
const TOUR = params0().get('tour') === '1' || (config.origin === 'onboarding' && !config.tourDone);
function params0() {
  return new URLSearchParams(location.search);
}
const $ = (id) => document.getElementById(id);
const L = (pair) => (getLang() === 'en' ? pair.en : pair.zh);
const DEBUG = /debug/.test(location.search + location.hash);
const params = new URLSearchParams(location.search);

/* ---------- what kind of interview ---------- */
const FORMAT = (() => {
  const f = params.get('format') || config.format;
  if (f === 'oneOnOne' || f === 'panel' || f === 'group') return f;
  return config.venue === 'meeting' ? 'panel' : 'oneOnOne';
})();
const PERSONA = params.get('personality') || config.personality || 'warm';
const FIELD = (() => {
  const f = params.get('field') || config.field || getProfile()?.answers?.field?.value;
  // Marketing is the only field with the team's real questions so far.
  return FIELDS.includes(f) ? f : 'marketing';
})();
const DURATION = Number(params.get('sec')) || Number(config.interviewSec) || Number(config.timeLimit) || 60;
// Questions are asked in the interface language.
const SPEAK_LANG = getLang();
const LAST_ROUND_KEY = `prep:lastRound:${FIELD}`;
const GROUP = FORMAT === 'group';

const state = {
  phase: 'camera', // camera | loading | calibrate | ready | live | ended
  step: 'intro', // live steps: intro | asking | waiting | answering | thinking | closing
  stream: null,
  tracker: null,
  stage: null,
  recorder: null,
  chunks: [],
  paused: false,
  ending: false,
  leaving: false,
  calibStep: 0,
  plan: [],
  qi: -1,
  asker: 0,
  remaining: DURATION,
  answerLeft: null,
  answerTotal: 0,
  answerStarted: 0,
  timeUpFlash: false,
  regard: 0,
  impatience: 0,
  silentFor: 0,
  lastMoveAt: -99,
  voice: (() => {
    try {
      return localStorage.getItem('prep:voice') !== 'off';
    } catch {
      return true;
    }
  })(),
  deck: null,
  slide: 1,
  slides: 0,
  touring: false,
  // Group interviews: who is talking now (a candidate id), their line, and the turn you are waiting on.
  speaker: null,
  speakerLine: '',
  waitingFor: 0,
  interrupted: false,
  turnDone: null,
};
const showHud = () => state.phase === 'live' || state.touring;

/* Measured over answer time only (the interviewer's turn does not count). */
const M = { time: 0, face: 0, eyeOn: 0, down: 0, gesture: 0, hands: 0, speaking: 0, bins: [0, 0, 0], events: [], regard: [], answers: [] };
const pctOf = (x) => (M.time ? Math.round((x / M.time) * 100) : 0);
let liveT = 0; // seconds since the interview started
const addEvent = (type, extra = {}) => M.events.push({ type, t: Math.round(liveT), ...extra });

/* ---------- question bank ---------- */
async function loadPlan() {
  try {
    const res = await fetch(`data/questions/${FIELD}.json`, { cache: 'no-cache' });
    const raw = await res.json();
    const bank = normalizeBank(raw, FIELD);
    const rules = bankRules(raw);
    const seed = Number(params.get('seed')) || (Date.now() % 100000);
    if (rules) {
      let previous = [];
      try {
        previous = JSON.parse(localStorage.getItem(LAST_ROUND_KEY) || '[]');
      } catch {
        previous = [];
      }
      // The whole round is drawn, so the next one avoids all of it even when time cuts this one short.
      const full = planRound(bank, rules, { seed, previous });
      state.roundRandomIds = randomIdsOf(full);
      // In a group round the others answer too, so fewer questions fit in the same time.
      state.plan = planRound(bank, rules, { seed, previous, durationSec: GROUP ? DURATION * GROUP_TIME_FACTOR : DURATION });
    } else {
      state.plan = planInterview(bank, { durationSec: GROUP ? DURATION * GROUP_TIME_FACTOR : DURATION, seed });
    }
  } catch (err) {
    console.error('[room] question bank', err);
    state.plan = [{ id: 'fallback', type: 'fixed', text: { en: 'Please introduce yourself.', zh: '請先自我介紹。' }, answerSec: 60, open: false }];
  }
}

/* ---------- 3D stage ---------- */
async function buildStage() {
  try {
    const { createInterviewStage } = await import('./interview3d.js');
    state.stage = createInterviewStage($('stage3d'), { format: FORMAT, personality: PERSONA, seed: 7 });
    $('stage3d').setAttribute('aria-label', t(`iv_format_${FORMAT}`));
  } catch (err) {
    console.error(err);
    $('main').insertAdjacentHTML(
      'beforeend',
      `<p class="absolute inset-x-6 top-1/2 z-10 -translate-y-1/2 rounded-corner border-detail border-outline bg-amber p-4 text-center font-semibold">${esc(t('room_no3d'))}</p>`,
    );
  }
}

/* ---------- camera + tracking ---------- */
async function enableCamera() {
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: true });
    const v = $('self-video');
    v.srcObject = state.stream;
    await v.play().catch(() => {});
  } catch {
    state.stream = null;
  }
  await startTracking();
}

async function startTracking() {
  state.phase = 'loading';
  renderOverlay();
  const { createTracker } = await import('./tracker.js');
  state.tracker = createTracker({ video: $('self-video'), stream: state.stream });
  window.__prep = { tracker: state.tracker, state, metrics: M, stage: () => state.stage };
  state.tracker.onUpdate(onSignals);
  await state.tracker.ready;
  state.phase = state.tracker.status === 'ready' && !state.tracker.calibrated ? 'calibrate' : 'ready';
  renderOverlay();
  renderHud();
}

let lastHead = 0;
function onSignals(s) {
  const now = performance.now();
  if (state.stage && now - lastHead > 30) {
    lastHead = now;
    state.stage.setHead(s.headX, s.headY);
  }
}

const CALIB_STEPS = ['center', 'left', 'right', 'notes'];
async function runCalibration() {
  const tr = state.tracker;
  tr.resetCalibration();
  for (let i = 0; i < CALIB_STEPS.length; i++) {
    state.calibStep = i + 1;
    renderOverlay();
    await new Promise((r) => setTimeout(r, 700));
    await tr.calibrate(CALIB_STEPS[i]);
  }
  state.calibStep = 0;
  state.calibWarn = !tr.horizontalOk;
  state.phase = state.calibWarn ? 'calibrate' : 'ready';
  renderOverlay();
}

/* ---------- interviewer voice (on-device speech synthesis, captions always on) ---------- */
let voices = [];
function loadVoices() {
  try {
    voices = window.speechSynthesis?.getVoices() || [];
  } catch {
    voices = [];
  }
}
loadVoices();
window.speechSynthesis?.addEventListener?.('voiceschanged', loadVoices);

function pickVoice(lang) {
  const want = lang === 'zh' ? [/zh[-_]TW/i, /zh[-_]HK/i, /zh/i] : [/en[-_]US/i, /en[-_]GB/i, /en/i];
  for (const re of want) {
    const v = voices.find((x) => re.test(x.lang) && x.localService) || voices.find((x) => re.test(x.lang));
    if (v) return v;
  }
  return null;
}

/** Other candidates get other voices in the same language when the device has them. */
function candidateVoice(cand) {
  const re = SPEAK_LANG === 'zh' ? /zh/i : /en/i;
  const pool = voices.filter((x) => re.test(x.lang));
  const main = pickVoice(SPEAK_LANG);
  const rest = pool.filter((x) => x !== main);
  const k = CANDIDATES.indexOf(cand);
  return rest.length ? rest[k % rest.length] : main;
}

/** Speak a line; resolves when done (or after an estimate when speech is off or unavailable). */
function say(text, { who = 0, cand = null } = {}) {
  const slow = cand?.rate ? 1 / cand.rate : 1;
  const estimate = Math.min(16000, Math.max(1600, text.length * (SPEAK_LANG === 'zh' ? 230 : 70) * slow));
  state.stage?.setMode(who, 'speak');
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      clearTimeout(fallback);
      state.stage?.setMode(who, 'listen');
      resolve();
    };
    // If speech never reports the end (no voices, background tab), the caption still moves on.
    const fallback = setTimeout(finish, state.voice && window.speechSynthesis ? estimate * 1.8 + 1500 : estimate);
    if (!state.voice || !window.speechSynthesis || typeof SpeechSynthesisUtterance === 'undefined') return;
    try {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = SPEAK_LANG === 'zh' ? 'zh-TW' : 'en-US';
      const v = cand ? candidateVoice(cand) : pickVoice(SPEAK_LANG);
      if (v) u.voice = v;
      const P = PERSONALITY[state.stage?.people?.[who]?.personality || PERSONA];
      u.rate = cand ? cand.rate : P === PERSONALITY.strict ? 1.08 : 0.98;
      u.pitch = cand ? cand.pitch : P === PERSONALITY.strict ? 0.9 : 1.05;
      u.onend = finish;
      u.onerror = finish;
      window.speechSynthesis.speak(u);
    } catch {
      /* captions carry on */
    }
  });
}

/* ---------- the interview ---------- */
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const current = () => state.plan[state.qi] || null;

async function nextQuestion() {
  if (state.ending) return;
  state.qi += 1;
  const q = current();
  // Out of questions, or not enough time left for a real answer: close the interview.
  if (!q || (state.qi > 0 && state.remaining < 20)) return closeInterview();
  const count = state.stage?.count || 1;
  state.asker = count === 1 ? 0 : [1, 0, 2][state.qi % 3];
  for (let i = 0; i < count; i++) state.stage?.setLook(i, i === state.asker ? 'you' : state.asker);
  // Other candidates watch the interviewer who asks.
  for (const p of state.stage?.people || []) if (p.role === 'candidate') state.stage.setLook(p.i, state.asker);
  state.step = 'asking';
  addEvent('question', { id: q.id });
  renderHud();
  await say(questionText(q, SPEAK_LANG), { who: state.asker });
  if (state.ending) return;
  if (GROUP) return groupTurns();
  for (let i = 0; i < count; i++) state.stage?.setLook(i, 'you');
  state.step = 'waiting';
  state.silentFor = 0;
  renderHud();
  $('btn-answer').focus({ preventScroll: true });
}

/* ---------- group interview: everyone answers in turn ---------- */
const candIndex = (id) => state.stage?.candidate(CANDIDATES.findIndex((c) => c.id === id)) ?? null;

/** Everyone looks at whoever is talking: a candidate index, or 'you'. */
function lookAtSpeaker(target) {
  const people = state.stage?.people || [];
  for (const p of people) {
    if (p.i === target) continue;
    // Candidates watch the speaker, or the asking interviewer when you are the one talking.
    state.stage.setLook(p.i, p.role === 'candidate' && target === 'you' ? state.asker : target);
  }
}

async function candidateSpeaks(id, text, { pause = 0 } = {}) {
  const cand = CANDIDATES.find((c) => c.id === id);
  const idx = candIndex(id);
  state.speaker = id;
  state.speakerLine = text;
  state.step = 'others';
  lookAtSpeaker(idx);
  renderHud();
  if (pause) {
    state.stage?.glanceAt(idx);
    state.stage?.setMode(idx, 'think');
    await wait(pause);
    if (state.ending) return;
  }
  addEvent('other', { who: id });
  state.stage?.glanceAt(idx);
  await say(text, { who: idx, cand });
  state.stage?.glanceAt(null);
  state.speaker = null;
  state.speakerLine = '';
}

/** Your turn: resolves when your answer is over (or the bold one took it and handed it back). */
function yourTurn() {
  state.step = 'waiting';
  state.silentFor = 0;
  state.waitingFor = 0;
  lookAtSpeaker('you');
  for (let i = 0; i < (state.stage?.count || 0); i++) state.stage.setLook(i, 'you');
  renderHud();
  $('btn-answer').focus({ preventScroll: true });
  return new Promise((resolve) => (state.turnDone = resolve));
}

async function groupTurns() {
  const qi = state.qi;
  const order = turnOrder(qi, Number(params.get('seed')) || 7);
  state.interrupted = false;
  for (const who of order) {
    if (state.ending || state.step === 'closing' || state.qi !== qi) return;
    if (who === 'you') {
      await yourTurn();
      continue;
    }
    const line = candidateLine(who, qi, SPEAK_LANG);
    await candidateSpeaks(who, line, { pause: who === 'slow' ? 1400 : 0 });
    if (state.ending) return;
    // The slow one wins the room; the steady one gets a polite nod.
    if (who === 'slow') {
      for (let i = 0; i < (state.stage?.count || 0); i++) state.stage.impress(i);
      state.stage?.nod(state.asker);
    } else if (who === 'steady') state.stage?.nod(state.asker);
    await wait(450);
  }
  if (state.ending || state.step === 'closing') return;
  state.step = 'thinking';
  renderHud();
  await wait(900);
  nextQuestion();
}

/** The bold candidate cuts in: before you start, or in a long pause. Your turn comes back after. */
async function interrupt(kind) {
  state.interrupted = true;
  addEvent('interrupted', { kind });
  if (kind === 'pause') {
    // Your answer ends where you stopped.
    const q = current();
    M.answers.push(answerRecord(q, { timeUp: false, cutOff: true }));
  }
  const line = `${L(INTERRUPT[kind])} ${candidateLine('bold', state.qi + 1, SPEAK_LANG)}`;
  await candidateSpeaks('bold', line);
  if (state.ending) return;
  if (kind === 'waiting') {
    // The interviewer brings it back to you.
    state.step = 'asking';
    for (let i = 0; i < (state.stage?.count || 0); i++) state.stage.setLook(i, i === state.asker ? 'you' : state.asker);
    renderHud();
    await say(L(HAND_BACK), { who: state.asker });
    if (state.ending) return;
    state.step = 'waiting';
    state.waitingFor = 0;
    lookAtSpeaker('you');
    renderHud();
    return;
  }
  finishTurn();
}

function finishTurn() {
  const done = state.turnDone;
  state.turnDone = null;
  done?.();
}

function startAnswer() {
  const q = current();
  if (!q || state.step !== 'waiting') return;
  state.step = 'answering';
  state.answerStarted = liveT;
  state.cur = { time: 0, eyeOn: 0, gesture: 0, speaking: 0 };
  // Never longer than what is left of the interview.
  state.answerLeft = q.open ? null : Math.min(q.answerSec, state.remaining);
  state.answerTotal = state.answerLeft;
  renderHud();
}

async function endAnswer(reason = 'tap') {
  const q = current();
  if (state.step !== 'answering' || !q) return;
  M.answers.push(answerRecord(q, { timeUp: reason === 'time' }));
  if (reason === 'time') addEvent('timeup', { id: q.id });
  state.step = 'thinking';
  state.timeUpFlash = reason === 'time';
  renderHud();
  // A beat of thought, then a reaction that matches how the answer looked.
  const who = state.asker;
  state.stage?.setMode(who, 'think');
  await wait(1300);
  state.timeUpFlash = false;
  state.stage?.setMode(who, 'listen');
  if (state.regard > 0.45) {
    state.stage?.nod(who);
    if (state.regard > 0.6) state.stage?.impress(who);
  }
  await wait(700);
  if (GROUP) return finishTurn();
  nextQuestion();
}

async function closeInterview() {
  if (state.step === 'closing' || state.ending) return;
  if (state.step === 'answering') {
    const q = current();
    M.answers.push(answerRecord(q, { timeUp: true }));
  }
  state.step = 'closing';
  finishTurn(); // a group round waiting on your turn stops here
  renderHud();
  const lead = (state.stage?.count || 1) === 1 ? 0 : 1;
  await say(L({ en: "Thank you. That's all for today.", zh: '謝謝你，今天就到這裡。' }), { who: lead });
  handleEnd();
}

/* ---------- live loop ---------- */
let tickTimer = null;
let secTimer = null;
const TICK = 0.25;

function tick() {
  if (state.paused || state.phase !== 'live') return;
  const s = state.tracker?.signals;
  liveT += TICK;
  if (s) {
    if (s.handsVisible && s.gesture > 0.06) state.lastMoveAt = liveT;
    const gesturing = Boolean(s.handsVisible) && liveT - state.lastMoveAt < 1.2;
    const answering = state.step === 'answering';
    if (answering) {
      const c = state.cur;
      if (c) {
        c.time += TICK;
        if (s.eyeOn) c.eyeOn += TICK;
        if (gesturing) c.gesture += TICK;
        if (s.speaking) c.speaking += TICK;
      }
      M.time += TICK;
      if (s.face) M.face += TICK;
      if (s.eyeOn) {
        M.eyeOn += TICK;
        M.bins[s.gazeX < -0.33 ? 0 : s.gazeX > 0.33 ? 2 : 1] += TICK;
      }
      if (s.down) M.down += TICK;
      if (s.handsVisible) M.hands += TICK;
      if (gesturing) M.gesture += TICK;
      if (s.speaking) M.speaking += TICK;
    }
    // The interviewer reads you while you answer and while they wait for you to start.
    if (answering || state.step === 'waiting') {
      state.silentFor = s.speaking && answering ? 0 : state.silentFor + TICK;
      state.regard = updateRegard(state.regard, { eyeOn: s.eyeOn, down: s.down, gesturing, speaking: answering && s.speaking, silentFor: state.silentFor }, TICK);
      state.stage?.setRegard(state.regard);
      // Waiting for an answer that does not start, long pauses, reading notes: patience runs out.
      state.impatience = updateImpatience(state.impatience, { silentFor: state.silentFor, down: s.down }, TICK, PERSONA);
      state.stage?.setImpatience(state.impatience);
      // Occasional nods when it is going well; the warm interviewer nods more.
      const rate = PERSONALITY[PERSONA]?.nodRate ?? 0.1;
      if (answering && state.regard > 0.35 && Math.random() < rate * TICK) state.stage?.nod(state.asker);
    }
  }
  if (GROUP && !state.interrupted && (state.step === 'waiting' || state.step === 'answering')) {
    if (state.step === 'waiting') state.waitingFor += TICK;
    const kind = shouldInterrupt({
      step: state.step,
      waitingFor: state.waitingFor,
      silentFor: state.silentFor,
      micReady: state.tracker?.status === 'ready' && Boolean(state.stream),
      alreadyThisQuestion: state.interrupted,
    });
    if (kind) interrupt(kind);
  }
  renderSignals();
}

function second() {
  if (state.paused || state.phase !== 'live') return;
  state.remaining = Math.max(0, state.remaining - 1);
  M.regard.push(Math.round(state.regard * 100) / 100);
  if (state.step === 'answering' && state.answerLeft !== null) {
    state.answerLeft = Math.max(0, state.answerLeft - 1);
    if (state.answerLeft === 0) endAnswer('time');
  }
  if (state.remaining === 0 && !['closing'].includes(state.step)) closeInterview();
  renderClock();
  renderAnswer();
}

/* ---------- rendering ---------- */
function eyeState(s) {
  const tr = state.tracker;
  if (!tr) return null;
  if (tr.status !== 'ready') return ['bg-rule', t('iv_eyeSim')];
  if (!s?.face) return ['bg-pink', t('iv_eyeNoFace')];
  if (s.down) return ['bg-amber', t('iv_eyeDown')];
  if (!s.eyeOn) return ['bg-amber', t('iv_eyeAway')];
  if (FORMAT !== 'oneOnOne') return ['bg-mint', t(s.gazeX < -0.33 ? 'iv_eyeLeft' : s.gazeX > 0.33 ? 'iv_eyeRight' : 'iv_eyeMid')];
  return ['bg-mint', t('iv_eyeYou')];
}

function renderSignals() {
  const s = state.tracker?.signals;
  const tr = state.tracker;
  const e = eyeState(s);
  const dbg = DEBUG && s?.raw ? ` · gx ${s.raw.gx} dn ${s.raw.dn}/${s.raw.thr}` : '';
  if (state.touring) {
    $('eye-pill').hidden = false;
    $('eye-pill').innerHTML = `${icon('eye', 'h-4 w-4')}<span class="iv-dot bg-mint"></span><span class="truncate">${esc(t('iv_eyeYou'))}</span>`;
    $('hand-pill').hidden = false;
    $('hand-pill').innerHTML = `${icon('hand', 'h-4 w-4')}<span class="iv-dot bg-mint"></span><span class="hidden lg:inline">${esc(t('iv_handOn'))}</span>`;
    return refreshIcons();
  }
  $('eye-pill').hidden = !e;
  if (e) {
    $('eye-pill').innerHTML = `${icon('eye', 'h-4 w-4')}<span class="iv-dot ${e[0]}"></span><span class="truncate"><span class="sr-only">${esc(t('iv_eyeLabel'))}: </span>${esc(e[1] + dbg)}</span>`;
  }
  let hand = null;
  if (tr) {
    if (tr.status === 'ready' && !tr.hasPose?.()) hand = ['bg-rule', t('iv_handNA')];
    else if (!s?.handsVisible) hand = ['bg-rule', t('iv_handOff')];
    else if (liveT - state.lastMoveAt < 1.2 || tr.status !== 'ready') hand = ['bg-mint', t('iv_handOn')];
    else hand = ['bg-amber', t('iv_handStill')];
  }
  $('hand-pill').hidden = !hand;
  if (hand) {
    $('hand-pill').innerHTML = `${icon('hand', 'h-4 w-4')}<span class="iv-dot ${hand[0]}"></span><span class="sr-only">${esc(t('iv_handLabel'))}: </span><span class="hidden lg:inline">${esc(hand[1])}</span>`;
    $('hand-pill').title = `${t('iv_handLabel')}: ${hand[1]}`;
  }
  refreshIcons();
}

function renderClock() {
  const box = $('time-box');
  box.hidden = !showHud();
  $('time-left').textContent = fmtTime(state.remaining);
  $('time-bar').style.width = `${(state.remaining / DURATION) * 100}%`;
  box.dataset.warn = state.remaining <= 10 ? '2' : state.remaining <= 60 && DURATION > 60 ? '1' : state.remaining <= 30 ? '1' : '0';
}

function moodKey() {
  const r = state.regard;
  if (state.impatience > 0.5) return 'iv_mood_impatient';
  if (PERSONA === 'strict' && r < -0.7) return 'iv_mood_angry';
  if (PERSONA === 'strict') return r < -0.25 ? 'iv_mood_doubt' : r > 0.55 ? 'iv_mood_focus' : 'iv_mood_flat';
  return r > 0.45 ? 'iv_mood_keen' : r > 0 ? 'iv_mood_focus' : r > -0.3 ? 'iv_mood_flat' : 'iv_mood_doubt';
}

function renderQuestion() {
  const card = $('q-card');
  const q = current();
  card.hidden = !showHud();
  if (card.hidden) return;
  const statusKey = {
    intro: 'iv_status_intro',
    asking: 'iv_status_asking',
    waiting: 'iv_status_waiting',
    answering: 'iv_status_listening',
    thinking: 'iv_status_thinking',
    closing: 'iv_status_closing',
    others: 'iv_status_others',
  }[state.step];
  const statusDot = { asking: 'bg-accent', waiting: 'bg-amber', answering: 'bg-mint', thinking: 'bg-selection', closing: 'bg-rule', intro: 'bg-rule', others: 'bg-pink' }[state.step];
  const speaker = state.speaker ? CANDIDATES.find((c) => c.id === state.speaker) : null;
  const who = speaker ? L(speaker.name) : (state.stage?.count || 1) === 1 ? t('iv_who_only') : t(`iv_who_${state.asker}`);
  const typeTint = { fixed: 'bg-mint', field: 'bg-selection', unexpected: 'bg-pink', reverse: 'bg-amber' }[q?.type] || 'bg-selection';
  const category = q?.category ? L(q.category) : '';
  const text = state.step === 'closing' ? L({ en: "Thank you. That's all for today.", zh: '謝謝你，今天就到這裡。' }) : q ? questionText(q, SPEAK_LANG) : '';
  card.innerHTML = `
    <div class="flex flex-wrap items-center gap-1.5 text-[12px] font-bold">
      ${q ? `<span class="rounded-full border-2 border-outline bg-panel px-2 py-0.5 tabular-nums">${esc(t('iv_qOf').replace('{n}', state.qi + 1).replace('{total}', state.plan.length))}</span>` : ''}
      ${q ? `<span class="rounded-full border-2 border-outline ${typeTint} px-2 py-0.5">${esc(t(`iv_type_${q.type}`))}</span>` : ''}
      ${category && q.type !== 'unexpected' ? `<span class="truncate font-semibold text-ink/65">${esc(category)}</span>` : ''}
    </div>
    <p class="mt-2 font-display text-[clamp(15px,1.7vw,21px)] font-bold leading-snug ${speaker && state.speakerLine ? 'iv-covered' : ''}">${state.step === 'asking' || text ? (SPEAK_LANG === "zh" ? `「${esc(text)}」` : `“${esc(text)}”`) : ''}</p>
    <div class="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 border-t-2 border-dashed border-rule pt-2 text-[12px] font-semibold text-ink/80">
      <span class="inline-flex items-center gap-1.5"><span class="iv-dot ${statusDot} ${state.step === 'asking' || state.step === 'thinking' ? 'animate-pulse' : ''}"></span>${esc(who)} · ${esc(t(statusKey))}${state.step === 'asking' || state.step === 'thinking' ? '…' : ''}</span>
      <span class="inline-flex items-center gap-1">${icon('smile', 'h-3.5 w-3.5')}${esc(t('iv_mood'))}${getLang() === 'zh' ? '：' : ': '}${esc(t(moodKey()))}</span>
    </div>
    ${speaker && state.speakerLine ? `<p class="mt-2 rounded-[12px] border-2 border-outline bg-pink/25 px-2.5 py-1.5 text-[13px] leading-snug"><span class="font-bold">${esc(L(speaker.name))}</span>${getLang() === 'zh' ? '：' : ': '}${esc(state.speakerLine)}</p>` : ''}`;
  refreshIcons();
}

const MOUTH_SVG = (active) => `
  <svg viewBox="0 0 40 40" class="h-8 w-8" aria-hidden="true">
    <path d="M5 19 Q12 11 20 15 Q28 11 35 19 Q28 30 20 30 Q12 30 5 19 Z" fill="${active ? '#ff78c5' : '#f39ab8'}" stroke="#252b3a" stroke-width="2.4" stroke-linejoin="round"/>
    <path d="M7 19.5 Q20 23 33 19.5" fill="none" stroke="#252b3a" stroke-width="2.2" stroke-linecap="round"/>
  </svg>`;

function renderAnswer() {
  const btn = $('btn-answer');
  const hint = $('answer-hint');
  const live = showHud();
  btn.hidden = !live;
  hint.hidden = !live;
  if (!live) return;
  const q = current();
  const step = state.step;
  const canTap = step === 'waiting' || step === 'answering';
  btn.disabled = !canTap;
  let st = 'asking';
  let label = t('iv_ansAsking');
  let face = MOUTH_SVG(false);
  if (state.timeUpFlash) {
    st = 'asking';
    label = t('iv_ansTimeUp');
    face = icon('alarm-clock-off', 'h-7 w-7');
  } else if (step === 'waiting') {
    st = 'ready';
    label = t('iv_ansReady');
    face = MOUTH_SVG(true);
  } else if (step === 'answering' && state.answerLeft === null) {
    st = 'open';
    label = `${t('iv_ansOpen')} · ${t('iv_ansStop')}`;
    face = `<span class="font-display text-lg font-extrabold tabular-nums">${fmtTime(liveT - state.answerStarted)}</span>`;
  } else if (step === 'answering') {
    st = 'answering';
    label = t('iv_ansStop');
    face = `<span class="font-display text-xl font-extrabold tabular-nums">${state.answerLeft}</span>`;
    btn.style.setProperty('--p', String(state.answerTotal ? state.answerLeft / state.answerTotal : 0));
    btn.dataset.warn = state.answerLeft <= 10 ? '1' : '0';
  } else if (step === 'others') {
    const sp = CANDIDATES.find((c) => c.id === state.speaker);
    label = t('iv_ansOthers').replace('{name}', sp ? L(sp.name) : '');
  } else if (step === 'thinking') {
    label = t('iv_ansThinking');
  } else if (step === 'closing') {
    label = t('iv_status_closing');
  }
  btn.dataset.state = st;
  $('answer-face').innerHTML = face;
  btn.setAttribute('aria-label', step === 'answering' && state.answerLeft !== null ? `${t('iv_ansStop')} · ${t('iv_secLeft').replace('{s}', state.answerLeft)}` : label);
  hint.textContent = label;
  refreshIcons();
}

function renderVoice() {
  const b = $('btn-voice');
  b.innerHTML = icon(state.voice ? 'volume-2' : 'volume-x', 'h-5 w-5');
  b.setAttribute('aria-pressed', String(state.voice));
  b.setAttribute('aria-label', t(state.voice ? 'iv_voiceOn' : 'iv_voiceOff'));
  b.title = t(state.voice ? 'iv_voiceOn' : 'iv_voiceOff');
  refreshIcons();
}

function renderHud() {
  renderSignals();
  renderClock();
  renderQuestion();
  renderAnswer();
  renderVoice();
}

function renderOverlay() {
  const el = $('overlay');
  const card = (inner, wide = false) => `<div class="iv-card m-auto w-full ${wide ? 'max-w-xl' : 'max-w-md'} rounded-[22px] border-line border-outline bg-panel p-5 text-center shadow-hard md:p-6">${inner}</div>`;
  el.hidden = state.phase === 'live' || state.touring;
  const aiming = state.phase === 'calibrate' && state.calibStep > 0;
  el.classList.toggle('!bg-transparent', aiming);
  el.classList.toggle('!backdrop-blur-0', aiming);
  el.classList.toggle('!block', aiming);
  if (state.phase === 'camera') {
    el.innerHTML = card(`
      <span class="tile-icon mx-auto h-12 w-12 bg-pink">${icon('video', 'h-6 w-6')}</span>
      <h2 class="subheading mt-3">${esc(t('room_camTitle'))}</h2>
      <p class="mt-1 text-meta leading-relaxed text-ink/80">${esc(t('room_camBody'))}</p>
      <div class="mt-5 flex flex-wrap justify-center gap-3">
        <button type="button" id="btn-enable-cam" class="btn btn-primary">${icon('camera', 'h-5 w-5')}${esc(t('room_enableCamera'))}</button>
        <button type="button" id="btn-no-cam" class="link-back">${esc(t('room_noCamStart'))}</button>
      </div>`);
  } else if (state.phase === 'loading') {
    el.innerHTML = card(`
      <span class="tile-icon mx-auto h-12 w-12 bg-selection">${icon('loader', 'h-6 w-6 animate-spin')}</span>
      <h2 class="subheading mt-3">${esc(t('room_trackLoading'))}</h2>
      <p class="mt-1 text-meta text-ink/75">${esc(t('room_loadingNote'))}</p>`);
  } else if (state.phase === 'calibrate') {
    const step = CALIB_STEPS[state.calibStep - 1];
    if (step === 'notes') {
      el.innerHTML = `<div class="absolute inset-x-0 bottom-6 flex flex-col items-center gap-2 text-center">
          <p class="rounded-full border-detail border-outline bg-panel px-4 py-2 text-label font-bold shadow-hard-sm">${esc(t('iv_calibNotes'))}</p>
          <span class="tile-icon h-10 w-10 animate-bounce bg-amber">${icon('arrow-down', 'h-5 w-5')}</span>
        </div>`;
    } else if (step) {
      const left = { center: '50%', left: '9%', right: '91%' }[step];
      el.innerHTML = `
        <span class="calib-dot absolute top-[42%] -translate-x-1/2 -translate-y-1/2" style="left:${left}"></span>
        <p class="absolute inset-x-0 bottom-6 mx-auto w-fit rounded-full border-detail border-outline bg-panel px-4 py-2 text-center text-label font-bold shadow-hard-sm">
          ${esc(t('room_calibDot'))} <span class="tabular-nums text-ink/60">${state.calibStep}/4</span>
        </p>`;
    } else {
      el.innerHTML = card(`
        <span class="tile-icon mx-auto h-12 w-12 ${state.calibWarn ? 'bg-amber' : 'bg-mint'}">${icon(state.calibWarn ? 'triangle-alert' : 'crosshair', 'h-6 w-6')}</span>
        <h2 class="subheading mt-3">${esc(t(state.calibWarn ? 'room_calibWarnTitle' : 'room_calibTitle'))}</h2>
        <p class="mt-1 text-meta leading-relaxed text-ink/80">${esc(t(state.calibWarn ? 'room_calibWarnBody' : 'room_calibBody'))}</p>
        <div class="mt-5 flex flex-wrap justify-center gap-3">
          <button type="button" id="btn-calibrate" class="btn btn-primary">${icon('crosshair', 'h-5 w-5')}${esc(t(state.calibWarn ? 'room_calibAgain' : 'room_calibStart'))}</button>
          <button type="button" id="btn-calib-skip" class="link-back">${esc(t(state.calibWarn ? 'room_calibUseAnyway' : 'room_calibSkip'))}</button>
        </div>`);
    }
  } else if (state.phase === 'ready') {
    const sim = state.tracker?.status !== 'ready';
    const minutes = Math.max(1, Math.round(DURATION / 60));
    el.innerHTML = card(`
      <span class="iv-short-hide tile-icon mx-auto h-12 w-12 bg-amber">${icon(FORMAT === 'oneOnOne' ? 'user-round' : FORMAT === 'group' ? 'users-round' : 'users', 'h-6 w-6')}</span>
      <h2 class="subheading mt-3">${esc(t(`iv_format_${FORMAT}`))}</h2>
      <p class="mt-1 flex flex-wrap justify-center gap-1.5 text-[12px] font-bold">
        <span class="chip">${esc(t(`iv_field_${FIELD}`))}</span>
        <span class="chip">${esc(t(`iv_pers_${PERSONA}`))}</span>
        <span class="chip">${esc(t(state.plan.length === 1 ? 'iv_readyMetaOne' : 'iv_readyMeta').replace('{minutes}', minutes).replace('{n}', state.plan.length || '…'))}</span>
      </p>
      <ul class="mt-4 grid gap-x-5 gap-y-1.5 text-left sm:grid-cols-2 text-meta leading-relaxed text-ink/85">
        <li class="flex gap-2">${icon('mic', 'h-4 w-4 shrink-0 text-accent')}<span>${esc(t('iv_readyTip1'))}</span></li>
        <li class="flex gap-2">${icon('eye', 'h-4 w-4 shrink-0 text-accent')}<span>${esc(t('iv_readyTip2'))}</span></li>
        <li class="flex gap-2">${icon('hand', 'h-4 w-4 shrink-0 text-accent')}<span>${esc(t('iv_readyTip3'))}</span></li>
        <li class="flex gap-2">${icon('eye-off', 'h-4 w-4 shrink-0 text-accent')}<span>${esc(t('iv_readyNoScore'))}</span></li>
        ${GROUP ? `<li class="flex gap-2 sm:col-span-2">${icon('users-round', 'h-4 w-4 shrink-0 text-accent')}<span>${esc(t('iv_readyGroup').replace('{names}', CANDIDATES.map((c) => L(c.name)).join(getLang() === 'zh' ? '、' : ', ')))}</span></li>` : ''}
      </ul>
      ${sim ? `<p class="mt-3 rounded-corner border-detail border-outline bg-selection p-2.5 text-meta">${esc(t('room_simNotice'))}</p>` : ''}
      <button type="button" id="btn-start" class="btn btn-primary btn-lg mt-5" ${state.plan.length ? '' : 'disabled'}>${icon('play', 'h-5 w-5')}${esc(t(state.plan.length ? 'iv_start' : 'iv_loadingBank'))}</button>`, true);
  } else if (state.phase === 'ended') {
    el.innerHTML = card(`
      <span class="tile-icon mx-auto h-12 w-12 bg-mint">${icon('loader', 'h-6 w-6 animate-spin')}</span>
      <h2 class="subheading mt-3">${esc(t('iv_status_closing'))}</h2>`);
  }
  refreshIcons();
  el.querySelector('button')?.focus({ preventScroll: true });
}

/* ---------- session control ---------- */
function rememberRound() {
  if (!state.roundRandomIds) return;
  try {
    localStorage.setItem(LAST_ROUND_KEY, JSON.stringify(state.roundRandomIds));
  } catch {
    /* next round may repeat */
  }
}

function startRecording() {
  state.chunks = [];
  const stream = state.stream;
  if (!stream || !stream.getVideoTracks().length || typeof MediaRecorder === 'undefined') return;
  try {
    const recorder = new MediaRecorder(stream);
    recorder.ondataavailable = (e) => e.data.size > 0 && state.chunks.push(e.data);
    recorder.start(1000);
    state.recorder = recorder;
  } catch {
    state.recorder = null;
  }
}

async function begin() {
  state.phase = 'live';
  state.step = 'intro';
  state.remaining = DURATION;
  liveT = 0;
  renderOverlay();
  renderHud();
  tickTimer = setInterval(tick, TICK * 1000);
  secTimer = setInterval(second, 1000);
  startRecording();
  rememberRound();
  await wait(900);
  nextQuestion();
}

function handlePause(paused = !state.paused) {
  state.paused = paused;
  state.stage?.pause(state.paused);
  if (state.paused) window.speechSynthesis?.pause?.();
  else window.speechSynthesis?.resume?.();
  if (state.recorder) {
    if (state.paused && state.recorder.state === 'recording') state.recorder.pause();
    if (!state.paused && state.recorder.state === 'paused') state.recorder.resume();
  }
}

/** One answer for the result page: when it started (seconds into the recording), how long, and its own eye and gesture share. */
function answerRecord(q, extra = {}) {
  const c = state.cur || { time: 0, eyeOn: 0, gesture: 0, speaking: 0 };
  const share = (x) => (c.time ? Math.round((x / c.time) * 100) : 0);
  state.cur = null;
  return {
    id: q.id,
    type: q.type,
    start: Math.round(state.answerStarted || 0),
    seconds: Math.round(liveT - state.answerStarted),
    limit: q.answerSec,
    eyePct: share(c.eyeOn),
    gesturePct: share(c.gesture),
    speakingPct: share(c.speaking),
    ...extra,
  };
}

function summary() {
  const tot = M.bins.reduce((a, b) => a + b, 0) || 1;
  const regardEnd = Math.round(((state.regard + 1) / 2) * 100);
  return {
    // Interview fields
    format: FORMAT,
    personality: PERSONA,
    field: FIELD,
    durationSec: DURATION,
    questions: M.answers,
    asked: state.plan.slice(0, Math.max(0, state.qi + 1)).map((q) => ({ id: q.id, type: q.type, text: q.text, category: q.category || null })),
    handsPct: pctOf(M.hands),
    regard: M.regard,
    // Shared with the review page (eye contact and gestures over answer time)
    venue: FORMAT === 'panel' ? 'meeting' : 'office',
    simulated: state.tracker?.status !== 'ready',
    hasPose: Boolean(state.tracker?.hasPose?.()),
    seconds: Math.round(M.time),
    eyePct: pctOf(M.eyeOn),
    notesPct: pctOf(M.down),
    facePct: pctOf(M.face),
    gesturePct: pctOf(M.gesture),
    speakingPct: pctOf(M.speaking),
    coverage: M.bins.map((b) => Math.round((b / tot) * 100)),
    attentionEnd: regardEnd,
    attention: M.regard.map((r) => Math.round(((r + 1) / 2) * 100)),
    left: 0,
    total: state.stage?.count || 1,
    endedByRoom: false,
    events: M.events,
  };
}

async function finish(blob) {
  state.tracker?.stop();
  state.stream?.getTracks().forEach((tr) => tr.stop());
  state.stage?.dispose();
  const id = Date.now();
  const stored = await saveRecording(blob, id);
  saveSession({
    id,
    origin: config.origin || 'setup',
    situation: config.situation || null,
    goalId: config.goalId || null,
    planned: Boolean(config.planned),
    drill: Boolean(config.drill),
    stage: config.stage || null,
    prompt: current() ? questionText(current(), SPEAK_LANG) : '',
    durationSec: Math.round(liveT),
    hasRecording: Boolean(blob) && stored,
    metrics: summary(),
  });
  state.leaving = true;
  location.href = 'review.html';
}

function handleEnd() {
  if (state.ending) return;
  state.ending = true;
  state.phase = 'ended';
  renderOverlay();
  clearInterval(tickTimer);
  clearInterval(secTimer);
  window.speechSynthesis?.cancel?.();
  const rec = state.recorder;
  const collect = () => (state.chunks.length ? new Blob(state.chunks, { type: rec?.mimeType || 'video/webm' }) : null);
  if (rec && rec.state !== 'inactive') {
    rec.onstop = () => finish(collect());
    try {
      rec.stop();
    } catch {
      finish(collect());
    }
    return;
  }
  finish(collect());
}

/* ---------- the user's own material ---------- */
let renderSlideTimer = null;
async function setupSlides() {
  if (!config.deck) return;
  try {
    const blob = await loadDeck();
    if (!blob) throw new Error('missing');
    const { openPdf } = await import('./deck.js');
    state.deck = await openPdf(blob);
    state.slides = state.deck.numPages;
    $('deck').hidden = false;
    $('slide-total').textContent = String(state.slides);
    await showSlide(1);
    new ResizeObserver(() => {
      clearTimeout(renderSlideTimer);
      renderSlideTimer = setTimeout(() => showSlide(state.slide), 120);
    }).observe($('slide-stage'));
  } catch {
    $('deck').hidden = true;
  }
}

async function showSlide(n) {
  if (!state.deck) return;
  state.slide = Math.min(Math.max(1, n), state.slides);
  $('slide-index').textContent = String(state.slide);
  $('btn-prev-slide').disabled = state.slide === 1;
  $('btn-next-slide').disabled = state.slide === state.slides;
  const stage = $('slide-stage');
  const canvas = $('slide-canvas');
  canvas.setAttribute('aria-label', `${t('room_slide')} ${state.slide} / ${state.slides}`);
  const { renderPage } = await import('./deck.js');
  await renderPage(state.deck, state.slide, canvas, stage.clientWidth - 4, stage.clientHeight - 4);
}

function toggleDeck(show) {
  $('deck-body').hidden = !show;
  $('btn-deck-show').hidden = show;
  if (show) showSlide(state.slide);
}

/* ---------- leaving ---------- */
const sessionActive = () => state.phase === 'live' && !state.ending;
let resumeOnStay = false;
function leaveRoom() {
  state.leaving = true;
  clearInterval(tickTimer);
  clearInterval(secTimer);
  window.speechSynthesis?.cancel?.();
  try {
    if (state.recorder && state.recorder.state !== 'inactive') state.recorder.stop();
  } catch {
    /* ignore */
  }
  state.tracker?.stop();
  state.stream?.getTracks().forEach((tr) => tr.stop());
  if (config.origin === 'onboarding') location.href = 'onboarding.html#ready';
  else if (config.origin === 'plan') location.href = 'plan.html';
  else location.href = 'practice.html';
}
function askToLeave() {
  if (!sessionActive()) return leaveRoom();
  resumeOnStay = !state.paused;
  if (resumeOnStay) handlePause(true);
  $('leave-paused').classList.toggle('hidden', !resumeOnStay);
  $('leave-dialog').showModal();
}
function stayInRoom() {
  if ($('leave-dialog').open) $('leave-dialog').close();
  if (resumeOnStay && state.paused) handlePause(false);
  resumeOnStay = false;
  $('btn-leave').focus();
}

/* ---------- wiring ---------- */
$('btn-leave').addEventListener('click', askToLeave);
$('btn-leave-stay').addEventListener('click', stayInRoom);
$('btn-leave-go').addEventListener('click', () => {
  $('leave-dialog').close();
  leaveRoom();
});
$('leave-dialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  stayInRoom();
});
$('btn-voice').addEventListener('click', () => {
  state.voice = !state.voice;
  try {
    localStorage.setItem('prep:voice', state.voice ? 'on' : 'off');
  } catch {
    /* session only */
  }
  if (!state.voice) window.speechSynthesis?.cancel?.();
  renderVoice();
});
$('btn-answer').addEventListener('click', () => {
  if (state.step === 'waiting') startAnswer();
  else if (state.step === 'answering') endAnswer('tap');
});
$('overlay').addEventListener('click', (e) => {
  if (e.target.closest('#btn-enable-cam')) enableCamera();
  if (e.target.closest('#btn-no-cam')) startTracking();
  if (e.target.closest('#btn-calibrate')) runCalibration();
  if (e.target.closest('#btn-calib-skip')) {
    state.phase = 'ready';
    state.calibWarn = false;
    renderOverlay();
  }
  if (e.target.closest('#btn-start')) begin();
});
$('btn-prev-slide').addEventListener('click', () => showSlide(state.slide - 1));
$('btn-next-slide').addEventListener('click', () => showSlide(state.slide + 1));
$('btn-deck-hide').addEventListener('click', () => toggleDeck(false));
$('btn-deck-show').addEventListener('click', () => toggleDeck(true));
document.addEventListener('keydown', (e) => {
  if ($('leave-dialog').open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  // Space answers / finishes, like the mouth button.
  if (e.key === ' ' && state.phase === 'live' && !e.target.closest?.('button')) {
    e.preventDefault();
    $('btn-answer').click();
    return;
  }
  if (!state.deck) return;
  if (['ArrowRight', 'PageDown'].includes(e.key)) {
    e.preventDefault();
    showSlide(state.slide + 1);
  } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
    e.preventDefault();
    showSlide(state.slide - 1);
  }
});
window.addEventListener('beforeunload', (e) => {
  if (sessionActive() && !state.leaving && !window.__prepResetting) {
    e.preventDefault();
    e.returnValue = '';
  }
});
window.addEventListener('pagehide', () => {
  window.speechSynthesis?.cancel?.();
  state.tracker?.stop();
  state.stream?.getTracks().forEach((tr) => tr.stop());
});

bootPage(() => {
  renderHud();
  renderOverlay();
});
buildStage();
setupSlides();
const planReady = loadPlan().then(() => state.phase === 'ready' && renderOverlay());

/* Onboarding tour: the room as it looks mid-interview, one part at a time, then the permission card. */
async function tour() {
  await planReady;
  state.touring = true;
  state.qi = 0;
  state.step = 'waiting';
  renderOverlay();
  renderHud();
  await new Promise((resolve) => {
    runTour(
      [
        { target: null, title: t('rt_welcomeTitle'), body: t('rt_welcomeBody') },
        { target: '#q-card', title: t('rt_qTitle'), body: t('rt_qBody') },
        { target: '#btn-answer', title: t('rt_answerTitle'), body: t('rt_answerBody') },
        { target: '#time-box', title: t('rt_timeTitle'), body: t('rt_timeBody') },
        { target: '#eye-pill', title: t('rt_signalsTitle'), body: t('rt_signalsBody') },
        { target: '#btn-leave', title: t('rt_leaveTitle'), body: t('rt_leaveBody') },
      ],
      { onDone: resolve, doneLabel: t('rt_done') },
    );
  });
  state.touring = false;
  state.qi = -1;
  state.step = 'intro';
  saveConfig({ ...getConfig(), tourDone: true });
  renderOverlay();
  renderHud();
}

// Permission already granted (e.g. during onboarding): turn the camera on right away.
(async () => {
  if (TOUR) await tour();
  if (config.noCamera) return startTracking();
  try {
    const [cam, mic] = await Promise.all(['camera', 'microphone'].map((name) => navigator.permissions?.query({ name })));
    if (cam?.state === 'granted' && mic?.state === 'granted') await enableCamera();
  } catch {
    /* keep the explicit button */
  }
})();
