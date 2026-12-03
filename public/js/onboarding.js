// Conversational onboarding (scripted, no LLM yet).
// Pattern borrowed from Speak: the questionnaire *is* the first conversation with a coach,
// answers are turned into a summary card, then the user commits and does a 60-second rep.
// Variation lives inside a fixed structure: one persona, fixed steps, rotating phrasings.
import { t, getLang } from './i18n.js';
import { CUSTOM } from './data.js';
import { getConfig, saveConfig, getProfile, saveProfile, clearProfile, markOnboarded, getHistory } from './store.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';
import { avatarSVG } from './avatar.js';
import { venueById } from './venues.js';
import { SITUATIONS, situationById, configForSituation, FOCUS, CADENCE } from './presets.js';

const $ = (id) => document.getElementById(id);
const L = (pair) => (pair ? (getLang() === 'en' ? pair.en : pair.zh) : '');
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TYPE_MS = reduceMotion ? 0 : 650;

const COACH = 'Rae';

/* ---------- script ---------- */
// Short acknowledgements, picked once per answer and stored so re-renders stay stable.
const ACKS = [
  { en: 'Got it.', zh: '了解。' },
  { en: 'Okay.', zh: '好。' },
  { en: 'Makes sense.', zh: '懂了。' },
  { en: 'Noted.', zh: '記下來了。' },
];

