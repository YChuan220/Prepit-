// Practice room: a 3D room seen from where you stand, an audience that reacts to how you present,
// and on-device tracking of where you look, how you move and when you speak.
import { t, getLang } from './i18n.js';
import { getConfig, saveSession, saveRecording, loadDeck, setReturnStep } from './store.js';
import { roomTitle, audienceLabel, audienceCount, languageLabel, goalLabel } from './labels.js';
import { venueFor } from './venues.js';
import { bootPage, esc, icon, fmtTime, refreshIcons } from './ui.js';

const config = getConfig();
const $ = (id) => document.getElementById(id);
const L = (pair) => (getLang() === 'en' ? pair.en : pair.zh);
const timeLimit = Number(config.timeLimit) || 180;
const venue = venueFor(config, audienceCount(config));
const DEBUG = /debug/.test(location.search + location.hash);

/** How many people sit in each room. */
function seatsFor(v) {
  const n = audienceCount(config);
  return { office: n <= 1 ? 1 : 2, meeting: Math.min(7, Math.max(3, n)), classroom: 30, lecture: 96, conference: 240 }[v.id];
}

const state = {
  phase: 'camera', // camera | loading | calibrate | ready | live | ended
  stream: null,
  tracker: null,
  stage: null,
  audience: null,
  recorder: null,
  chunks: [],
  paused: false,
  ending: false,
  leaving: false,
  elapsed: 0,
  micOn: true,
  calibStep: 0, // 0 idle, 1 room, 2 notes, 3 done
  log: [],
  cue: null,
  say: null,
  question: null,
  asked: false,
  room: { avg: 0.65, present: 0, total: 0, left: 0 },
  deck: null,
  slide: 1,
  slides: 0,
};

/* Metrics for the review, accumulated every tick while live. */
const M = {
  time: 0,
  face: 0,
  eyeOn: 0,
  down: 0,
  gesture: 0,
  speaking: 0,
  bins: [0, 0, 0],
  readStreak: 0,
  silenceStreak: 0,
  eyeStreak: 0,
  events: [],
  attention: [],
};
const addEvent = (e) => {
  M.events.push({ ...e, t: Math.max(0, Math.round(e.t ?? state.elapsed)) });
};

/* ---------- 3D stage ---------- */
async function buildStage() {
  try {
    const { createStage } = await import('./scene3d.js');
    const { createAudience } = await import('./audience.js');
    state.stage = createStage($('stage3d'), { venue: venue.id, count: seatsFor(venue), seed: 7 });
    state.audience = createAudience({ stage: state.stage, small: venue.small, onEvent: onRoomEvent });
    state.room = state.audience.stats();
    $('stage3d').setAttribute('aria-label', `${L(venue.label)} · ${state.room.total}`);
  } catch (err) {
    console.error(err);
    $('stage-wrap').insertAdjacentHTML(
      'beforeend',
      `<p class="absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-corner border-detail border-outline bg-amber p-4 text-center font-semibold">${esc(t('room_no3d'))}</p>`,
    );
  }
  renderStatus();
}

/* ---------- camera + tracking ---------- */
async function enableCamera() {
  try {
    state.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 }, audio: true });
    const v = $('self-video');
    v.srcObject = state.stream;
    v.classList.remove('hidden');
    $('cam-off').classList.add('hidden');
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
  window.__prep = { tracker: state.tracker, state, metrics: M };
  state.tracker.onUpdate(onSignals);
  await state.tracker.ready;
  state.phase = state.tracker.status === 'ready' && !state.tracker.calibrated ? 'calibrate' : 'ready';
  renderOverlay();
  renderSignals();
}

let lastHead = 0;
function onSignals(s) {
  const now = performance.now();
  if (state.stage && now - lastHead > 30) {
    lastHead = now;
    state.stage.setHead(s.headX, s.headY);
  }
}

// Four targets: the middle of the room, its left and right edges, then the notes below.
const CALIB_STEPS = ['center', 'left', 'right', 'notes'];
async function runCalibration() {
  const tr = state.tracker;
  tr.resetCalibration();
  for (let i = 0; i < CALIB_STEPS.length; i++) {
    state.calibStep = i + 1;
    renderOverlay();
    await new Promise((r) => setTimeout(r, 700)); // time to move the eyes
    await tr.calibrate(CALIB_STEPS[i]);
  }
  state.calibStep = 0;
  state.calibWarn = !tr.horizontalOk;
  state.phase = state.calibWarn ? 'calibrate' : 'ready';
  renderOverlay();
  renderSignals();
}

