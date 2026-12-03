// Practice hub: the product's home after onboarding.
// Next rep (from the plan and the last thing to fix), the plan with this week's progress,
// every situation the product offers, and recent reps.
import { t, getLang } from './i18n.js';
import { defaultConfig, CUSTOM } from './data.js';
import { saveConfig, getProfile, getHistory } from './store.js';
import { SITUATIONS, situationById, configForSituation, promptFor, FOCUS, CADENCE, WEEKLY_GOAL } from './presets.js';
import { venueById } from './venues.js';
import { bootPage, esc, icon, fmtTime, refreshIcons } from './ui.js';
import { log } from './study.js';

const $ = (id) => document.getElementById(id);
const L = (pair) => (pair ? (getLang() === 'en' ? pair.en : pair.zh) : '');
const profile = getProfile();
const ans = profile?.answers || null;
const history = getHistory();
let chosen = null; // situation picked in the dialog
let length = 120;

/* ---------- the plan ---------- */
function planSituation() {
  if (!ans?.moment) return situationById('classroom');
  if (ans.moment.value === CUSTOM) return situationById('meeting');
  return situationById(ans.room?.value) || situationById('classroom');
}
function practiceLanguage() {
  return ans?.language?.value || (getLang() === 'zh' ? 'zh' : 'en');
}
function weekCount() {
  const since = Date.now() - 7 * 864e5;
  return history.filter((h) => h.at >= since).length;
}

function nextFocus() {
  const last = history[0];
  if (last?.fix) return getLang() === 'en' ? last.fix.titleEn : last.fix.title;
  const w = ans?.worries?.value || [];
  return L(w.length && !w.includes('unsure') ? FOCUS[w[0]] : FOCUS.unsure);
}

function promptText(s, idx) {
  const p = promptFor(s, idx);
  const lang = practiceLanguage();
  return lang === 'zh' ? p.zh : lang === 'en' ? p.en : L(p);
}

/** Save the config for a situation and walk into the room. */
function enter(s, seconds, toSetup = false, planned = false) {
  log('hub_start', { planned, situation: s.id, seconds });
  const lang = practiceLanguage();
  saveConfig({
    ...defaultConfig,
    ...configForSituation(s, getLang()),
    origin: 'hub',
    situation: s.id,
    practiceLanguage: lang,
    customLanguage: lang === CUSTOM ? ans?.language?.text || '' : '',
    mode: 'skill',
    challengeId: null,
    timeLimit: seconds,
    timeCustom: false,
    keyMessages: promptText(s, history.length),
  });
  location.href = toSetup ? 'setup.html' : 'room.html';
}

/* ---------- rendering ---------- */
function renderNext() {
  const s = planSituation();
  const v = venueById(s.venue);
  const secs = ans?.when?.value === 'week' ? 60 : 120;
  $('next-rep').innerHTML = `
    <div class="book h-full px-5 pb-7 pt-11 md:px-8">
      <span class="book-tab bg-amber">${icon('play', 'h-4 w-4')}<span>${esc(t('hub_next'))}</span></span>
      <h2 id="next-title" class="heading">${esc(L(s.label))}</h2>
      <p class="mt-1 flex items-center gap-2 text-meta font-semibold text-ink/75">${icon(v.icon, 'h-4 w-4')}${esc(L(v.label))} · ${esc(L(v.size))} · ${secs / 60} ${esc(t('common_min'))}</p>
      <div class="mt-5 rounded-corner border-detail border-dashed border-outline bg-selection p-4">
        <p class="text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${esc(t('hub_nextFocus'))}</p>
        <p class="mt-0.5 font-display text-lg font-bold">${esc(nextFocus())}</p>
        <p class="mt-2 text-meta text-ink/80">“${esc(promptText(s, history.length))}”</p>
      </div>
      <button type="button" id="btn-next" data-secs="${secs}" class="btn btn-primary btn-lg mt-6">${icon('play', 'h-5 w-5')}${esc(t('hub_nextStart'))}</button>
    </div>`;
}

