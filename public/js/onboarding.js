// Onboarding (interview coach v1): intro slides, one thing per page -> one question per page
// (purpose, name, language, industry) -> the first 1-minute one-on-one interview in the room
// (the room runs its own spotlight tour and asks for the camera) -> the result -> the plan form.
import { t, getLang, setLang } from './i18n.js';
import { defaultConfig } from './data.js';
import { saveConfig, getProfile, saveProfile, isOnboarded, getPlan } from './store.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';
import { FIELDS } from './questions.js';
import { log } from './study.js';

const $ = (id) => document.getElementById(id);
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const ADVANCE_MS = reduceMotion ? 0 : 200;

/* ---------- intro art (inline SVG, matches the geometric 3D interviewers) ---------- */
const ART = {
  face: `<svg viewBox="0 0 200 150" class="h-[78%] w-auto" aria-hidden="true">
    <rect x="58" y="112" width="84" height="40" rx="18" fill="#6434df" stroke="#252b3a" stroke-width="4"/>
    <circle cx="100" cy="66" r="48" fill="#f6c9a8" stroke="#252b3a" stroke-width="4"/>
    <path d="M54 58 Q60 14 100 16 Q142 14 146 58 Q128 34 100 36 Q72 34 54 58Z" fill="#3b2b25" stroke="#252b3a" stroke-width="4" stroke-linejoin="round"/>
    <path d="M70 52 Q80 46 90 52" fill="none" stroke="#252b3a" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M110 52 Q120 46 130 52" fill="none" stroke="#252b3a" stroke-width="4.5" stroke-linecap="round"/>
    <circle cx="80" cy="64" r="6" fill="#252b3a"/><circle cx="120" cy="64" r="6" fill="#252b3a"/>
    <circle cx="82" cy="62" r="2" fill="#fff"/><circle cx="122" cy="62" r="2" fill="#fff"/>
    <ellipse cx="70" cy="80" rx="8" ry="5" fill="#f39ab8" opacity=".8"/><ellipse cx="130" cy="80" rx="8" ry="5" fill="#f39ab8" opacity=".8"/>
    <path d="M84 86 Q100 100 116 86" fill="none" stroke="#252b3a" stroke-width="4.5" stroke-linecap="round"/>
    <g transform="translate(150 22)"><rect width="40" height="28" rx="10" fill="#fff" stroke="#252b3a" stroke-width="3.5"/><path d="M12 28 L10 38 L20 28" fill="#fff" stroke="#252b3a" stroke-width="3.5" stroke-linejoin="round"/><circle cx="12" cy="14" r="3" fill="#252b3a"/><circle cx="20" cy="14" r="3" fill="#252b3a"/><circle cx="28" cy="14" r="3" fill="#252b3a"/></g>
  </svg>`,
  signals: `<svg viewBox="0 0 200 150" class="h-[78%] w-auto" aria-hidden="true">
    <rect x="18" y="26" width="164" height="100" rx="18" fill="#fff" stroke="#252b3a" stroke-width="4"/>
    <path d="M40 76 Q70 44 100 44 Q130 44 160 76 Q130 108 100 108 Q70 108 40 76Z" fill="#c6f0dc" stroke="#252b3a" stroke-width="4" stroke-linejoin="round"/>
    <circle cx="100" cy="76" r="20" fill="#6434df" stroke="#252b3a" stroke-width="4"/><circle cx="100" cy="76" r="8" fill="#252b3a"/><circle cx="106" cy="70" r="4" fill="#fff"/>
    <g transform="translate(138 92)"><path d="M10 34 V12 a5 5 0 0 1 10 0 V26 M20 24 V6 a5 5 0 0 1 10 0 V24 M30 24 V9 a5 5 0 0 1 10 0 V26 M40 26 V16 a5 5 0 0 1 10 0 V34 Q50 52 32 54 H24 Q12 54 10 34Z" fill="#ffd166" stroke="#252b3a" stroke-width="3.5" stroke-linejoin="round"/></g>
    <g transform="translate(14 96)"><path d="M22 2 L42 10 V26 Q42 42 22 50 Q2 42 2 26 V10Z" fill="#ff78c5" stroke="#252b3a" stroke-width="3.5" stroke-linejoin="round"/><path d="M13 26 L20 33 L32 19" fill="none" stroke="#252b3a" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></g>
  </svg>`,
  path: `<svg viewBox="0 0 200 150" class="h-[82%] w-auto" aria-hidden="true">
    <path d="M40 132 Q100 118 80 92 Q60 66 116 58 Q170 50 150 22" fill="none" stroke="#252b3a" stroke-width="4" stroke-dasharray="2 10" stroke-linecap="round"/>
    <circle cx="40" cy="132" r="13" fill="#ffd166" stroke="#252b3a" stroke-width="4"/><path d="M34 132 l4 4 l8 -8" fill="none" stroke="#252b3a" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="80" cy="92" r="13" fill="#ffd166" stroke="#252b3a" stroke-width="4"/><path d="M74 92 l4 4 l8 -8" fill="none" stroke="#252b3a" stroke-width="3.5" stroke-linecap="round"/>
    <circle cx="116" cy="58" r="16" fill="#6434df" stroke="#252b3a" stroke-width="4"/><path d="M112 51 l10 7 l-10 7z" fill="#fff"/>
    <g transform="translate(132 0)"><rect x="4" y="14" width="34" height="24" rx="6" fill="#ff78c5" stroke="#252b3a" stroke-width="3.5"/><path d="M14 14 v-5 a3 3 0 0 1 3 -3 h8 a3 3 0 0 1 3 3 v5" fill="none" stroke="#252b3a" stroke-width="3.5"/></g>
  </svg>`,
};