const STEPS = [
  {
    id: 'moment',
    ask: () => [
      { en: `Hi, I'm ${COACH} — your rehearsal coach.`, zh: `嗨，我是 ${COACH}，你的排練教練。` },
      { en: "I'll be honest with you, not just polite. What's coming up that you want to nail?", zh: '我會跟你說實話，不只是客套。接下來有什麼重要時刻，是你想好好準備的？' },
    ],
    options: () => [
      { id: 'interview', icon: 'user-check', label: { en: 'A job interview', zh: '求職面試' } },
      { id: 'presentation', icon: 'presentation', label: { en: 'A presentation', zh: '上台簡報' } },
      { id: CUSTOM, icon: 'pencil', label: { en: 'Something else', zh: '其他場合' }, text: { en: 'e.g. scholarship interview, thesis defense', zh: '例如：獎學金面試、論文口試' } },
    ],
    react: (a) =>
      a.value === 'interview'
        ? { en: 'Interviews are where nerves show the most — and where practice pays off fastest.', zh: '面試最容易緊張，但也是練習最快看到效果的場合。' }
        : a.value === 'presentation'
          ? { en: 'Good. Presentations are rehearsable — most people just never rehearse out loud.', zh: '很好。簡報是可以排練的，只是大多數人從來沒有真的開口練過。' }
          : null,
  },
  {
    id: 'room',
    ask: (ans) =>
      ans.moment?.value === 'interview'
        ? [{ en: 'Which round are you preparing for?', zh: '你在準備哪一關？' }]
        : [{ en: 'Picture the room. How big is it?', zh: '想像一下那個場地，有多大？' }],
    options: (ans) =>
      SITUATIONS.filter((x) => x.kind === (ans.moment?.value === 'interview' ? 'interview' : 'presentation')).map((x) => ({ id: x.id, icon: x.icon, label: x.label })),
  },
  {
    id: 'when',
    ask: () => [{ en: 'When is it?', zh: '什麼時候？' }],
    options: () => [
      { id: 'week', icon: 'flame', label: { en: 'This week', zh: '這週' } },
      { id: 'month', icon: 'calendar', label: { en: 'In 2–4 weeks', zh: '2 到 4 週後' } },
      { id: 'later', icon: 'calendar-range', label: { en: 'More than a month away', zh: '一個月以後' } },
      { id: 'unknown', icon: 'circle-help', label: { en: 'No date yet', zh: '還沒確定' } },
    ],
    react: (a) =>
      ({
        week: { en: "This week — let's keep it tight. Short reps, one fix at a time.", zh: '這週就要上場，那我們練短一點，一次只改一件事。' },
        month: { en: "That's a good runway. Enough time to build a habit before the day.", zh: '時間剛好，夠你在上場前養成練習習慣。' },
        later: { en: "Plenty of time. We'll start light and build up.", zh: '時間很充裕，我們從輕鬆的開始，慢慢加強。' },
        unknown: { en: 'No date yet is fine — practicing early means fewer surprises later.', zh: '沒關係，提早練，之後就比較不會被嚇到。' },
      })[a.value],
  },
  {
    id: 'language',
    ask: () => [{ en: 'What language will you speak in?', zh: '你會用什麼語言？' }],
    options: () => [
      { id: 'en', label: { en: 'English', zh: 'English' } },
      { id: 'zh', label: { en: '中文', zh: '中文' } },
      { id: CUSTOM, icon: 'pencil', label: { en: 'Another language', zh: '其他語言' }, text: { en: 'e.g. Japanese', zh: '例如：日文' } },
    ],
  },
  {
    id: 'ready',
    ask: (ans) => [
      ans.moment?.value === 'interview'
        ? { en: 'How ready are your answers?', zh: '你的回答準備得如何？' }
        : { en: 'How ready is your content?', zh: '你的內容準備得如何？' },
    ],
    options: () => [
      { id: 'ready', icon: 'circle-check', label: { en: "It's ready — I need to deliver it well", zh: '內容好了，需要練表達' } },
      { id: 'outline', icon: 'list', label: { en: 'I have an outline', zh: '有大綱了' } },
      { id: 'scratch', icon: 'sprout', label: { en: 'Starting from scratch', zh: '還沒開始準備' } },
    ],
    react: (a) =>
      ({
        ready: { en: "Great. Then we focus on how it lands, not what to say.", zh: '很好，那我們專心練「怎麼說」，不是「說什麼」。' },
        outline: { en: "Good. Saying it out loud is the fastest way to find the gaps.", zh: '不錯。直接講出來，是找出漏洞最快的方法。' },
        scratch: { en: "That's okay. Talking it through often helps you find what to say.", zh: '沒關係，先開口講講看，常常就會知道要說什麼。' },
      })[a.value],
  },
  {
    id: 'worries',
    multi: true,
    ask: () => [{ en: 'What worries you most? Pick any that apply.', zh: '你最擔心什麼？可以複選。' }],
    options: () => [
      { id: 'blank', icon: 'cloud-off', label: { en: 'Going blank on a question', zh: '被問到腦袋一片空白' } },
      { id: 'ramble', icon: 'route', label: { en: 'Rambling or running long', zh: '講太多、超時' } },
      { id: 'notes', icon: 'eye-off', label: { en: 'Looking at my notes, not at people', zh: '一直看稿，沒看對方' } },
      { id: 'nervous', icon: 'activity', label: { en: 'Sounding nervous', zh: '聽起來很緊張' } },
      { id: 'followups', icon: 'message-circle-question', label: { en: 'Tough follow-up questions', zh: '被追問' } },
      { id: 'unsure', icon: 'circle-help', label: { en: "Honestly, I'm not sure what's wrong", zh: '老實說，我不知道自己哪裡有問題' } },
    ],
    react: (a) =>
      a.value.includes('unsure')
        ? { en: "That's the most common answer — and the most fixable. Not knowing is what makes it stressful.", zh: '這是最常見的答案，也最好解決。讓人焦慮的，往往是「不知道」本身。' }
        : { en: 'Good news: every one of those shows up on video, so we can measure it.', zh: '好消息是，這些都會出現在錄影裡，所以都量得到。' },
  },
  {
    id: 'practice',
    ask: () => [{ en: 'Last one. Do you usually practice with anyone?', zh: '最後一題。你平常會跟別人一起練嗎？' }],
    options: () => [
      { id: 'alone', icon: 'user', label: { en: 'On my own', zh: '自己練' } },
      { id: 'partner', icon: 'users', label: { en: 'With a friend or study group', zh: '跟朋友或讀書會一起練' } },
      { id: 'none', icon: 'moon', label: { en: "I don't really practice", zh: '其實沒在練' } },
    ],
    react: (a) =>
      ({
        alone: { en: "Then I'll be your first audience.", zh: '那我就當你的第一個聽眾。' },
        partner: { en: 'Perfect — you can bring them in later. Honest feedback is easier when the data says it first.', zh: '太好了，之後可以邀他們一起。有數據先開口，大家比較敢說真話。' },
        none: { en: 'Then today is rep number one.', zh: '那今天就是第一次。' },
      })[a.value],
  },
];