/* ---------- live loop ---------- */
let tickTimer = null;
let secTimer = null;
const TICK = 0.25;

function tick() {
  if (state.paused || state.phase !== 'live') return;
  const s = state.tracker?.signals;
  if (!s) return;
  const sig = state.micOn ? s : { ...s, speaking: false };
  state.room = state.audience ? state.audience.tick(TICK, sig) : state.room;

  // Metrics.
  M.time += TICK;
  if (sig.face) M.face += TICK;
  if (sig.eyeOn) {
    M.eyeOn += TICK;
    M.bins[sig.gazeX < -0.33 ? 0 : sig.gazeX > 0.33 ? 2 : 1] += TICK;
  }
  if (sig.down) M.down += TICK;
  if (sig.gesture > 0.1 && sig.gesture < 0.75) M.gesture += TICK;
  if (sig.speaking) M.speaking += TICK;

  // Streaks become moments on the timeline.
  M.readStreak = sig.down ? M.readStreak + TICK : 0;
  if (Math.abs(M.readStreak - 6) < TICK / 2) {
    addEvent({ type: 'reading', t: state.elapsed - 6 });
    cue('reading');
  }
  M.silenceStreak = sig.speaking ? 0 : M.silenceStreak + TICK;
  if (Math.abs(M.silenceStreak - 7) < TICK / 2) {
    addEvent({ type: 'silence', t: state.elapsed - 7 });
    cue('silence');
  }
  M.eyeStreak = sig.eyeOn ? M.eyeStreak + TICK : 0;
  if (Math.abs(M.eyeStreak - 12) < TICK / 2) addEvent({ type: 'eye_good', t: state.elapsed - 12 });

  // Coverage nudge once the room is big enough for it to matter.
  if (!venue.small && Math.abs(M.time - 25) < TICK / 2) {
    const tot = M.bins.reduce((a, b) => a + b, 0) || 1;
    const weakest = M.bins.indexOf(Math.min(...M.bins));
    if (M.bins[weakest] / tot < 0.12) cue(weakest === 0 ? 'coverLeft' : weakest === 2 ? 'coverRight' : 'coverCenter');
  }
  renderSignals();
  renderStatus();
}

function second() {
  if (state.paused || state.phase !== 'live') return;
  state.elapsed += 1;
  M.attention.push(Math.round(state.room.avg * 100));
  renderTime();
  // One question from the room in longer presentations.
  if (!state.asked && config.scenario !== 'interview' && timeLimit >= 90 && state.elapsed >= Math.round(timeLimit * 0.45)) {
    state.asked = true;
    state.audience?.raiseHand();
    state.question = QUESTIONS[config.scenario] || QUESTIONS.default;
    addEvent({ type: 'question' });
    renderQuestion();
  }
  if (state.elapsed >= timeLimit) handleEnd();
}

const QUESTIONS = {
  pitch: { en: 'How is this different from what already exists?', zh: '這跟現有的做法有什麼不同？' },
  meeting: { en: 'What do you need from us to make this happen?', zh: '要做到這件事，你需要我們提供什麼？' },
  thesis: { en: 'What is the main limitation of your method?', zh: '你的方法最大的限制是什麼？' },
  default: { en: 'Could you give a concrete example?', zh: '可以舉一個具體的例子嗎？' },
};

/* ---------- room events -> cues, log, ending ---------- */
const CUES = {
  reading: { tone: 'amber', icon: 'eye-off', en: "You've been reading for a while. Look up and pick one person.", zh: '你看稿一陣子了。抬頭，挑一個人看著他說。' },
  silence: { tone: 'amber', icon: 'pause', en: 'A long pause. Take a breath, then keep going.', zh: '停頓有點久。吸口氣，接著說下去。' },
  coverLeft: { tone: 'mint', icon: 'arrow-left', en: 'Include the left side of the room too.', zh: '也看看左邊的觀眾。' },
  coverRight: { tone: 'mint', icon: 'arrow-right', en: 'Include the right side of the room too.', zh: '也看看右邊的觀眾。' },
  coverCenter: { tone: 'mint', icon: 'move-horizontal', en: 'Come back to the middle of the room.', zh: '視線回到中間的觀眾。' },
  warning: { tone: 'pink', icon: 'triangle-alert', en: "They're losing patience. Get to your point.", zh: '對方開始不耐煩了，直接講重點。' },
  left: { tone: 'pink', icon: 'door-open', en: 'Someone just left. Win the rest of the room back.', zh: '有人離開了。把剩下的人拉回來。' },
  confused: { tone: 'amber', icon: 'circle-help', en: 'Someone looks lost. Say your main point in one sentence.', zh: '有人聽不懂了。用一句話講出重點。' },
};
let cueTimer = null;
let lastCueAt = -99;
function cue(kind) {
  if (state.elapsed - lastCueAt < 6 && kind !== 'warning') return;
  lastCueAt = state.elapsed;
  state.cue = CUES[kind];
  renderCue();
  clearTimeout(cueTimer);
  cueTimer = setTimeout(() => {
    state.cue = null;
    renderCue();
  }, 4500);
}