const INTRO = [
  { art: 'face', bg: 'bg-selection', title: 'ob1_i1Title', body: 'ob1_i1Body' },
  { art: 'signals', bg: 'bg-mint', title: 'ob1_i2Title', body: 'ob1_i2Body' },
  { art: 'path', bg: 'bg-amber', title: 'ob1_i3Title', body: 'ob1_i3Body' },
];

const FIELD_ICON = { marketing: 'megaphone', finance: 'landmark', startup: 'rocket' };
const QUESTIONS = [
  {
    id: 'purpose',
    q: 'ob1_qPurpose',
    options: () => [
      { id: 'job', icon: 'briefcase', label: t('ob1_purpose_job') },
      { id: 'intern', icon: 'graduation-cap', label: t('ob1_purpose_intern') },
      { id: 'explore', icon: 'compass', label: t('ob1_purpose_explore') },
    ],
  },
  { id: 'name', q: 'ob1_qName', type: 'text' },
  {
    id: 'language',
    q: 'ob1_qLang',
    help: 'ob1_langHelp',
    options: () => [
      { id: 'en', icon: 'languages', label: 'English' },
      { id: 'zh', icon: 'languages', label: '中文' },
    ],
  },
  {
    id: 'field',
    q: 'ob1_qField',
    options: () =>
      ['marketing', ...FIELDS.filter((f) => f !== 'marketing')].map((f) => ({
        id: f,
        icon: FIELD_ICON[f] || 'briefcase',
        label: t(`iv_field_${f}`),
        chip: f === 'marketing' ? t('ob1_fieldReady') : t('ob1_fieldSample'),
        chipTint: f === 'marketing' ? 'bg-mint' : 'bg-ground',
      })),
  },
];

/* ---------- state ---------- */
const saved = getProfile()?.answers || {};
const state = {
  phase: 'intro', // intro | question | ready
  intro: 0,
  q: 0,
  answers: { ...saved }, // purpose/name/language/field -> string
  dir: 1,
  animate: false,
};
// Back from the room (leave) or a returning visitor who already answered: open on the ready screen.
if (location.hash === '#ready' && saved.field) state.phase = 'ready';

function persist() {
  saveProfile({ ...(getProfile() || {}), answers: state.answers, name: state.answers.name || '', savedAt: Date.now() });
}

/* ---------- rendering ---------- */
function renderIntro() {
  const s = INTRO[state.intro];
  const last = state.intro === INTRO.length - 1;
  return `
    <div class="text-center">
      <div class="intro-art ${s.bg}">${ART[s.art]}</div>
      <h2 id="screen-title" class="heading mt-6 sm:mt-8" tabindex="-1">${esc(t(s.title))}</h2>
      <p class="mx-auto mt-3 max-w-md text-lg leading-relaxed text-ink/80">${esc(t(s.body))}</p>
      <div class="mt-5 flex items-center justify-center gap-2 sm:mt-7" role="tablist" aria-label="${esc(t('ob_progress'))}">
        ${INTRO.map((_, i) => `<span class="intro-dot transition-all" aria-current="${i === state.intro}"></span>`).join('')}
      </div>
      <div class="ob-actions mt-5 flex flex-col items-center gap-3 sm:mt-8 sm:gap-4">
        <button type="button" id="btn-next" class="btn btn-primary btn-lg min-w-[220px]">${esc(t(last ? 'ob1_start' : 'ob1_next'))}${icon('arrow-right', 'h-5 w-5')}</button>
        ${last ? '' : `<button type="button" id="btn-skip-intro" class="link-back">${esc(t('ob1_skipIntro'))}</button>`}
        ${isOnboarded() && getPlan() ? `<a href="practice.html" class="link-back">${esc(t('ob1_haveAccount'))}</a>` : ''}
      </div>
    </div>`;
}

