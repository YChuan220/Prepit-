// Today: the product's home. The main goal's countdown, the next rep, this week's progress
// and the last rep's "fix this first" with a link to that moment.
import { t, getLang } from './i18n.js';
import { getGoals, getPrimaryGoalId, setPrimaryGoalId, getHistory, isOnboarded } from './store.js';
import { sortGoals, primaryGoal, repsThisWeek, lastRep, repsFor, whenBucket } from './goals.js';
import { goalTitle, goalSituation, countdownText, fmtDate, promptText, startRep, L } from './app-common.js';
import { venueById } from './venues.js';
import { bootPage, esc, icon } from './ui.js';

const $ = (id) => document.getElementById(id);
const history = getHistory();

const goal = () => primaryGoal(getGoals(), getPrimaryGoalId());
const repLength = (g) => (whenBucket(g?.date) === 'week' ? 60 : 120);

function nextFocus(g) {
  const last = lastRep(history, g?.id);
  if (last?.fix) return { text: getLang() === 'en' ? last.fix.titleEn : last.fix.title, fromLast: true };
  return { text: t('today_focusFirst'), fromLast: false };
}

function renderGoalBar() {
  const goals = sortGoals(getGoals());
  const g = goal();
  if (!g) {
    $('goal-bar').innerHTML = '';
    return;
  }
  const chip = (x) => `
    <button type="button" data-goal="${x.id}" class="option !w-auto !px-3.5 !py-2" aria-pressed="${x.id === g.id}">
      <span>${esc(goalTitle(x))}</span><span class="text-meta font-medium text-ink/70">${esc(countdownText(x))}</span>
    </button>`;
  $('goal-bar').innerHTML = `
    <div class="flex flex-wrap items-center gap-2.5">
      ${goals.length > 1 ? goals.map(chip).join('') : ''}
      <a href="progress.html#new-goal" class="link-back">${icon('plus', 'h-4 w-4')}<span>${esc(t('goal_add'))}</span></a>
    </div>`;
}

function renderNext() {
  const g = goal();
  const el = $('next-rep');
  if (!g) {
    el.innerHTML = `
      <div class="app-card">
        <span class="tile-icon h-12 w-12 bg-pink">${icon('target', 'h-6 w-6')}</span>
        <h2 id="next-title" class="app-h1 mt-4">${esc(t('today_noGoalTitle'))}</h2>
        <p class="mt-2 max-w-xl text-ink/80">${esc(t('today_noGoalBody'))}</p>
        <div class="mt-6 flex flex-wrap gap-3">
          <a href="${isOnboarded() ? 'progress.html#new-goal' : 'onboarding.html'}" class="btn btn-primary">${esc(t(isOnboarded() ? 'goal_add' : 'today_noGoalCta'))}${icon('arrow-right', 'h-5 w-5')}</a>
          <a href="practice.html" class="btn btn-secondary">${esc(t('today_justPractice'))}</a>
        </div>
      </div>`;
    return;
  }
  const s = goalSituation(g);
  const v = venueById(s.venue);
  const secs = repLength(g);
  const focus = nextFocus(g);
  el.innerHTML = `
    <div class="app-card h-full">
      <p class="eyebrow">${esc(t('today_goal'))}</p>
      <div class="mt-1 flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <h2 id="next-title" class="app-h1">${esc(goalTitle(g))}</h2>
        <p class="sm:text-right"><span class="${g.date ? 'stat text-accent' : 'font-display text-xl font-bold text-ink/60'}">${esc(countdownText(g))}</span>
          ${g.date ? `<span class="mt-1 block text-meta font-semibold text-ink/70">${esc(fmtDate(g.date))}</span>` : ''}</p>
      </div>

      <div class="mt-6 rounded-corner border-detail border-outline bg-selection p-4 md:p-5">
        <p class="text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${esc(t('hub_next'))} · ${esc(L(v.label))} · ${secs / 60} ${esc(t('common_min'))}</p>
        <p class="mt-2 flex items-center gap-2 font-display text-xl font-bold">${icon('crosshair', 'h-5 w-5 shrink-0')}${esc(focus.text)}</p>
        <p class="mt-1 text-meta text-ink/75">${esc(t(focus.fromLast ? 'today_focusFromLast' : 'today_focusFromFirst'))}</p>
        <p class="mt-4 text-ink/85">“${esc(promptText(s, g))}”</p>
      </div>
      <button type="button" id="btn-next" class="btn btn-primary btn-lg mt-6 w-full sm:w-auto">${icon('play', 'h-5 w-5')}${esc(t('hub_nextStart'))}</button>
    </div>`;
}

