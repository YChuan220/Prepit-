// Onboarding: practice first, plan after (scripted, no LLM yet).
// Part 1 (one question per screen): the moment, the round or room, the language, and a guess at
// where you will slip. Then a camera check and a 60-second warm-up in the room. The review shows
// the one thing to fix first next to your guess. Part 2 (#plan): the date and reps per week,
// then a plan built from what was measured, a press-and-hold commitment, and Today.
import { t, getLang } from './i18n.js';
import { CUSTOM } from './data.js';
import {
  getConfig, saveConfig, getProfile, saveProfile, markOnboarded, isOnboarded,
  getHistory, updateHistory, upsertGoal, setPrimaryGoalId,
} from './store.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';
import { avatarSVG } from './avatar.js';
import { venueById } from './venues.js';
import { SITUATIONS, situationById, configForSituation } from './presets.js';
import { makeGoal, suggestedWeekly, daysUntil, comparePrediction } from './goals.js';
import { log } from './study.js';

const $ = (id) => document.getElementById(id);
const L = (pair) => (pair ? (getLang() === 'en' ? pair.en : pair.zh) : '');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ADVANCE_MS = reduceMotion ? 0 : 220; // long enough to see your pick before the next screen

const COACH = 'Rae';

/* ---------- script ---------- */
const INTRO = {
  en: `Hi, I'm ${COACH}, your rehearsal coach. Four quick questions, then a one-minute rep.`,
  zh: `嗨，我是 ${COACH}，你的排練教練。四個簡單的問題，接著練一分鐘。`,
};
const PROMISE = {
  en: 'After every rep you get the one thing to fix first, and the exact moment it happened.',
  zh: '每練完一次，你都會知道最該先改的一件事，還有它發生的那一刻。',
};

// Short acknowledgements, picked once per answer and stored so re-renders stay stable.
const ACKS = [
  { en: 'Got it.', zh: '了解。' },
  { en: 'Okay.', zh: '好。' },
  { en: 'Makes sense.', zh: '懂了。' },
  { en: 'Noted.', zh: '記下來了。' },
];

const PREDICTIONS = {
  notes: { icon: 'eye-off', label: { en: 'Looking at my notes, not at people', zh: '一直看稿，沒看對方' } },
  ramble: { icon: 'route', label: { en: 'Rambling before I get to the point', zh: '講太多，重點太晚出現' } },
  blank: { icon: 'cloud-off', label: { en: 'Going blank, long pauses', zh: '腦袋空白、停頓太久' } },
  nervous: { icon: 'activity', label: { en: 'Sounding nervous', zh: '聽起來很緊張' } },
  unsure: { icon: 'circle-help', label: { en: "Honestly, I'm not sure", zh: '老實說，我不知道' } },
};