function renderPlan() {
  const el = $('plan');
  if (!ans?.moment) {
    el.innerHTML = `
      <div class="panel flex h-full flex-col justify-between p-6 md:p-7">
        <div>
          <span class="tile-icon h-12 w-12 bg-pink">${icon('message-circle', 'h-6 w-6')}</span>
          <h2 id="plan-title" class="subheading mt-4">${esc(t('hub_noPlanTitle'))}</h2>
          <p class="mt-1 text-ink/80">${esc(t('hub_noPlanBody'))}</p>
        </div>
        <a href="onboarding.html" class="btn btn-secondary mt-6 self-start">${esc(t('hub_noPlanCta'))}${icon('arrow-right', 'h-5 w-5')}</a>
      </div>`;
    return;
  }
  const when = ans.when?.value || 'unknown';
  const goal = WEEKLY_GOAL[when];
  const done = weekCount();
  const pct = Math.min(100, Math.round((done / goal) * 100));
  const moment = ans.moment.value === CUSTOM ? ans.moment.text : L(planSituation().label);
  const row = (ic, label, value) => `
    <div class="flex items-start gap-3">
      <span class="tile-icon h-8 w-8 shrink-0 bg-selection">${icon(ic, 'h-4 w-4')}</span>
      <div class="min-w-0"><p class="text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${esc(label)}</p><p class="font-semibold">${esc(value)}</p></div>
    </div>`;
  const whenLabel = { week: { en: 'This week', zh: '這週' }, month: { en: 'In 2–4 weeks', zh: '2 到 4 週後' }, later: { en: 'More than a month away', zh: '一個月以後' }, unknown: { en: 'No date yet', zh: '還沒確定' } }[when];
  el.innerHTML = `
    <div class="panel h-full p-6 md:p-7">
      <div class="flex items-start justify-between gap-3">
        <h2 id="plan-title" class="subheading">${esc(t('hub_plan'))}</h2>
        <a href="onboarding.html" id="btn-edit-plan" class="link-back text-meta">${icon('pencil', 'h-3.5 w-3.5')}${esc(t('hub_planEdit'))}</a>
      </div>
      <div class="mt-4 grid gap-3">
        ${row('target', t('ob_planMoment'), moment)}
        ${row('calendar', t('ob_planWhen'), L(whenLabel))}
        ${row('repeat', t('ob_planCadence'), L(CADENCE[when]))}
      </div>
      <div class="mt-5">
        <p class="flex justify-between text-meta font-bold"><span>${esc(t('hub_week'))}</span><span class="tabular-nums">${esc(t('hub_weekOf').replace('{done}', done).replace('{goal}', goal))}</span></p>
        <div class="meter mt-2"><span class="${pct >= 100 ? 'bg-mint' : 'bg-amber'}" style="width:${pct}%"></span></div>
      </div>
    </div>`;
}

function tile(s) {
  const v = venueById(s.venue);
  return `
    <li>
      <button type="button" class="option h-full w-full !items-start text-left" data-situation="${s.id}">
        <span class="tile-icon h-10 w-10 shrink-0 bg-selection">${icon(s.icon, 'h-5 w-5')}</span>
        <span class="min-w-0">
          <span class="block">${esc(L(s.label))}</span>
          <span class="mt-1 block text-meta font-medium text-ink/70">${esc(L(s.kind === 'interview' ? v.label : v.size))}</span>
        </span>
      </button>
    </li>`;
}

function renderSituations() {
  $('interviews').innerHTML = SITUATIONS.filter((s) => s.kind === 'interview').map(tile).join('');
  $('presentations').innerHTML = SITUATIONS.filter((s) => s.kind === 'presentation').map(tile).join('');
}