/* ---------- answers -> plan ---------- */
const optionOf = (stepId, id, ans) => STEPS.find((s) => s.id === stepId).options(ans).find((o) => o.id === id);

function answerLabel(step, a, ans) {
  if (step.multi) return a.value.map((id) => L(optionOf(step.id, id, ans).label)).join(L({ en: ', ', zh: '、' }));
  if (a.value === CUSTOM) return a.text;
  return L(optionOf(step.id, a.value, ans).label);
}

const WARMUPS = {
  interview: { en: 'Tell me about yourself — in under 60 seconds.', zh: '請在 60 秒內介紹你自己。' },
  admissions: { en: 'Why this program, and why now?', zh: '為什麼選這個學程？為什麼是現在？' },
  presentation: { en: 'Give us the first 60 seconds of your talk.', zh: '請講出你簡報的前 60 秒。' },
  other: { en: 'Give us your opening for this moment — 60 seconds.', zh: '用 60 秒，講出你在這個場合的開場。' },
};





function warmupFor(ans) {
  if (ans.moment.value === CUSTOM) return WARMUPS.other;
  if (ans.moment.value === 'interview') return ans.room.value === 'admissions' ? WARMUPS.admissions : WARMUPS.interview;
  return WARMUPS.presentation;
}

function focusFor(ans) {
  const picked = ans.worries.value;
  if (picked.includes('unsure') || !picked.length) return FOCUS.unsure;
  return FOCUS[picked[0]];
}

/** Turn answers into the practice-room config the rest of the app already understands. */
function configFor(ans) {
  const base = getConfig();
  const lang = ans.language;
  let preset;
  if (ans.moment.value === CUSTOM)
    preset = { ...configForSituation(situationById('meeting'), getLang()), scenario: CUSTOM, customScenario: ans.moment.text, goal: 'persuade' };
  else preset = configForSituation(situationById(ans.room.value), getLang());
  return {
    ...base,
    ...preset,
    origin: 'onboarding',
    situation: ans.moment.value === CUSTOM ? null : ans.room.value,
    practiceLanguage: lang.value,
    customLanguage: lang.value === CUSTOM ? lang.text : '',
    mode: 'skill',
    challengeId: 'warmup',
    timeLimit: 60,
    timeCustom: false,
    // The prompt on the room's screen follows the language they will speak in.
    keyMessages: lang.value === 'zh' ? warmupFor(ans).zh : lang.value === 'en' ? warmupFor(ans).en : L(warmupFor(ans)),
  };
}

/* ---------- state ---------- */
const state = {
  answers: {}, // stepId -> { value, text?, ack }
  revealed: 0, // how many transcript messages are visible
  multiDraft: [],
  textFor: null, // option id whose text field is open
  phase: 'chat', // chat | building | plan | device
  buildStep: 0,
  device: { status: 'idle', stream: null }, // idle | asking | ok | denied | skipped
  returning: false,
};
let revealTimer = null;

const currentIndex = () => STEPS.findIndex((s) => !state.answers[s.id]);
const isChatDone = () => currentIndex() === -1;

/** The full transcript implied by the answers so far (deterministic, so language switches re-render it). */
function transcript() {
  const out = [];
  const ans = state.answers;
  for (const step of STEPS) {
    const a = ans[step.id];
    if (a?.skipped) continue;
    step.ask(ans).forEach((text) => out.push({ from: 'coach', text }));
    if (!a) break;
    out.push({ from: 'me', label: () => answerLabel(step, a, ans) });
    const reaction = step.react?.(a);
    out.push({ from: 'coach', text: reaction || ACKS[a.ack] });
  }
  if (isChatDone()) {
    out.push({
      from: 'coach',
      text: { en: "Here's my promise: after every rep I'll show you the one thing to fix first — and the exact moment it happened.", zh: '我答應你：每練完一次，我都會告訴你最該先改的一件事，還有它發生的那一刻。' },
    });
  }
  return out;
}