const STEPS = [
  /* ----- part 1: before the warm-up ----- */
  {
    id: 'moment',
    part: 1,
    q: () => ({ en: "What's coming up that you want to nail?", zh: '接下來有什麼重要時刻，是你想好好準備的？' }),
    options: () => [
      { id: 'interview', icon: 'user-check', label: { en: 'A job interview', zh: '求職面試' } },
      { id: 'presentation', icon: 'presentation', label: { en: 'A presentation', zh: '上台簡報' } },
      { id: CUSTOM, icon: 'pencil', label: { en: 'Something else', zh: '其他場合' }, text: { en: 'e.g. scholarship interview, thesis defense', zh: '例如：獎學金面試、論文口試' } },
    ],
    react: (a) =>
      a.value === 'interview'
        ? { en: 'Interviews are where nerves show the most, and where practice pays off fastest.', zh: '面試最容易緊張，但也是練習最快看到效果的場合。' }
        : a.value === 'presentation'
          ? { en: 'Good. Presentations are rehearsable; most people just never rehearse out loud.', zh: '很好。簡報是可以排練的，只是大多數人從來沒有真的開口練過。' }
          : null,
  },
  {
    id: 'room',
    part: 1,
    q: (ans) =>
      ans.moment?.value === 'interview'
        ? { en: 'Which round are you preparing for?', zh: '你在準備哪一關？' }
        : { en: 'Picture the room. How big is it?', zh: '想像一下那個場地，有多大？' },
    options: (ans) =>
      SITUATIONS.filter((x) => x.kind === (ans.moment?.value === 'interview' ? 'interview' : 'presentation')).map((x) => ({ id: x.id, icon: x.icon, label: x.label })),
  },
  {
    id: 'language',
    part: 1,
    q: () => ({ en: 'What language will you speak in?', zh: '你會用什麼語言？' }),
    options: () => [
      { id: 'en', label: { en: 'English', zh: 'English' } },
      { id: 'zh', label: { en: '中文', zh: '中文' } },
      { id: CUSTOM, icon: 'pencil', label: { en: 'Another language', zh: '其他語言' }, text: { en: 'e.g. Japanese', zh: '例如：日文' } },
    ],
  },
  {
    id: 'predict',
    part: 1,
    q: () => ({ en: 'Before your first rep: where do you think you will slip?', zh: '練之前先猜猜看：你覺得自己最可能在哪裡出狀況？' }),
    options: () => Object.entries(PREDICTIONS).map(([id, p]) => ({ id, ...p })),
    react: (a) =>
      a.value === 'unsure'
        ? { en: "That's the most common answer. Not knowing is what makes it stressful, so let's find out.", zh: '這是最常見的答案。讓人焦慮的往往是「不知道」本身，我們來找出來。' }
        : { en: "Good guess to have. We'll check it against what actually happens.", zh: '先有個猜測很好，等一下拿實際結果來對照。' },
  },
  /* ----- part 2: after the warm-up ----- */
  {
    id: 'when',
    part: 2,
    type: 'date',
    q: () => ({ en: 'When is it?', zh: '什麼時候？' }),
    options: () => [],
    react: (a) => {
      const d = daysUntil(a.value);
      if (d == null) return { en: "No date yet is fine. We'll keep a steady rhythm.", zh: '還沒確定也沒關係，我們維持穩定的節奏。' };
      if (d <= 7) return { en: "That's soon. Short reps, one fix at a time.", zh: '很快就到了。練短一點，一次只改一件事。' };
      return { en: "Good runway. Enough time to build a habit before the day.", zh: '時間剛好，夠你在上場前養成練習習慣。' };
    },
  },
  {
    id: 'weekly',
    part: 2,
    noKeys: true, // the options are numbers themselves, so number-key hints would mislead
    q: () => ({ en: 'How many reps a week can you do?', zh: '你一週可以練幾次？' }),
    options: (ans) => {
      const best = suggestedWeekly(ans.when?.value || null);
      return [1, 2, 3, 5, 7].map((n) => ({
        id: String(n),
        label: { en: `${n} ${n === 1 ? 'rep' : 'reps'} a week${n === best ? ' · suggested' : ''}`, zh: `每週 ${n} 次${n === best ? '・建議' : ''}` },
      }));
    },
  },
];
const PART1 = STEPS.filter((s) => s.part === 1).length;

/* ---------- answers -> config, goal and plan ---------- */
const optionOf = (stepId, id, ans) => STEPS.find((s) => s.id === stepId).options(ans).find((o) => o.id === id);

function answerLabel(stepId, ans) {
  const a = ans[stepId];
  if (!a) return '';
  if (a.value === CUSTOM) return a.text;
  return L(optionOf(stepId, a.value, ans)?.label);
}

const WARMUPS = {
  interview: { en: 'Tell me about yourself, in under 60 seconds.', zh: '請在 60 秒內介紹你自己。' },
  admissions: { en: 'Why this program, and why now?', zh: '為什麼選這個學程？為什麼是現在？' },
  presentation: { en: 'Give us the first 60 seconds of your talk.', zh: '請講出你簡報的前 60 秒。' },
  other: { en: 'Give us your opening for this moment, in 60 seconds.', zh: '用 60 秒，講出你在這個場合的開場。' },
};

function warmupFor(ans) {
  if (ans.moment?.value === CUSTOM) return WARMUPS.other;
  if (ans.moment?.value === 'interview') return ans.room?.value === 'admissions' ? WARMUPS.admissions : WARMUPS.interview;
  return WARMUPS.presentation;
}

const situationOf = (ans) => (ans.moment?.value === CUSTOM ? situationById('meeting') : situationById(ans.room?.value) || situationById('classroom'));

/** Turn part-1 answers into the practice-room config for the warm-up. */
function configFor(ans) {
  const base = getConfig();
  const lang = ans.language;
  let preset = configForSituation(situationOf(ans), getLang());
  if (ans.moment.value === CUSTOM) preset = { ...preset, scenario: CUSTOM, customScenario: ans.moment.text, goal: 'persuade' };
  const w = warmupFor(ans);
  return {
    ...base,
    ...preset,
    origin: 'onboarding',
    situation: ans.moment.value === CUSTOM ? null : ans.room.value,
    goalId: null,
    practiceLanguage: lang.value,
    customLanguage: lang.value === CUSTOM ? lang.text : '',
    mode: 'skill',
    challengeId: 'warmup',
    timeLimit: 60,
    timeCustom: false,
    deck: null,
    noCamera: state.device.status === 'skipped',
    // The prompt on the room's screen follows the language they will speak in.
    keyMessages: lang.value === 'zh' ? w.zh : lang.value === 'en' ? w.en : L(w),
  };
}