function renderWeek() {
  const g = goal();
  const el = $('week');
  if (!g) {
    el.innerHTML = '';
    return;
  }
  const done = repsThisWeek(history, g.id);
  const target = g.weeklyTarget;
  const dots = Array.from({ length: target }, (_, i) =>
    `<span class="flex h-9 w-9 items-center justify-center rounded-full border-detail border-outline ${i < done ? 'bg-mint' : 'bg-panel'}">${i < done ? icon('check', 'h-4 w-4') : ''}</span>`,
  ).join('');
  el.innerHTML = `
    <div class="app-card">
      <div class="flex items-baseline justify-between gap-3">
        <h2 id="week-title" class="subheading">${esc(t('hub_week'))}</h2>
        <p class="text-meta font-bold tabular-nums">${esc(t('hub_weekOf').replace('{done}', done).replace('{goal}', target))}</p>
      </div>
      <div class="mt-4 flex flex-wrap gap-2" aria-hidden="true">${dots}</div>
      <p class="mt-3 text-meta text-ink/75">${esc(t(done >= target ? 'today_weekDone' : 'today_weekLeft').replace('{n}', Math.max(0, target - done)))}</p>
    </div>`;
}

function renderLast() {
  const g = goal();
  const el = $('last-rep');
  const last = g ? lastRep(history, g.id) : history[0];
  if (!last) {
    el.innerHTML = '';
    return;
  }
  const count = g ? repsFor(history, g.id).length : history.length;
  el.innerHTML = `
    <div class="app-card">
      <div class="flex items-baseline justify-between gap-3">
        <h2 id="last-title" class="subheading">${esc(t('today_lastRep'))}</h2>
        <a href="progress.html" class="text-meta font-semibold text-ink/70 underline-offset-4 hover:underline">${esc(t('today_allReps').replace('{n}', count))}</a>
      </div>
      ${last.fix ? `<p class="mt-3 text-meta font-bold uppercase tracking-[0.08em] text-ink/70">${esc(t('rv_fixTab'))}</p>
      <p class="mt-0.5 font-display text-lg font-bold">${esc(getLang() === 'en' ? last.fix.titleEn : last.fix.title)}</p>` : ''}
      <div class="mt-3 flex flex-wrap gap-2">
        <span class="chip">${icon('eye', 'h-3.5 w-3.5')}${last.eyePct}% ${esc(t('hub_eye'))}</span>
        <span class="chip">${icon('notebook-text', 'h-3.5 w-3.5')}${last.notesPct}% ${esc(t('hub_notes'))}</span>
      </div>
      <a href="review.html?id=${last.id}" class="btn btn-secondary mt-5">${icon('play', 'h-4 w-4')}${esc(t(last.hasRecording ? 'today_seeMoment' : 'today_seeReview'))}</a>
    </div>`;
}

document.addEventListener('click', (e) => {
  const pickGoal = e.target.closest('[data-goal]');
  if (pickGoal) {
    setPrimaryGoalId(pickGoal.dataset.goal);
    return render();
  }
  if (e.target.closest('#btn-next')) {
    const g = goal();
    startRep({ situation: goalSituation(g), seconds: repLength(g), goal: g, origin: 'today', planned: true });
  }
});

function render() {
  renderGoalBar();
  renderNext();
  renderWeek();
  renderLast();
  window.lucide?.createIcons({ attrs: { 'stroke-width': 2.25, 'aria-hidden': 'true' } });
}

bootPage(render);