const LOG_TEXT = {
  left: { en: 'Someone stood up and left', zh: '有人起身離開' },
  phone: { en: 'Someone started checking their phone', zh: '有人開始滑手機' },
  confused: { en: 'Someone looked confused', zh: '有人一臉困惑' },
  warning: { en: 'They are losing patience', zh: '對方開始不耐煩' },
  ended: { en: 'They ended the conversation', zh: '對方結束了對話' },
  reading: { en: 'You read your notes for 6+ seconds', zh: '你看稿超過 6 秒' },
  silence: { en: 'Long silence', zh: '沉默太久' },
  eye_good: { en: 'Held the room for 12 seconds', zh: '連續 12 秒看著觀眾' },
  question: { en: 'A hand went up with a question', zh: '有人舉手提問' },
};
let phoneLogged = 0;
function onRoomEvent(e) {
  if (e.type === 'phone' && phoneLogged++ > 2) return;
  addEvent(e);
  addLog(e.type);
  if (CUES[e.type]) cue(e.type);
  if (e.type === 'ended') endedByRoom();
}

function addLog(type) {
  state.log = [{ time: state.elapsed, type }, ...state.log].slice(0, 6);
  renderLog();
}

function endedByRoom() {
  state.say = venue.id === 'office'
    ? { en: "I think we'll stop here. Thanks for coming in.", zh: '我想今天就先到這裡吧，謝謝你。' }
    : { en: "Let's wrap up here — we'll follow up later.", zh: '我們先到這裡，之後再說吧。' };
  renderSay();
  clearInterval(tickTimer);
  clearInterval(secTimer);
  setTimeout(() => {
    state.phase = 'ended';
    renderOverlay();
  }, 1600);
}

/* ---------- rendering ---------- */
function renderChips() {
  const lang = getLang();
  $('back-label').textContent = t(config.origin === 'today' ? 'room_backToday' : config.origin === 'hub' ? 'room_backHub' : config.origin === 'onboarding' ? 'room_backOnboarding' : 'room_backSetup');
  const chips = [
    ['users', audienceLabel(config, lang) || '—'],
    ['globe', languageLabel(config)],
    ['target', goalLabel(config, lang)],
  ];
  $('info-chips').innerHTML = chips.map(([ic, v]) => `<li class="chip">${icon(ic, 'h-3.5 w-3.5 text-accent')}${esc(v)}</li>`).join('');
  $('room-title').textContent = roomTitle(config, lang);
  const message = config.keyMessages?.split('\n').find((l) => l.trim());
  $('screen-message').textContent = message || t('room_keyMessagePh');
  $('time-limit').textContent = fmtTime(timeLimit);
}

function renderStatus() {
  $('venue-chip').innerHTML = `${icon(venue.icon, 'h-3.5 w-3.5 text-accent')}${esc(L(venue.label))}`;
  const r = state.room;
  $('present-chip').innerHTML = `${icon('user-round', 'h-3 w-3')}${r.present}/${r.total}`;
  const pct = Math.round(r.avg * 100);
  const bar = $('attention-bar');
  bar.style.width = `${pct}%`;
  bar.className = `transition-[width] duration-500 ${pct > 60 ? 'bg-mint' : pct > 38 ? 'bg-amber' : 'bg-pink'}`;
  refreshIcons();
}