/** The warm-up rep(s) from this onboarding, newest first. */
const warmups = () => getHistory().filter((h) => h.origin === 'onboarding' && !h.goalId);

function goalFromAnswers(ans) {
  return makeGoal({
    situation: ans.moment.value === CUSTOM ? null : ans.room.value,
    customLabel: ans.moment.value === CUSTOM ? ans.moment.text : '',
    language: ans.language.value,
    customLanguage: ans.language.value === CUSTOM ? ans.language.text : '',
    date: ans.when?.value || null,
    weeklyTarget: Number(ans.weekly?.value) || undefined,
  });
}

const goalLabel = (ans) => (ans.moment?.value === CUSTOM ? ans.moment.text : L(situationOf(ans).label));

/* ---------- state ---------- */
const state = {
  answers: {}, // stepId -> { value, text?, ack }
  step: 0, // index into STEPS while phase === 'questions'
  multiDraft: [],
  textFor: null, // option id whose text field is open
  phase: 'questions', // questions | device | building | plan
  buildStep: 0,
  device: { status: 'idle', stream: null }, // idle | asking | ok | denied | skipped
  dir: 1, // 1 forward, -1 back: which way the next screen slides in
  animate: false, // slide the next render in (only when the screen changes)
  locked: false, // true while a single-choice pick is about to move on
};

const isSkipped = (i) => Boolean(state.answers[STEPS[i]?.id]?.skipped);
const partOf = (i) => STEPS[i]?.part;
function nextIndex(i) {
  let j = i + 1;
  while (j < STEPS.length && isSkipped(j)) j += 1;
  return j;
}
function prevIndex(i) {
  let j = i - 1;
  while (j >= 0 && isSkipped(j)) j -= 1;
  return j >= 0 && partOf(j) === partOf(i) ? j : -1; // never go back across the warm-up
}

/** The coach's note on screen i: a reaction to the answer before it, or the opener of each part. */
function coachNoteFor(i) {
  if (i === 0) return INTRO;
  if (STEPS[i]?.id === 'when') return { en: "That was your first rep. Now let's fit practice around your date.", zh: '這是你的第一次練習。接下來，我們依照你的日期排練習。' };
  return reactionAfter(i - 1);
}

/** The coach's reaction to the answer at step p (skipping questions that did not apply). */
function reactionAfter(p) {
  while (p >= 0 && isSkipped(p)) p -= 1;
  const step = STEPS[p];
  const a = step && state.answers[step.id];
  if (!a) return null;
  return step.react?.(a) || ACKS[a.ack];
}

/* ---------- rendering ---------- */
const coachAvatar = () =>
  `<span class="h-11 w-11 shrink-0 overflow-hidden rounded-[14px] border-detail border-outline shadow-hard-sm" aria-hidden="true">${avatarSVG(2, 'smiling')}</span>`;

function coachRow(note) {
  if (!note) return '';
  return `
    <div class="flex items-start gap-3">
      ${coachAvatar()}
      <p class="bubble-coach"><span class="sr-only">${COACH}: </span>${esc(L(note))}</p>
    </div>`;
}

function renderProgress() {
  // Part 1, the device check, part 2, then the plan.
  const total = STEPS.length + 2;
  const pos = {
    questions: state.step < PART1 ? state.step : state.step + 1,
    device: PART1,
    building: STEPS.length + 1,
    plan: STEPS.length + 1,
  }[state.phase];
  const pct = Math.round((pos / total) * 100);
  $('progress-fill').style.width = `${pct}%`;
  $('progress').setAttribute('aria-valuenow', String(pct));
  $('btn-undo').disabled = state.phase === 'building' || (state.phase === 'questions' && prevIndex(state.step) < 0);
  // After the warm-up, skipping would throw away the plan being built.
  $('skip-link').hidden = state.phase === 'building' || state.phase === 'plan' || (state.phase === 'questions' && state.step >= PART1);
}