/* ---------- rendering ---------- */
const coachAvatar = () =>
  `<span class="mt-1 h-11 w-11 shrink-0 overflow-hidden rounded-[14px] border-detail border-outline shadow-hard-sm" aria-hidden="true">${avatarSVG(2, 'smiling')}</span>`;

function bubble(m, isNew, follows) {
  const anim = isNew && !reduceMotion ? 'pop-in' : '';
  if (m.from === 'coach') {
    return `
      <li class="flex items-start gap-3 ${follows ? '!mt-2' : ''} ${anim}">
        ${follows ? '<span class="w-11 shrink-0" aria-hidden="true"></span>' : coachAvatar()}
        <p class="bubble-coach"><span class="sr-only">${COACH}: </span>${esc(L(m.text))}</p>
      </li>`;
  }
  return `
    <li class="flex justify-end ${anim}">
      <p class="bubble-me"><span class="sr-only">${esc(t('ob_you'))}: </span>${esc(m.label())}</p>
    </li>`;
}

const typing = (follows) => `
  <li class="flex items-start gap-3 ${follows ? '!mt-2' : ''}" aria-hidden="true">
    ${follows ? '<span class="w-11 shrink-0"></span>' : coachAvatar()}
    <p class="bubble-coach typing"><span></span><span></span><span></span></p>
  </li>`;

let paintedCount = 0;
function renderChat() {
  if (state.returning) {
    $('chat').innerHTML = '';
    return;
  }
  const msgs = transcript();
  const shown = msgs.slice(0, state.revealed);
  const follows = (i) => i > 0 && msgs[i - 1].from === 'coach';
  $('chat').innerHTML =
    shown.map((m, i) => bubble(m, i >= paintedCount, m.from === 'coach' && follows(i))).join('') +
    (state.revealed < msgs.length ? typing(follows(state.revealed)) : '');
  paintedCount = shown.length;
}

function renderProgress() {
  const done = STEPS.filter((s) => state.answers[s.id]).length;
  const extra = { chat: 0, building: 0.5, plan: 1, device: 1.5 }[state.phase];
  const pct = state.phase === 'done' ? 100 : Math.round(((done + extra) / (STEPS.length + 2.5)) * 100);
  $('progress-fill').style.width = `${pct}%`;
  $('progress').setAttribute('aria-valuenow', String(pct));
  $('btn-undo').disabled = done === 0 || state.phase === 'device' || state.returning;
  $('btn-undo').hidden = state.phase === 'done';
  $('skip-link').hidden = state.phase === 'done';
}