function renderHistory() {
  const el = $('history');
  if (!history.length) {
    el.innerHTML = `<li class="rounded-corner border-detail border-dashed border-rule p-5 text-center text-meta text-ink/70">${esc(t('hub_historyEmpty'))}</li>`;
    return;
  }
  const fmtDate = (ms) => new Date(ms).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'zh-TW', { month: 'short', day: 'numeric' });
  el.innerHTML = history
    .slice(0, 8)
    .map((h) => {
      const v = venueById(h.venue);
      const s = situationById(h.situation);
      const tags = [
        `<span class="chip">${icon('eye', 'h-3.5 w-3.5')}${h.eyePct}% ${esc(t('hub_eye'))}</span>`,
        `<span class="chip">${icon('notebook-text', 'h-3.5 w-3.5')}${h.notesPct}% ${esc(t('hub_notes'))}</span>`,
        h.endedByRoom ? `<span class="chip !bg-pink">${esc(t('hub_ended'))}</span>` : '',
        h.left ? `<span class="chip !bg-amber">${esc(t('hub_left').replace('{n}', h.left))}</span>` : '',
      ].join('');
      return `
      <li class="flex flex-col gap-3 rounded-corner border-detail border-outline bg-panel p-4 md:flex-row md:items-center">
        <span class="tile-icon h-10 w-10 shrink-0 bg-mint">${icon(v.icon, 'h-5 w-5')}</span>
        <div class="min-w-0 flex-1">
          <p class="font-semibold">${esc(s ? L(s.label) : L(v.label))} <span class="font-normal text-ink/70">· ${fmtDate(h.at)} · ${fmtTime(h.seconds || 0)}</span></p>
          ${h.fix ? `<p class="mt-0.5 text-meta text-ink/80">${icon('crosshair', 'mr-1 inline h-3.5 w-3.5')}${esc(getLang() === 'en' ? h.fix.titleEn : h.fix.title)}</p>` : ''}
        </div>
        <div class="flex flex-wrap gap-2">${tags}</div>
      </li>`;
    })
    .join('');
}

function renderDialog() {
  if (!chosen) return;
  const v = venueById(chosen.venue);
  const opt = (secs) => `
    <label class="option">
      <input type="radio" class="sr-only" name="length" value="${secs}" ${length === secs ? 'checked' : ''} />
      <span>${secs / 60} ${esc(t('common_min'))}</span>
      <span class="check-mark" aria-hidden="true">${icon('check', 'h-3.5 w-3.5')}</span>
    </label>`;
  $('start-form').innerHTML = `
    <div class="flex items-start gap-4">
      <span class="tile-icon h-12 w-12 shrink-0 bg-amber">${icon(chosen.icon, 'h-6 w-6')}</span>
      <div class="min-w-0">
        <h2 id="start-title" class="font-display text-2xl font-extrabold">${esc(L(chosen.label))}</h2>
        <p class="mt-1 text-meta font-semibold text-ink/75">${esc(L(v.label))} · ${esc(L(v.size))}</p>
      </div>
    </div>
    <fieldset class="mt-6">
      <legend class="mb-3 text-label font-bold">${esc(t('hub_length'))}</legend>
      <div class="grid grid-cols-3 gap-3">${[60, 180, 300].map(opt).join('')}</div>
    </fieldset>
    <p class="mt-5 rounded-corner border-detail border-dashed border-outline bg-selection p-3 text-meta">“${esc(promptText(chosen, history.length))}”</p>
    <div class="mt-7 flex flex-wrap items-center justify-end gap-3">
      <button type="button" id="btn-cancel" class="link-back">${esc(t('hub_cancel'))}</button>
      <button type="button" id="btn-setup" class="btn btn-secondary">${icon('file-up', 'h-5 w-5')}${esc(t('hub_addSlides'))}</button>
      <button type="button" id="btn-go" class="btn btn-primary">${esc(t('hub_go'))}${icon('arrow-right', 'h-5 w-5')}</button>
    </div>`;
  refreshIcons();
}

/* ---------- events ---------- */
document.addEventListener('click', (e) => {
  const next = e.target.closest('#btn-next');
  if (next) return enter(planSituation(), Number(next.dataset.secs), false, true);
  const tileBtn = e.target.closest('[data-situation]');
  if (tileBtn) {
    chosen = situationById(tileBtn.dataset.situation);
    length = chosen.kind === 'interview' ? 180 : 180;
    renderDialog();
    $('start-dialog').showModal();
    $('btn-go').focus();
    return;
  }
  if (e.target.closest('#btn-cancel')) return $('start-dialog').close();
  if (e.target.closest('#btn-go')) return enter(chosen, length);
  if (e.target.closest('#btn-setup')) return enter(chosen, length, true);
});
document.addEventListener('change', (e) => {
  if (e.target.name === 'length') length = Number(e.target.value);
});
$('start-dialog').addEventListener('click', (e) => {
  if (e.target === $('start-dialog')) $('start-dialog').close(); // click on the backdrop
});

bootPage(() => {
  renderNext();
  renderPlan();
  renderSituations();
  renderHistory();
  if ($('start-dialog').open) renderDialog();
});