function optionButton(o, { pressed = false, key = 0 } = {}) {
  return `
    <button type="button" class="option w-full text-left" data-opt="${esc(o.id)}" aria-pressed="${pressed}">
      ${o.icon ? `<span class="tile-icon h-9 w-9 bg-selection">${icon(o.icon, 'h-4 w-4')}</span>` : ''}
      <span class="min-w-0 flex-1">${esc(L(o.label))}</span>
      ${key && key < 10 ? `<kbd class="key-hint" aria-hidden="true">${key}</kbd>` : ''}
    </button>`;
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/* One question per screen: the coach's note, the question, its options. */
function renderQuestion() {
  const step = STEPS[state.step];
  const ans = state.answers;
  const a = ans[step.id];
  const head = `
    ${coachRow(coachNoteFor(state.step))}
    <h2 id="q-title" class="heading mt-7" tabindex="-1">${esc(L(step.q(ans)))}</h2>`;
  if (step.type === 'date') {
    return `${head}
      <form id="date-form" class="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center" novalidate>
        <label for="date-input" class="sr-only">${esc(L(step.q(ans)))}</label>
        <input type="date" id="date-input" class="field sm:max-w-xs" min="${todayISO()}" value="${esc(a?.value || '')}" />
        <button type="submit" class="btn btn-primary">${esc(t('common_next'))}${icon('arrow-right', 'h-5 w-5')}</button>
      </form>
      <button type="button" id="no-date" class="link-back mt-4">${icon('calendar-x', 'h-4 w-4')}${esc(t('goal_noDateYet'))}</button>`;
  }
  const opts = step.options(ans);
  const picked = (id) => a?.value === id || state.textFor === id;
  const textOpt = state.textFor ? opts.find((o) => o.id === state.textFor) : null;
  const grid = opts.length > 3 ? 'sm:grid-cols-2' : '';
  return `${head}
    <div class="mt-7 grid gap-3 ${grid}" role="group" aria-labelledby="q-title">
      ${opts.map((o, n) => optionButton(o, { pressed: picked(o.id), key: step.noKeys ? 0 : n + 1 })).join('')}
    </div>
    ${
      textOpt
        ? `<form id="text-form" class="mt-5 flex flex-col gap-3 sm:flex-row" novalidate>
            <label for="free-text" class="sr-only">${esc(L(textOpt.label))}</label>
            <input id="free-text" class="field flex-1" maxlength="80" autocomplete="off" placeholder="${esc(L(textOpt.text))}"
              value="${esc(a?.value === CUSTOM ? a.text : '')}" />
            <button type="submit" class="btn btn-primary">${esc(t('common_next'))}${icon('arrow-right', 'h-5 w-5')}</button>
          </form>`
        : ''
    }`;
}

function renderDevice() {
  const d = state.device;
  const status = {
    idle: '',
    asking: `<p class="text-label font-semibold">${esc(t('ob_devAsking'))}</p>`,
    ok: `<p class="flex items-center gap-2 text-label font-semibold">${icon('circle-check', 'h-4 w-4 text-accent')}${esc(t('ob_devOk'))}</p>`,
    denied: `<p class="rounded-corner border-detail border-outline bg-amber p-3 text-label font-semibold">${esc(t('ob_devDenied'))}</p>`,
    skipped: `<p class="text-label font-semibold">${esc(t('ob_devSkipped'))}</p>`,
  }[d.status];
  const canStart = ['ok', 'denied', 'skipped'].includes(d.status);
  return `
    <div class="panel p-6 md:p-8">
      <div class="flex items-start gap-4">
        <span class="tile-icon h-12 w-12 bg-pink">${icon('video', 'h-6 w-6')}</span>
        <div class="min-w-0">
          <h2 id="device-title" class="subheading" tabindex="-1">${esc(t('ob_devTitle'))}</h2>
          <p class="mt-1 leading-relaxed text-ink/85">${esc(t('ob_devBody'))}</p>
        </div>
      </div>

      <div class="mt-6 grid gap-5 md:grid-cols-[minmax(0,1fr)_220px] md:items-center">
        <div class="relative aspect-video overflow-hidden rounded-corner border-line border-outline bg-slate">
          <video id="preview" class="h-full w-full -scale-x-100 object-cover ${d.status === 'ok' ? '' : 'hidden'}" muted playsinline autoplay></video>
          ${d.status === 'ok' ? '' : `<div class="absolute inset-0 flex items-center justify-center text-ground/80">${icon('camera-off', 'h-9 w-9')}</div>`}
        </div>
        <div class="space-y-3">
          <p class="text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${esc(t('ob_devMic'))}</p>
          <div class="meter" aria-hidden="true"><span id="mic-level" class="bg-mint" style="width:0%"></span></div>
          ${status}
          ${
            d.status === 'ok'
              ? `<div class="border-t-2 border-dashed border-rule pt-3">
                  <p class="text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${esc(t('ob_devEyes'))}</p>
                  <p id="gaze-pill" class="mt-2 inline-flex items-center gap-2 rounded-full border-detail border-outline bg-panel px-3 py-1 text-label font-bold">${esc(t('ob_devEyesLoading'))}</p>
                  <p id="gaze-help" class="mt-2 text-meta text-ink/75">${esc(t('ob_devEyesHelp'))}</p>
                </div>`
              : ''
          }
        </div>
      </div>

      <div class="mt-7 flex flex-wrap items-center justify-end gap-4">
        ${
          canStart
            ? `<button type="button" id="btn-go" class="btn btn-primary btn-lg">${esc(t('ob_go'))}${icon('arrow-right', 'h-5 w-5')}</button>`
            : `<button type="button" id="btn-noCam" class="link-back">${esc(t('ob_devSkip'))}</button>
               <button type="button" id="btn-allow" class="btn btn-primary" ${d.status === 'asking' ? 'disabled' : ''}>${icon('camera', 'h-5 w-5')}${esc(t('ob_devAllow'))}</button>`
        }
      </div>
    </div>`;
}


/* --- after part 2: building -> plan --- */
function buildItems() {
  return [
    { en: 'Setting your countdown', zh: '設定倒數' },
    { en: 'Picking your first focus from your rep', zh: '從你的練習挑出第一個重點' },
    { en: 'Lining up your next rep', zh: '排好下一次練習' },
  ];
}

function renderBuilding() {
  return `
    ${coachRow(coachNoteFor(STEPS.length))}
    <div class="panel mt-7 p-6 md:p-8">
      <p class="eyebrow">${esc(t('ob_buildingEyebrow'))}</p>
      <h2 class="subheading mt-1">${esc(t('ob_building'))}</h2>
      <ol class="mt-5 space-y-2.5">
        ${buildItems()
          .map((item, i) => {
            const done = i < state.buildStep;
            return `
            <li class="flex items-center gap-3 rounded-corner border-detail border-outline ${done ? 'bg-field' : 'bg-panel'} px-4 py-2.5">
              <span class="tile-icon h-8 w-8 ${done ? 'bg-mint' : 'bg-ground'}">${icon(done ? 'check' : 'loader', 'h-4 w-4')}</span>
              <span class="text-label font-semibold ${done ? '' : 'text-ink/70'}">${esc(L(item))}</span>
            </li>`;
          })
          .join('')}
      </ol>
    </div>`;
}

/** What the warm-up measured, set against the user's guess. */
function measuredFocus() {
  const ans = state.answers;
  const rep = warmups()[0];
  const guess = ans.predict?.value;
  const guessLabel = guess ? L(PREDICTIONS[guess]?.label) : '';
  if (!rep?.fix) return { focus: guess && guess !== 'unsure' ? guessLabel : t('today_focusFirst'), note: t('ob_planNoRep') };
  const focus = getLang() === 'en' ? rep.fix.titleEn : rep.fix.title;
  const verdict = comparePrediction(guess, rep.fix.type);
  const note = {
    match: t('ob_guessMatch'),
    miss: t('ob_guessMiss').replace('{guess}', guessLabel),
    unmeasured: t('ob_guessUnmeasured').replace('{guess}', guessLabel),
    open: t('ob_guessOpen'),
  }[verdict];
  return { focus, note };
}

function planRows() {
  const ans = state.answers;
  const d = daysUntil(ans.when?.value || null);
  const when = d == null ? t('goal_noDate') : d === 0 ? t('goal_today') : (d === 1 ? t('goal_inDay') : t('goal_inDays')).replace('{n}', d);
  const weekly = Number(ans.weekly?.value) || suggestedWeekly(ans.when?.value || null);
  const { focus, note } = measuredFocus();
  return [
    ['target', t('ob_planMoment'), `${goalLabel(ans)} · ${answerLabel('language', ans)}`, ''],
    ['calendar', t('ob_planWhen'), when, ''],
    ['crosshair', t('ob_planFocus'), focus, note],
    ['repeat', t('ob_planCadence'), t('goal_weeklyValue').replace('{n}', weekly), ''],
  ];
}

function renderPlan() {
  return `
    <div class="book px-5 pb-7 pt-11 md:px-8 md:pb-8">
      <span class="book-tab bg-mint">${icon('sparkles', 'h-4 w-4')}<span>${esc(t('ob_planTab'))}</span></span>
      <h2 id="plan-title" class="heading" tabindex="-1">${esc(t('ob_planTitle'))}</h2>
      <p class="mt-2 leading-relaxed text-ink/85">${esc(L(PROMISE))}</p>
      <dl class="mt-6 grid gap-3 sm:grid-cols-2">
        ${planRows()
          .map(
            ([ic, label, value, note]) => `
          <div class="flex items-start gap-3 rounded-corner border-detail border-outline bg-panel p-4">
            <span class="tile-icon h-9 w-9 bg-selection">${icon(ic, 'h-4 w-4')}</span>
            <div class="min-w-0"><dt class="text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${esc(label)}</dt><dd class="mt-0.5 font-semibold">${esc(value)}</dd>
            ${note ? `<dd class="mt-1 text-meta text-ink/75">${esc(note)}</dd>` : ''}</div>
          </div>`,
          )
          .join('')}
      </dl>

      <div class="mt-8 flex flex-col items-center gap-3 text-center">
        <button type="button" id="hold-btn" class="btn btn-primary btn-lg hold-btn" style="--p:0" aria-describedby="hold-help">
          ${icon('hand', 'h-5 w-5')}<span>${esc(t('ob_hold'))}</span>
        </button>
        <p id="hold-help" class="text-meta text-ink/75">${esc(t('ob_holdHelp'))}</p>
      </div>

      <div class="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t-2 border-dashed border-rule pt-5">
        <button type="button" id="btn-restart" class="link-back">${icon('rotate-ccw', 'h-4 w-4')}<span>${esc(t('ob_restart'))}</span></button>
      </div>
    </div>`;
}

const SCREENS = {
  questions: () => renderQuestion(),
  device: () => `${coachRow(reactionAfter(PART1 - 1))}<div class="mt-7">${renderDevice()}</div>`,
  building: () => renderBuilding(),
  plan: () => renderPlan(),
};

function render() {
  const anim = state.animate ? (state.dir > 0 ? 'slide-in' : 'slide-back') : '';
  state.animate = false;
  $('screen').innerHTML = `<div class="${anim}">${SCREENS[state.phase]()}</div>`;
  if (state.phase === 'device' && state.device.stream) $('preview').srcObject = state.device.stream;
  renderProgress();
  refreshIcons();
}

/* ---------- flow ---------- */
const screenId = () => (state.phase === 'questions' ? `q:${STEPS[state.step].id}` : state.phase);

function show(phase, dir = 1) {
  state.phase = phase;
  state.dir = dir;
  state.animate = true;
  render();
  log('ob_screen', { screen: screenId() });
  window.scrollTo({ top: 0, behavior: 'auto' });
}

function goToQuestion(i, dir) {
  const step = STEPS[i];
  state.step = i;
  // Coming back to a typed answer: keep its text field open so it can be edited.
  state.textFor = state.answers[step.id]?.value === CUSTOM ? CUSTOM : null;
  show('questions', dir);
  $('q-title')?.focus({ preventScroll: true });
}

function answer(stepId, value, text) {
  log('ob_answer', { step: stepId, value: value === CUSTOM ? 'custom' : value }); // typed text stays out of the study log
  const prev = state.answers[stepId];
  state.answers[stepId] = { value, text, ack: prev?.ack ?? Math.floor(Math.random() * ACKS.length) };
  // A custom moment has no preset rooms to pick from, so that question is skipped.
  if (stepId === 'moment' && prev?.value !== value) {
    if (value === CUSTOM) state.answers.room = { value: 'none', skipped: true, ack: 0 };
    else delete state.answers.room;
  }
  const next = nextIndex(state.step);
  if (next >= STEPS.length) return startBuilding();
  if (partOf(next) !== partOf(state.step)) {
    saveProfile({ answers: state.answers, savedAt: Date.now(), stage: 'warmup' });
    show('device', 1);
    return $('device-title')?.focus({ preventScroll: true });
  }
  goToQuestion(next, 1);
}

function back() {
  if (state.phase === 'building') return;
  if (state.phase === 'questions' && prevIndex(state.step) < 0) return;
  log('ob_back', { from: screenId() });
  if (state.phase === 'questions') goToQuestion(prevIndex(state.step), -1);
  else if (state.phase === 'device') {
    stopDevices();
    state.device = { status: 'idle', stream: null };
    goToQuestion(PART1 - 1, -1);
  } else if (state.phase === 'plan') goToQuestion(STEPS.length - 1, -1);
}

function startBuilding() {
  state.buildStep = 0;
  show('building', 1);
  const tick = () => {
    if (state.phase !== 'building') return;
    if (state.buildStep < 3) {
      state.buildStep += 1;
      render();
      setTimeout(tick, reduceMotion ? 150 : 500);
    } else {
      setTimeout(showPlan, reduceMotion ? 100 : 400);
    }
  };
  setTimeout(tick, reduceMotion ? 150 : 500);
}

function showPlan() {
  saveProfile({ answers: state.answers, savedAt: Date.now(), stage: 'plan' });
  show('plan', 1);
  $('plan-title')?.focus({ preventScroll: true });
}

/** Hold finished: create the goal, count the warm-up toward it, and open Today. */
function commit() {
  holdBy = null;
  const goal = goalFromAnswers(state.answers);
  upsertGoal(goal);
  setPrimaryGoalId(goal.id);
  updateHistory((h) => (h.origin === 'onboarding' && !h.goalId ? { ...h, goalId: goal.id } : h));
  saveProfile({ answers: state.answers, savedAt: Date.now(), stage: 'done' });
  markOnboarded();
  log('ob_done');
  location.href = 'today.html';
}

/* Press-and-hold commitment: a deliberate gesture instead of a tap. Works with pointer and keyboard. */
const HOLD_MS = 1100;
let holdStart = 0;
let holdRaf = 0;
let holdBy = null; // 'pointer' | 'key' — only the input that started a hold can end it
function holdTick(now) {
  const btn = $('hold-btn');
  if (!btn) return;
  const p = Math.min(1, (now - holdStart) / HOLD_MS);
  btn.style.setProperty('--p', p.toFixed(3));
  if (p >= 1) {
    holdRaf = 0;
    commit();
    return;
  }
  holdRaf = requestAnimationFrame(holdTick);
}
function holdBegin(by) {
  if (holdRaf) return;
  holdBy = by;
  holdStart = performance.now();
  holdRaf = requestAnimationFrame(holdTick);
}
function holdEnd(by) {
  if (!holdRaf || by !== holdBy) return;
  cancelAnimationFrame(holdRaf);
  holdRaf = 0;
  $('hold-btn')?.style.setProperty('--p', '0');
}

/* Camera + mic check, with a live level meter so the user sees the mic works. */
let audioCtx = null;
let meterRaf = 0;
async function allowDevices() {
  state.device.status = 'asking';
  render();
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    state.device = { status: 'ok', stream };
    log('ob_device', { status: 'ok' });
    render();
    startMeter(stream);
    startEyeDemo(stream);
  } catch {
    state.device = { status: 'denied', stream: null };
    log('ob_device', { status: 'denied' });
    render();
  }
  $('btn-go')?.focus();
}