function gazeState(s) {
  if (!s || !state.tracker) return null;
  if (!s.face) return ['bg-pink', 'scan-face', t('room_gazeNoFace')];
  if (s.down) return ['bg-amber', 'eye-off', t('room_gazeNotes')];
  if (s.eyeOn) return ['bg-mint', 'eye', t('room_gazeRoom')];
  return ['bg-amber', 'move-horizontal', t('room_gazeAway')];
}

const pctOf = (x) => (M.time ? Math.round((x / M.time) * 100) : 0);
function renderSignals() {
  const s = state.tracker?.signals;
  const tr = state.tracker;
  const g = gazeState(s);
  const dot = s?.face && !s.down ? Math.round(50 + Math.max(-1, Math.min(1, s.gazeX)) * 45) : null;
  $('gaze-chip').innerHTML = g
    ? `<span class="h-2.5 w-2.5 shrink-0 rounded-full border border-outline ${g[0]}"></span><span class="min-w-0 flex-1 truncate">${esc(g[2])}</span>
       <span class="relative h-2 w-10 shrink-0 rounded-full border border-outline bg-selection" title="${esc(t('room_gazeWhere'))}">${dot == null ? '' : `<span class="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-outline bg-accent" style="left:${dot}%"></span>`}</span>`
    : `<span class="truncate">${esc(t('room_selfView'))}</span>`;

  $('tracking-note').textContent = !tr
    ? t('room_trackOff')
    : tr.status === 'ready'
      ? tr.hasPose()
        ? t('room_trackOn')
        : t('room_trackEyesOnly')
      : tr.status === 'loading'
        ? t('room_trackLoading')
        : tr.reason === 'no-camera'
          ? t('room_trackNoCam')
          : t('room_trackSim');

  if (tr?.status === 'ready') {
    const dbg = DEBUG && s?.raw ? ` [gx ${s.raw.gx} · dn ${s.raw.dn} / ${s.raw.thr} · x ${s.gazeX.toFixed(2)}]` : '';
    $('tracking-note').innerHTML = `${esc($('tracking-note').textContent + dbg)} ${state.phase === 'live' ? '' : `<button type="button" id="btn-recal" class="ml-1 font-bold text-accent underline">${esc(t('room_recalibrate'))}</button>`}`;
  }
  const live = (on) => `<span class="ml-auto inline-flex h-2.5 w-2.5 rounded-full border border-outline ${on ? 'bg-mint' : 'bg-rule'}"></span>`;
  const row = (ic, label, value, extra = '') => `
    <li class="rounded-corner border-detail border-outline bg-panel p-3">
      <p class="flex items-center gap-2 text-meta font-bold">${icon(ic, 'h-4 w-4 text-accent')}<span>${esc(label)}</span>${extra}</p>
      ${value}
    </li>`;
  const meter = (pct, fill) => `<div class="meter mt-2"><span class="${fill}" style="width:${pct}%"></span></div>`;
  const tot = M.bins.reduce((a, b) => a + b, 0) || 1;
  const cover = `<div class="mt-2 grid grid-cols-3 gap-1.5">${M.bins
    .map((b, i) => {
      const share = b / tot;
      return `<span class="flex h-7 items-center justify-center rounded-[8px] border-detail border-outline text-[11px] font-bold ${share > 0.2 ? 'bg-mint' : share > 0.08 ? 'bg-amber' : 'bg-panel'}">${esc(t(['room_left', 'room_center', 'room_right'][i]))}</span>`;
    })
    .join('')}</div>`;
  $('signal-list').innerHTML = [
    row('eye', t('room_sigEye'), meter(pctOf(M.eyeOn), 'bg-mint'), `<span class="ml-auto tabular-nums">${pctOf(M.eyeOn)}%</span>`),
    row('notebook-text', t('room_sigNotes'), meter(pctOf(M.down), 'bg-amber'), `<span class="ml-auto tabular-nums">${pctOf(M.down)}%</span>`),
    row('hand', t('room_sigGesture'), meter(Math.round((s?.gesture || 0) * 100), 'bg-accent'), tr?.hasPose?.() || tr?.status === 'simulated' ? '' : `<span class="ml-auto text-[11px] text-ink/60">${esc(t('room_sigNA'))}</span>`),
    row('audio-lines', t('room_sigVoice'), meter(Math.round((s?.level || 0) * 100), 'bg-pink'), live(s?.speaking && state.micOn)),
    venue.id === 'office' ? '' : row('move-horizontal', t('room_sigCover'), cover),
  ].join('');
  refreshIcons();
}