function optionButton(o, picked, n) {
  return `
    <button type="button" class="option w-full text-left !py-4" data-opt="${esc(o.id)}" aria-pressed="${picked}">
      <span class="tile-icon h-10 w-10 ${picked ? 'bg-accent text-white' : 'bg-selection'}">${icon(o.icon, 'h-5 w-5')}</span>
      <span class="min-w-0 flex-1 text-[17px]">${esc(o.label)}</span>
      ${o.chip ? `<span class="tag ${o.chipTint} px-2 py-0.5 text-[11px] font-bold">${esc(o.chip)}</span>` : ''}
      <kbd class="key-hint" aria-hidden="true">${n}</kbd>
    </button>`;
}

function renderQuestion() {
  const step = QUESTIONS[state.q];
  const a = state.answers[step.id];
  const head = `<h2 id="screen-title" class="heading" tabindex="-1">${esc(t(step.q))}</h2>`;
  if (step.type === 'text') {
    return `${head}
      <form id="text-form" class="mt-7" novalidate>
        <label for="name-input" class="sr-only">${esc(t(step.q))}</label>
        <input id="name-input" class="field !text-xl !py-4" maxlength="24" autocomplete="given-name" placeholder="${esc(t('ob1_namePh'))}" value="${esc(a || '')}" />
        <p class="mt-2 flex items-center gap-1.5 text-meta text-ink/70">${icon('lock', 'h-3.5 w-3.5')}${esc(t('ob1_nameHelp'))}</p>
        <div class="ob-actions mt-7"><button type="submit" id="btn-name" class="btn btn-primary btn-lg w-full sm:w-auto" ${a ? '' : 'disabled'}>${esc(t('common_next'))}${icon('arrow-right', 'h-5 w-5')}</button></div>
      </form>`;
  }
  const hi = step.id === 'language' && state.answers.name ? `<p class="mb-3 font-semibold text-accent">${esc(t('ob1_hi').replace('{name}', state.answers.name))}</p>` : '';
  return `${hi}${head}
    ${step.help ? `<p class="mt-2 text-ink/75">${esc(t(step.help))}</p>` : ''}
    <div class="mt-7 grid gap-3" role="group" aria-labelledby="screen-title">
      ${step.options().map((o, n) => optionButton(o, a === o.id, n + 1)).join('')}
    </div>`;
}