function startMeter(stream) {
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const analyser = audioCtx.createAnalyser();
    analyser.fftSize = 512;
    audioCtx.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    const loop = () => {
      analyser.getByteTimeDomainData(data);
      let peak = 0;
      for (const v of data) peak = Math.max(peak, Math.abs(v - 128));
      const bar = $('mic-level');
      if (bar) bar.style.width = `${Math.min(100, Math.round((peak / 64) * 100))}%`;
      meterRaf = requestAnimationFrame(loop);
    };
    loop();
  } catch {
    /* the meter is a nicety; the room still records without it */
  }
}

/* Show eye tracking working before the room: look away and back, and the pill follows. */
let eyeTracker = null;
async function startEyeDemo(stream) {
  try {
    const { createTracker } = await import('./tracker.js');
    eyeTracker = createTracker({ video: $('preview'), stream, pose: false });
    const status = await eyeTracker.ready;
    const pill = () => $('gaze-pill');
    if (status !== 'ready') {
      if (pill()) {
        pill().className = 'mt-2 text-meta font-semibold leading-snug';
        pill().textContent = t('ob_devEyesSim');
      }
      $('gaze-help')?.remove();
      return;
    }
    eyeTracker.onUpdate((s) => {
      const el = pill();
      if (!el) return;
      const [cls, key] = !s.face
        ? ['bg-pink', 'room_gazeNoFace']
        : s.down
          ? ['bg-amber', 'ob_devEyesDown']
          : s.gazeX < -0.35
            ? ['bg-mint', 'ob_devEyesLeft']
            : s.gazeX > 0.35
              ? ['bg-mint', 'ob_devEyesRight']
              : ['bg-mint', 'ob_devEyesUp'];
      if (el.dataset.k === key) return;
      el.dataset.k = key;
      el.className = `mt-2 inline-flex items-center gap-2 rounded-full border-detail border-outline px-3 py-1 text-label font-bold ${cls}`;
      el.textContent = t(key);
    });
  } catch {
    if ($('gaze-pill')) $('gaze-pill').textContent = t('ob_devEyesSim');
  }
}