function renderLog() {
  const el = $('reaction-log');
  if (!state.log.length) {
    el.innerHTML = `<li class="rounded-corner border-detail border-dashed border-rule p-4 text-center text-meta text-ink/70">${esc(state.phase === 'live' ? t('room_listening') : t('room_beforeStart'))}</li>`;
    return;
  }
  el.innerHTML = state.log
    .map(
      (e) => `
      <li class="flex items-start gap-2.5 rounded-corner border-detail border-outline bg-panel p-3 text-meta">
        <span class="font-display font-extrabold tabular-nums text-accent">${fmtTime(e.time)}</span>
        <span class="font-medium">${esc(L(LOG_TEXT[e.type] || { en: e.type, zh: e.type }))}</span>
      </li>`,
    )
    .join('');
}

function renderCue() {
  const c = state.cue;
  $('live-cue').innerHTML = c
    ? `<div class="flex items-start gap-2.5 rounded-corner border-detail border-outline bg-panel p-3 shadow-hard-sm pop-in">
        <span class="tile-icon h-8 w-8 shrink-0 bg-${c.tone}">${icon(c.icon, 'h-4 w-4')}</span>
        <p class="text-label font-semibold leading-snug">${esc(L(c))}</p>
      </div>`
    : '';
  refreshIcons();
}

function renderSay() {
  $('room-say').innerHTML = state.say ? `<p class="speech pop-in max-w-md !bg-panel text-center font-display text-lg font-bold">“${esc(L(state.say))}”</p>` : '';
}

function renderQuestion() {
  const el = $('question');
  if (!state.question) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = `
    <div class="mx-auto flex max-w-xl items-start gap-4">
      <span class="tile-icon mt-1 h-11 w-11 bg-amber">${icon('hand', 'h-5 w-5')}</span>
      <div class="speech flex-1 !bg-selection !px-5 !py-4">
        <p class="text-label font-bold">${esc(t('room_question'))}</p>
        <p class="mt-1 font-display text-lg font-bold">“${esc(L(state.question))}”</p>
        <div class="mt-4 flex flex-wrap gap-3">
          <button type="button" id="btn-take" class="btn btn-primary btn-sm">${esc(t('room_takeQuestion'))}</button>
          <button type="button" id="btn-later" class="btn btn-secondary btn-sm">${esc(t('room_later'))}</button>
        </div>
      </div>
    </div>`;
  refreshIcons();
}