function renderReady() {
  const name = state.answers.name;
  return `
    <div class="book px-5 pb-5 pt-10 text-center sm:pb-7 sm:pt-11 md:px-8">
      <span class="book-tab bg-amber">${icon('timer', 'h-4 w-4')}<span>${esc(t('ob1_readyEyebrow'))}</span></span>
      <div class="intro-art bg-selection !w-[min(100%,190px)] max-sm:hidden">${ART.face}</div>
      ${name ? `<p class="font-semibold text-accent sm:mt-6">${esc(t('ob1_hi').replace('{name}', name))}</p>` : ''}
      <h2 id="screen-title" class="heading ${name ? 'mt-1' : 'sm:mt-6'}" tabindex="-1">${esc(t('ob1_readyTitle'))}</h2>
      <p class="mx-auto mt-2 max-w-md leading-relaxed text-ink/80">${esc(t('ob1_readyBody'))}</p>
      <ol class="mx-auto mt-5 grid max-w-sm gap-2 sm:mt-6 text-left sm:max-w-none sm:grid-cols-3">
        ${['ob1_readyB1', 'ob1_readyB2', 'ob1_readyB3']
          .map((k, i) => `<li class="flex items-center gap-3 rounded-corner bg-ink/[0.045] px-3 py-2.5 sm:flex-col sm:gap-1.5 sm:text-center"><span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-amber text-[13px] font-extrabold">${i + 1}</span><span class="text-label font-semibold">${esc(t(k))}</span></li>`)
          .join('')}
      </ol>
      <div class="ob-actions mt-6 sm:mt-7"><button type="button" id="btn-enter" class="btn btn-primary btn-lg min-w-[240px] max-sm:w-full">${icon('door-open', 'h-5 w-5')}${esc(t('ob1_enter'))}</button></div>
    </div>`;
}

function renderTopbar() {
  const total = INTRO.length + QUESTIONS.length + 1;
  const pos = state.phase === 'intro' ? state.intro : state.phase === 'question' ? INTRO.length + state.q : total - 1;
  const pct = Math.round((pos / (total - 1)) * 100);
  $('progress-fill').style.width = `${pct}%`;
  $('progress').setAttribute('aria-valuenow', String(pct));
  $('btn-back').disabled = state.phase === 'intro' && state.intro === 0;
}

function render() {
  const anim = state.animate ? (state.dir > 0 ? 'slide-in' : 'slide-back') : '';
  state.animate = false;
  const body = { intro: renderIntro, question: renderQuestion, ready: renderReady }[state.phase]();
  $('screen').innerHTML = `<div class="${anim}">${body}</div>`;
  renderTopbar();
  refreshIcons();
}

function show(dir = 1) {
  state.dir = dir;
  state.animate = true;
  render();
  log('ob_screen', { screen: state.phase === 'question' ? `q:${QUESTIONS[state.q].id}` : state.phase === 'intro' ? `intro:${state.intro}` : 'ready' });
  window.scrollTo({ top: 0, behavior: 'auto' });
  $('screen-title')?.focus({ preventScroll: true });
  if (state.phase === 'question' && QUESTIONS[state.q].type === 'text') $('name-input')?.focus();
}

/* ---------- flow ---------- */
function next() {
  if (state.phase === 'intro') {
    if (state.intro < INTRO.length - 1) state.intro += 1;
    else {
      state.phase = 'question';
      state.q = 0;
    }
  } else if (state.phase === 'question') {
    if (state.q < QUESTIONS.length - 1) state.q += 1;
    else state.phase = 'ready';
  }
  show(1);
}

function back() {
  if (state.phase === 'ready') {
    state.phase = 'question';
    state.q = QUESTIONS.length - 1;
  } else if (state.phase === 'question') {
    if (state.q > 0) state.q -= 1;
    else {
      state.phase = 'intro';
      state.intro = INTRO.length - 1;
    }
  } else if (state.intro > 0) state.intro -= 1;
  else return;
  show(-1);
}

function answer(id, value) {
  state.answers[id] = value;
  log('ob_answer', { step: id, value: id === 'name' ? '(text)' : value }); // the name stays out of the study log
  persist();
  // Questions are asked in the interface language, so picking a language switches the app too.
  if (id === 'language' && value !== getLang()) setLang(value);
  else render();
  setTimeout(next, ADVANCE_MS);
}

/** The first interview: one-on-one, a friendly interviewer, 60 seconds; the room shows its tour first. */
function enterRoom() {
  persist();
  log('ob_enter_room');
  saveConfig({
    ...defaultConfig,
    origin: 'onboarding',
    format: 'oneOnOne',
    personality: 'warm',
    field: state.answers.field || 'marketing',
    interviewSec: 60,
    timeLimit: 60,
    planned: false,
    tourDone: false,
  });
  location.href = 'room.html';
}

/* ---------- events ---------- */
$('screen').addEventListener('click', (e) => {
  if (e.target.closest('#btn-next')) return next();
  if (e.target.closest('#btn-skip-intro')) {
    state.phase = 'question';
    state.q = 0;
    return show(1);
  }
  if (e.target.closest('#btn-enter')) return enterRoom();
  const opt = e.target.closest('[data-opt]');
  if (opt && state.phase === 'question') answer(QUESTIONS[state.q].id, opt.dataset.opt);
});
$('screen').addEventListener('input', (e) => {
  if (e.target.id === 'name-input') $('btn-name').disabled = !e.target.value.trim();
});
$('screen').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('name-input')?.value.trim();
  if (v) answer('name', v.slice(0, 24));
});
$('btn-back').addEventListener('click', back);
document.addEventListener('keydown', (e) => {
  if (state.phase !== 'question' || e.target.closest('input, textarea')) return;
  const opts = QUESTIONS[state.q].options?.();
  const n = Number(e.key);
  if (opts && n >= 1 && n <= opts.length) answer(QUESTIONS[state.q].id, opts[n - 1].id);
});

bootPage(render);