function stopDevices() {
  eyeTracker?.stop();
  cancelAnimationFrame(meterRaf);
  audioCtx?.close().catch(() => {});
  state.device.stream?.getTracks().forEach((tr) => tr.stop());
}


function go() {
  stopDevices();
  saveProfile({ answers: state.answers, savedAt: Date.now(), stage: 'warmup' });
  saveConfig(configFor(state.answers));
  location.href = 'room.html';
}

function restart() {
  stopDevices();
  Object.assign(state, { answers: {}, textFor: null, buildStep: 0, device: { status: 'idle', stream: null } });
  saveProfile(null);
  log('ob_restart');
  goToQuestion(0, -1);
}

/* ---------- events ---------- */
function onQuestionClick(e) {
  if (state.locked) return;
  const step = STEPS[state.step];
  if (e.target.closest('#no-date')) return answer(step.id, null);
  const b = e.target.closest('[data-opt]');
  if (!b) return;
  const id = b.dataset.opt;
  const opt = step.options(state.answers).find((o) => o.id === id);
  if (opt.text) {
    state.textFor = id;
    render();
    $('free-text')?.focus();
    return;
  }
  // Single choice: show the pick for a beat, then move on.
  state.textFor = null;
  $('screen').querySelectorAll('[data-opt]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
  $('text-form')?.remove();
  state.locked = true;
  setTimeout(() => {
    state.locked = false;
    answer(step.id, id);
  }, ADVANCE_MS);
}

$('screen').addEventListener('click', (e) => {
  if (state.phase === 'questions') return onQuestionClick(e);
  if (e.target.closest('#btn-restart')) return restart();
  if (e.target.closest('#btn-allow')) return allowDevices();
  if (e.target.closest('#btn-noCam')) {
    state.device.status = 'skipped';
    log('ob_device', { status: 'skipped' });
    render();
    return $('btn-go')?.focus();
  }
  if (e.target.closest('#btn-go')) return go();
});

$('screen').addEventListener('submit', (e) => {
  e.preventDefault();
  if (state.phase !== 'questions' || state.locked) return;
  const step = STEPS[state.step];
  if (e.target.id === 'date-form') {
    const v = $('date-input').value;
    if (!v) return $('date-input').focus();
    return answer(step.id, v);
  }
  const value = $('free-text').value.trim();
  if (!value) return $('free-text').focus();
  answer(step.id, CUSTOM, value);
});

// Number keys pick an option; Escape closes a free-text answer.
document.addEventListener('keydown', (e) => {
  if (state.phase !== 'questions' || e.metaKey || e.ctrlKey || e.altKey) return;
  if (e.target.closest?.('input, textarea')) {
    if (e.key === 'Escape' && state.textFor) {
      const id = state.textFor;
      state.textFor = null;
      render();
      $('screen').querySelector(`[data-opt="${id}"]`)?.focus();
    }
    return;
  }
  const n = Number(e.key);
  if (!Number.isInteger(n) || n < 1 || STEPS[state.step].noKeys) return;
  const b = $('screen').querySelectorAll('[data-opt]')[n - 1];
  if (b) {
    e.preventDefault();
    b.click();
  }
});

$('screen').addEventListener('pointerdown', (e) => {
  if (e.target.closest('#hold-btn')) {
    e.preventDefault();
    holdBegin('pointer');
  }
});
const endPointerHold = () => holdEnd('pointer');
['pointerup', 'pointercancel'].forEach((ev) => window.addEventListener(ev, endPointerHold));
$('screen').addEventListener('pointerleave', endPointerHold, true);
$('screen').addEventListener('keydown', (e) => {
  if (e.target.id === 'hold-btn' && (e.key === ' ' || e.key === 'Enter')) {
    e.preventDefault();
    if (!e.repeat) holdBegin('key');
  }
});
$('screen').addEventListener('keyup', (e) => {
  if (e.target.id === 'hold-btn' && (e.key === ' ' || e.key === 'Enter')) holdEnd('key');
});
$('screen').addEventListener('contextmenu', (e) => e.target.closest('#hold-btn') && e.preventDefault());
$('btn-undo').addEventListener('click', back);
window.addEventListener('pagehide', stopDevices);

/* ---------- boot ---------- */
const part1Done = (ans) => STEPS.filter((s) => s.part === 1).every((s) => ans[s.id]);
let redirecting = false;
(function boot() {
  // Finished already: the product's home is Today.
  if (isOnboarded() && location.hash !== '#plan') {
    redirecting = true;
    location.replace('today.html');
    return;
  }
  const saved = getProfile();
  if (saved?.answers) state.answers = saved.answers;
  // Back from the warm-up review: on to the date and the plan.
  if (location.hash === '#plan' && part1Done(state.answers)) state.step = STEPS.findIndex((s) => s.id === 'when');
  else state.step = 0;
})();

if (!redirecting) {
  bootPage(render);
  log('ob_screen', { screen: screenId() });
}