function renderOverlay() {
  const el = $('overlay');
  const card = (inner) => `<div class="w-full max-w-md rounded-[22px] border-line border-outline bg-panel p-5 text-center shadow-hard md:p-6">${inner}</div>`;
  el.hidden = state.phase === 'live';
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
      el.innerHTML = `<div class="absolute inset-x-0 bottom-4 flex flex-col items-center gap-2 text-center">
          <p class="rounded-full border-detail border-outline bg-panel px-4 py-2 text-label font-bold shadow-hard-sm">${esc(t('room_calibNotes'))}</p>
          <span class="tile-icon h-10 w-10 animate-bounce bg-amber">${icon('arrow-down', 'h-5 w-5')}</span>
        </div>`;
    } else if (step) {
      const left = { center: '50%', left: '9%', right: '91%' }[step];
      el.innerHTML = `
        <span class="calib-dot absolute top-[45%] -translate-x-1/2 -translate-y-1/2" style="left:${left}"></span>
        <p class="absolute inset-x-0 bottom-5 mx-auto w-fit rounded-full border-detail border-outline bg-panel px-4 py-2 text-center text-label font-bold shadow-hard-sm">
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
    el.innerHTML = card(`
      <span class="tile-icon mx-auto h-12 w-12 bg-amber">${icon(venue.icon, 'h-6 w-6')}</span>
      <h2 class="subheading mt-3">${esc(L(venue.label))} · ${esc(L(venue.size))}</h2>
      <ul class="mt-3 space-y-1.5 text-left text-meta leading-relaxed text-ink/85">
        <li class="flex gap-2">${icon('eye', 'h-4 w-4 shrink-0 text-accent')}<span>${esc(t('room_tip1'))}</span></li>
        <li class="flex gap-2">${icon('move-horizontal', 'h-4 w-4 shrink-0 text-accent')}<span>${esc(t('room_tip2'))}</span></li>
        <li class="flex gap-2">${icon(venue.small ? 'door-closed' : 'door-open', 'h-4 w-4 shrink-0 text-accent')}<span>${esc(t(venue.small ? 'room_tipSmall' : 'room_tipBig'))}</span></li>
      </ul>
      ${sim ? `<p class="mt-3 rounded-corner border-detail border-outline bg-selection p-2.5 text-meta">${esc(t('room_simNotice'))}</p>` : ''}
      <button type="button" id="btn-start" class="btn btn-primary btn-lg mt-5">${icon('play', 'h-5 w-5')}${esc(t('room_start'))}</button>`);
  } else if (state.phase === 'ended') {
    el.innerHTML = card(`
      <span class="tile-icon mx-auto h-12 w-12 bg-pink">${icon('door-closed', 'h-6 w-6')}</span>
      <h2 class="subheading mt-3">${esc(t('room_endedTitle'))}</h2>
      <p class="mt-1 text-meta leading-relaxed text-ink/80">${esc(t('room_endedBody'))}</p>
      <button type="button" id="btn-see-review" class="btn btn-primary mt-5">${esc(t('room_endedCta'))}${icon('arrow-right', 'h-5 w-5')}</button>`);
  }
  refreshIcons();
  el.querySelector('button')?.focus({ preventScroll: true });
}

function renderControls() {
  $('live-controls').hidden = state.phase !== 'live';
  $('pause-label').textContent = state.paused ? t('room_resume') : t('room_pause');
  $('pause-icon').innerHTML = icon(state.paused ? 'play' : 'pause', 'h-5 w-5');
  $('btn-mic').setAttribute('aria-pressed', String(state.micOn));
  $('btn-mic').classList.toggle('!bg-rule', !state.micOn);
  refreshIcons();
}

function renderTime() {
  $('timer').textContent = fmtTime(state.elapsed);
  $('progress').style.width = `${Math.min((state.elapsed / timeLimit) * 100, 100)}%`;
}

function renderAll() {
  renderChips();
  renderStatus();
  renderSignals();
  renderLog();
  renderCue();
  renderSay();
  renderQuestion();
  renderOverlay();
  renderControls();
  renderTime();
}

/* ---------- session control ---------- */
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

function begin() {
  state.phase = 'live';
  state.elapsed = 0;
  state.paused = false;
  renderOverlay();
  renderControls();
  renderLog();
  tickTimer = setInterval(tick, TICK * 1000);
  secTimer = setInterval(second, 1000);
  startRecording();
  $('btn-pause').focus({ preventScroll: true });
}

function handlePause() {
  state.paused = !state.paused;
  state.stage?.pause(state.paused);
  if (state.recorder) {
    if (state.paused && state.recorder.state === 'recording') state.recorder.pause();
    if (!state.paused && state.recorder.state === 'paused') state.recorder.resume();
  }
  renderControls();
}

function summary() {
  const tot = M.bins.reduce((a, b) => a + b, 0) || 1;
  const r = state.room;
  return {
    venue: venue.id,
    simulated: state.tracker?.status !== 'ready',
    hasPose: Boolean(state.tracker?.hasPose?.()),
    seconds: Math.round(M.time),
    eyePct: pctOf(M.eyeOn),
    notesPct: pctOf(M.down),
    facePct: pctOf(M.face),
    gesturePct: pctOf(M.gesture),
    speakingPct: pctOf(M.speaking),
    coverage: M.bins.map((b) => Math.round((b / tot) * 100)),
    attentionEnd: Math.round(r.avg * 100),
    attention: M.attention,
    left: r.left,
    total: r.total,
    endedByRoom: r.ended,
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
    prompt: config.keyMessages || '',
    durationSec: state.elapsed,
    hasRecording: Boolean(blob) && stored,
    metrics: summary(),
  });
  state.leaving = true;
  location.href = 'review.html';
}

function handleEnd() {
  if (state.ending) return;
  state.ending = true;
  clearInterval(tickTimer);
  clearInterval(secTimer);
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

function toggleMic() {
  const track = state.stream?.getAudioTracks()[0];
  state.micOn = !state.micOn;
  if (track) track.enabled = state.micOn;
  renderControls();
}

/* ---------- slides ---------- */
let renderSlideTimer = null;
async function setupSlides() {
  if (!config.deck) return;
  try {
    const blob = await loadDeck();
    if (!blob) throw new Error('missing');
    const { openPdf } = await import('./deck.js');
    state.deck = await openPdf(blob);
    state.slides = state.deck.numPages;
    $('screen-placeholder').classList.add('hidden');
    $('slide-viewer').classList.remove('hidden');
    $('slide-total').textContent = String(state.slides);
    await showSlide(1);
    new ResizeObserver(() => {
      clearTimeout(renderSlideTimer);
      renderSlideTimer = setTimeout(() => showSlide(state.slide), 120);
    }).observe($('slide-stage'));
  } catch {
    $('deck-error').classList.remove('hidden');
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
  await renderPage(state.deck, state.slide, canvas, stage.clientWidth - 6, stage.clientHeight - 6);
}

/* ---------- leaving ---------- */
const sessionActive = () => state.phase === 'live' && !state.ending;
let resumeOnStay = false;
function leaveToSetup() {
  state.leaving = true;
  clearInterval(tickTimer);
  clearInterval(secTimer);
  try {
    if (state.recorder && state.recorder.state !== 'inactive') state.recorder.stop();
  } catch {
    /* ignore */
  }
  state.tracker?.stop();
  state.stream?.getTracks().forEach((tr) => tr.stop());
  if (config.origin === 'today') location.href = 'today.html';
  else if (config.origin === 'hub') location.href = 'practice.html';
  else if (config.origin === 'onboarding') location.href = 'onboarding.html';
  else {
    setReturnStep(3);
    location.href = 'setup.html';
  }
}
function askToLeave() {
  if (!sessionActive()) return leaveToSetup();
  resumeOnStay = !state.paused;
  if (resumeOnStay) handlePause();
  $('leave-paused').classList.toggle('hidden', !resumeOnStay);
  $('leave-dialog').showModal();
}
function stayInRoom() {
  if ($('leave-dialog').open) $('leave-dialog').close();
  if (resumeOnStay && state.paused) handlePause();
  resumeOnStay = false;
  $('btn-back-setup').focus();
}

/* ---------- wiring ---------- */
$('btn-back-setup').addEventListener('click', askToLeave);
$('btn-leave-stay').addEventListener('click', stayInRoom);
$('btn-leave-go').addEventListener('click', () => {
  $('leave-dialog').close();
  leaveToSetup();
});
$('leave-dialog').addEventListener('cancel', (e) => {
  e.preventDefault();
  stayInRoom();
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
  if (e.target.closest('#btn-see-review')) handleEnd();
});
$('tracking-note').addEventListener('click', (e) => {
  if (!e.target.closest('#btn-recal') || state.phase === 'live') return;
  state.phase = 'calibrate';
  state.calibStep = 0;
  state.calibWarn = false;
  renderOverlay();
});
$('btn-pause').addEventListener('click', handlePause);
$('btn-mic').addEventListener('click', toggleMic);
$('btn-end').addEventListener('click', handleEnd);
$('btn-prev-slide').addEventListener('click', () => showSlide(state.slide - 1));
$('btn-next-slide').addEventListener('click', () => showSlide(state.slide + 1));
$('question').addEventListener('click', (e) => {
  if (e.target.closest('#btn-take') || e.target.closest('#btn-later')) {
    addLog('question');
    state.question = null;
    renderQuestion();
  }
});
document.addEventListener('keydown', (e) => {
  if (!state.deck || $('leave-dialog').open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return;
  if (['ArrowRight', 'PageDown'].includes(e.key)) {
    e.preventDefault();
    showSlide(state.slide + 1);
  } else if (['ArrowLeft', 'PageUp'].includes(e.key)) {
    e.preventDefault();
    showSlide(state.slide - 1);
  }
});
window.addEventListener('beforeunload', (e) => {
  if (sessionActive() && !state.leaving) {
    e.preventDefault();
    e.returnValue = '';
  }
});
window.addEventListener('pagehide', () => {
  state.tracker?.stop();
  state.stream?.getTracks().forEach((tr) => tr.stop());
});

bootPage(renderAll);
buildStage();
setupSlides();

// Permission already granted (e.g. during onboarding): turn the camera on right away.
// Chose "no camera" during onboarding: do not ask again.
(async () => {
  if (config.noCamera) return startTracking();
  try {
    const [cam, mic] = await Promise.all(['camera', 'microphone'].map((name) => navigator.permissions?.query({ name })));
    if (cam?.state === 'granted' && mic?.state === 'granted') await enableCamera();
  } catch {
    /* keep the explicit button */
  }
})();