function optionButton(o, { pressed = false, multi = false } = {}) {
  return `
    <button type="button" class="option w-full text-left" data-opt="${esc(o.id)}" ${multi ? `aria-pressed="${pressed}"` : ''}
      style="${pressed ? 'background:var(--dp-color-selection);box-shadow:4px 4px 0 0 var(--dp-color-accent)' : ''}">
      ${o.icon ? `<span class="tile-icon h-9 w-9 ${pressed ? 'bg-accent text-white' : 'bg-selection'}">${icon(o.icon, 'h-4 w-4')}</span>` : ''}
      <span class="min-w-0 flex-1">${esc(L(o.label))}</span>
      ${multi ? `<span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-[7px] border-detail border-outline ${pressed ? 'bg-accent text-white' : 'bg-panel'}">${pressed ? icon('check', 'h-3.5 w-3.5') : ''}</span>` : ''}
    </button>`;
}

function renderReply() {
  const el = $('reply');
  const idx = currentIndex();
  const ready = state.revealed >= transcript().length;
  if (idx === -1 || !ready || state.phase !== 'chat') {
    el.innerHTML = '';
    return;
  }
  const step = STEPS[idx];
  const opts = step.options(state.answers);
  if (state.textFor) {
    const o = opts.find((x) => x.id === state.textFor);
    el.innerHTML = `
      <form id="text-form" class="flex flex-col gap-3 sm:flex-row" novalidate>
        <label for="free-text" class="sr-only">${esc(L(o.label))}</label>
        <input id="free-text" class="field flex-1" maxlength="80" autocomplete="off" placeholder="${esc(L(o.text))}" />
        <div class="flex gap-3">
          <button type="button" id="text-cancel" class="btn btn-secondary">${esc(t('common_back'))}</button>
          <button type="submit" class="btn btn-primary">${esc(t('ob_send'))}${icon('send', 'h-4 w-4')}</button>
        </div>
      </form>`;
    $('free-text').focus();
    return;
  }
  const grid = opts.length > 3 ? 'sm:grid-cols-2' : '';
  if (step.multi) {
    el.innerHTML = `
      <div class="grid gap-3 ${grid}" role="group" aria-label="${esc(L(step.ask(state.answers).at(-1)))}">
        ${opts.map((o) => optionButton(o, { pressed: state.multiDraft.includes(o.id), multi: true })).join('')}
      </div>
      <div class="mt-5 flex justify-end">
        <button type="button" id="multi-done" class="btn btn-primary" ${state.multiDraft.length ? '' : 'disabled'}>
          ${esc(t('common_next'))}${icon('arrow-right', 'h-5 w-5')}
        </button>
      </div>`;
    return;
  }
  el.innerHTML = `<div class="grid gap-3 ${grid}">${opts.map((o) => optionButton(o)).join('')}</div>`;
}

/* --- after the chat: building -> plan -> device --- */
function buildItems() {
  const ans = state.answers;
  const v = venueOf(ans);
  return [
    { en: `Building the room: ${v.label.en}`, zh: `搭建練習場地：${v.label.zh}` },
    { en: 'Choosing your warm-up question', zh: '挑選暖身題' },
    { en: 'Picking your first focus', zh: '決定第一個練習重點' },
  ];
}

function renderBuilding() {
  return `
    <div class="panel p-6 md:p-8">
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

function venueOf(ans) {
  return venueById(configFor(ans).venue);
}

function planRows() {
  const ans = state.answers;
  const room = () => answerLabel(STEPS[1], ans.room, ans);
  const moment =
    ans.moment.value === CUSTOM
      ? ans.moment.text
      : ans.moment.value === 'interview'
        ? room()
        : answerLabel(STEPS[0], ans.moment, ans);
  return [
    ['target', t('ob_planMoment'), `${moment} · ${answerLabel(STEPS[3], ans.language, ans)}`],
    ['door-open', t('ob_planRoom'), `${L(venueOf(ans).label)} · ${L(venueOf(ans).size)}`],
    ['calendar', t('ob_planWhen'), answerLabel(STEPS[2], ans.when, ans)],
    ['crosshair', t('ob_planFocus'), L(focusFor(ans))],
    ['repeat', t('ob_planCadence'), L(CADENCE[ans.when.value])],
    ['eye', t('ob_planWatch'), t('ob_planWatchValue')],
  ];
}

function renderPlan() {
  const ans = state.answers;
  return `
    <div class="book px-5 pb-7 pt-11 md:px-8 md:pb-8">
      <span class="book-tab bg-mint">${icon('sparkles', 'h-4 w-4')}<span>${esc(t('ob_planTab'))}</span></span>
      ${state.returning ? `<p class="mb-2 text-label font-semibold text-accent">${esc(t('ob_welcomeBack'))}</p>` : ''}
      <h2 id="plan-title" class="heading" tabindex="-1">${esc(t('ob_planTitle'))}</h2>
      <dl class="mt-6 grid gap-3 sm:grid-cols-2">
        ${planRows()
          .map(
            ([ic, label, value]) => `
          <div class="flex items-start gap-3 rounded-corner border-detail border-outline bg-panel p-4">
            <span class="tile-icon h-9 w-9 bg-selection">${icon(ic, 'h-4 w-4')}</span>
            <div class="min-w-0"><dt class="text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${esc(label)}</dt><dd class="mt-0.5 font-semibold">${esc(value)}</dd></div>
          </div>`,
          )
          .join('')}
      </dl>

      <div class="mt-6 rounded-corner border-detail border-dashed border-outline bg-selection p-4">
        <p class="text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${esc(t('ob_warmupLabel'))}</p>
        <p class="mt-1 font-display text-lg font-bold">“${esc(L(warmupFor(ans)))}”</p>
        <p class="mt-1 text-meta text-ink/75">${esc(t('ob_warmupNote'))}</p>
      </div>

      <div class="mt-8 flex flex-col items-center gap-3 text-center">
        <button type="button" id="hold-btn" class="btn btn-primary btn-lg hold-btn" style="--p:0" aria-describedby="hold-help">
          ${icon('hand', 'h-5 w-5')}<span>${esc(t('ob_hold'))}</span>
        </button>
        <p id="hold-help" class="text-meta text-ink/75">${esc(t('ob_holdHelp'))}</p>
      </div>

      <div class="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t-2 border-dashed border-rule pt-5">
        <button type="button" id="btn-restart" class="link-back">${icon('rotate-ccw', 'h-4 w-4')}<span>${esc(t('ob_restart'))}</span></button>
        <a href="setup.html" id="btn-finetune" class="link-back">${icon('sliders-horizontal', 'h-4 w-4')}<span>${esc(t('ob_finetune'))}</span></a>
      </div>
    </div>`;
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

/* End of onboarding: what we learned, the first rep, and the way into the product. */
function renderDone() {
  const ans = state.answers;
  const last = getHistory()[0];
  const have = ans?.moment && ans?.when;
  const moment = have
    ? ans.moment.value === CUSTOM
      ? ans.moment.text
      : ans.moment.value === 'interview'
        ? answerLabel(STEPS[1], ans.room, ans)
        : `${answerLabel(STEPS[0], ans.moment, ans)} · ${L(venueOf(ans).label)}`
    : '';
  const check = (ic, label, value) => `
    <li class="flex items-start gap-3 rounded-corner border-detail border-outline bg-panel p-4">
      <span class="tile-icon h-9 w-9 shrink-0 bg-mint">${icon('check', 'h-4 w-4')}</span>
      <div class="min-w-0">
        <p class="flex items-center gap-1.5 text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${icon(ic, 'h-3.5 w-3.5')}${esc(label)}</p>
        <p class="mt-0.5 font-semibold">${esc(value)}</p>
      </div>
    </li>`;
  const rep = last
    ? t('ob_doneRepValue').replace('{eye}', last.eyePct).replace('{notes}', last.notesPct)
    : t('ob_doneRepNone');
  const fix = last?.fix ? (getLang() === 'en' ? last.fix.titleEn : last.fix.title) : L(ans?.worries ? focusFor(ans) : FOCUS.unsure);
  return `
    <div class="book px-5 pb-8 pt-11 md:px-9 md:pb-9">
      <span class="book-tab bg-mint">${icon('flag', 'h-4 w-4')}<span>${esc(t('ob_doneTab'))}</span></span>
      <h1 id="done-title" class="heading" tabindex="-1">${esc(t('ob_doneTitle'))}</h1>
      <p class="mt-2 leading-relaxed text-ink/85">${esc(t('ob_doneLead'))}</p>
      <ol class="mt-6 grid gap-3">
        ${have ? check('target', t('ob_doneNeed'), `${moment} · ${answerLabel(STEPS[2], ans.when, ans)}`) : ''}
        ${check('video', t('ob_doneRep'), rep)}
        ${check('crosshair', t('ob_doneFix'), fix)}
      </ol>
      <div class="mt-7 rounded-corner border-detail border-dashed border-outline bg-selection p-4">
        <p class="font-display text-lg font-bold">${esc(t('ob_doneNextTitle'))}</p>
        <p class="mt-1 text-meta leading-relaxed text-ink/80">${esc(t('ob_doneNextBody'))}</p>
      </div>
      <div class="mt-7 flex flex-wrap items-center justify-center gap-4">
        <a href="practice.html" id="btn-hub" class="btn btn-primary btn-lg">${icon('layout-grid', 'h-5 w-5')}${esc(t('ob_doneCta'))}</a>
      </div>
    </div>`;
}

function renderStage() {
  const el = $('stage');
  if (state.phase === 'done') el.innerHTML = renderDone();
  else if (state.phase === 'building') el.innerHTML = renderBuilding();
  else if (state.phase === 'plan') el.innerHTML = renderPlan();
  else if (state.phase === 'device') el.innerHTML = renderDevice();
  else el.innerHTML = '';
  if (state.phase === 'device' && state.device.stream) $('preview').srcObject = state.device.stream;
}

function render() {
  renderChat();
  renderReply();
  renderStage();
  renderProgress();
  refreshIcons();
}

/* ---------- flow ---------- */
function revealNext() {
  clearTimeout(revealTimer);
  const total = transcript().length;
  if (state.revealed >= total) {
    render();
    if (isChatDone() && state.phase === 'chat') startBuilding();
    else focusReply();
    return;
  }
  render();
  revealTimer = setTimeout(() => {
    state.revealed += 1;
    revealNext();
  }, TYPE_MS);
}

function focusReply() {
  const first = $('reply').querySelector('button, input');
  if (first && !$('free-text')) first.focus({ preventScroll: true });
  $('reply').scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });
}

function answer(stepId, value, text) {
  state.answers[stepId] = { value, text, ack: Math.floor(Math.random() * ACKS.length) };
  // A custom moment has no preset rooms to pick from, so that question is skipped.
  if (stepId === 'moment') {
    if (value === CUSTOM) state.answers.room = { value: 'none', skipped: true, ack: 0 };
    else delete state.answers.room;
  }
  state.multiDraft = [];
  state.textFor = null;
  state.revealed += 1; // the user's own bubble shows at once
  paintedCount = Math.min(paintedCount, state.revealed - 1);
  revealNext();
}

function undo() {
  clearTimeout(revealTimer);
  const answered = STEPS.filter((s) => state.answers[s.id] && !state.answers[s.id].skipped);
  const last = answered.at(-1);
  if (!last) return;
  delete state.answers[last.id];
  if (last.id === 'moment') delete state.answers.room;
  state.phase = 'chat';
  state.buildStep = 0;
  state.revealed = transcript().length;
  paintedCount = state.revealed;
  render();
  focusReply();
}

function startBuilding() {
  state.phase = 'building';
  state.buildStep = 0;
  const tick = () => {
    if (state.phase !== 'building') return;
    render();
    if (state.buildStep < 3) {
      state.buildStep += 1;
      setTimeout(tick, reduceMotion ? 150 : 550);
    } else {
      setTimeout(showPlan, reduceMotion ? 100 : 450);
    }
  };
  tick();
}

function showPlan() {
  state.phase = 'plan';
  saveProfile({ answers: state.answers, savedAt: Date.now() });
  saveConfig(configFor(state.answers));
  render();
  $('stage').scrollIntoView({ block: 'start', behavior: reduceMotion ? 'auto' : 'smooth' });
  $('plan-title')?.focus({ preventScroll: true });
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

function commit() {
  saveConfig(configFor(state.answers));
  state.phase = 'device';
  render();
  holdBy = null;
  $('device-title')?.focus({ preventScroll: true });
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
    render();
    startMeter(stream);
    startEyeDemo(stream);
  } catch {
    state.device = { status: 'denied', stream: null };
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
  saveConfig(configFor(state.answers));
  location.href = 'room.html';
}

function restart() {
  clearProfile();
  stopDevices();
  Object.assign(state, { answers: {}, revealed: 0, multiDraft: [], textFor: null, phase: 'chat', buildStep: 0, returning: false, device: { status: 'idle', stream: null } });
  paintedCount = 0;
  window.scrollTo(0, 0);
  revealNext();
}

/* ---------- events ---------- */
$('reply').addEventListener('click', (e) => {
  const step = STEPS[currentIndex()];
  if (!step) return;
  if (e.target.closest('#multi-done')) return answer(step.id, [...state.multiDraft]);
  if (e.target.closest('#text-cancel')) {
    state.textFor = null;
    render();
    return focusReply();
  }
  const b = e.target.closest('[data-opt]');
  if (!b) return;
  const id = b.dataset.opt;
  const opt = step.options(state.answers).find((o) => o.id === id);
  if (step.multi) {
    // "Not sure" stands on its own; picking it clears the others and vice versa.
    if (id === 'unsure') state.multiDraft = state.multiDraft.includes('unsure') ? [] : ['unsure'];
    else {
      const rest = state.multiDraft.filter((x) => x !== 'unsure');
      state.multiDraft = rest.includes(id) ? rest.filter((x) => x !== id) : [...rest, id];
    }
    render();
    $('reply').querySelector(`[data-opt="${id}"]`)?.focus();
    return;
  }
  if (opt.text) {
    state.textFor = id;
    return render();
  }
  answer(step.id, id);
});

$('reply').addEventListener('submit', (e) => {
  e.preventDefault();
  const value = $('free-text').value.trim();
  if (!value) return $('free-text').focus();
  answer(STEPS[currentIndex()].id, CUSTOM, value);
});

$('stage').addEventListener('click', (e) => {
  if (e.target.closest('#btn-restart')) return restart();
  if (e.target.closest('#btn-allow')) return allowDevices();
  if (e.target.closest('#btn-noCam')) {
    state.device.status = 'skipped';
    render();
    return $('btn-go')?.focus();
  }
  if (e.target.closest('#btn-go')) return go();
});
$('stage').addEventListener('pointerdown', (e) => {
  if (e.target.closest('#hold-btn')) {
    e.preventDefault();
    holdBegin('pointer');
  }
});
const endPointerHold = () => holdEnd('pointer');
['pointerup', 'pointercancel'].forEach((ev) => window.addEventListener(ev, endPointerHold));
$('stage').addEventListener('pointerleave', endPointerHold, true);
$('stage').addEventListener('keydown', (e) => {
  if (e.target.id === 'hold-btn' && (e.key === ' ' || e.key === 'Enter')) {
    e.preventDefault();
    if (!e.repeat) holdBegin('key');
  }
});
$('stage').addEventListener('keyup', (e) => {
  if (e.target.id === 'hold-btn' && (e.key === ' ' || e.key === 'Enter')) holdEnd('key');
});
$('stage').addEventListener('contextmenu', (e) => e.target.closest('#hold-btn') && e.preventDefault());
$('btn-undo').addEventListener('click', undo);
window.addEventListener('pagehide', stopDevices);

/* ---------- boot ---------- */
(function boot() {
  const saved = getProfile();
  // Back from the warm-up review: onboarding is complete.
  if (location.hash === '#done') {
    state.answers = saved?.answers || {};
    state.returning = true;
    state.phase = 'done';
    markOnboarded();
    return;
  }
  const valid = (ans) =>
    STEPS.every((st) => {
      const a = ans[st.id];
      if (!a) return false;
      if (a.skipped || a.value === CUSTOM) return true;
      const ids = st.options(ans).map((o) => o.id);
      return st.multi ? a.value.every((v) => ids.includes(v)) : ids.includes(a.value);
    });
  if (saved?.answers && valid(saved.answers)) {
    // Returning visitor: skip the questions and show the plan they already built.
    state.answers = saved.answers;
    state.returning = true;
    state.phase = 'plan';
    state.revealed = 0;
    saveConfig(configFor(state.answers));
  }
})();

bootPage(() => {
  renderChat();
  renderReply();
  renderStage();
  renderProgress();
});
if (state.phase === 'chat') revealNext();
if (state.phase === 'done') $('done-title')?.focus({ preventScroll: true });
