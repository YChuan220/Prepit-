// Progress: the goals you are preparing for (add one, pick the main one, archive) and every rep,
// each of which opens its review. Recordings are kept for the last few reps only.
import { t, getLang } from './i18n.js';
import { getGoals, upsertGoal, getPrimaryGoalId, setPrimaryGoalId, getHistory, KEEP_RECORDINGS } from './store.js';
import { sortGoals, primaryGoal, repsThisWeek, repsFor, makeGoal, suggestedWeekly, daysUntil } from './goals.js';
import { SITUATIONS, situationById } from './presets.js';
import { venueById } from './venues.js';
import { L, goalTitle, countdownText, fmtDate } from './app-common.js';
import { bootPage, esc, icon, fmtTime, refreshIcons } from './ui.js';

const $ = (id) => document.getElementById(id);
const history = getHistory();
let filter = 'all';
// The new-goal form's state while the dialog is open.
let draft = null;

function renderGoals() {
  const goals = sortGoals(getGoals());
  const main = primaryGoal(goals, getPrimaryGoalId());
  if (!goals.length) {
    $('goals').innerHTML = `<li class="rounded-corner border-detail border-dashed border-rule p-5 text-center text-meta text-ink/70 md:col-span-2">${esc(t('progress_noGoals'))}</li>`;
    return;
  }
  $('goals').innerHTML = goals
    .map((g) => {
      const isMain = g.id === main?.id;
      const done = repsThisWeek(history, g.id);
      const pct = Math.min(100, Math.round((done / g.weeklyTarget) * 100));
      return `
      <li class="app-card flex flex-col ${isMain ? '!bg-selection' : ''}">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            ${isMain ? `<p class="chip !bg-accent !text-white">${icon('star', 'h-3.5 w-3.5')}${esc(t('progress_main'))}</p>` : ''}
            <h3 class="mt-2 font-display text-xl font-bold">${esc(goalTitle(g))}</h3>
            <p class="mt-0.5 text-meta font-semibold text-ink/75">${esc(countdownText(g))}${g.date ? ` · ${esc(fmtDate(g.date))}` : ''}</p>
          </div>
          <p class="shrink-0 text-right"><span class="font-display text-3xl font-extrabold tabular-nums">${repsFor(history, g.id).length}</span><span class="block text-meta text-ink/70">${esc(t('progress_repsTotal'))}</span></p>
        </div>
        <p class="mt-4 flex justify-between text-meta font-bold"><span>${esc(t('hub_week'))}</span><span class="tabular-nums">${esc(t('hub_weekOf').replace('{done}', done).replace('{goal}', g.weeklyTarget))}</span></p>
        <div class="meter mt-2"><span class="${pct >= 100 ? 'bg-mint' : 'bg-amber'}" style="width:${pct}%"></span></div>
        <div class="mt-5 flex flex-wrap gap-x-4 gap-y-2">
          ${isMain ? '' : `<button type="button" class="link-back" data-main="${g.id}">${icon('star', 'h-4 w-4')}${esc(t('progress_makeMain'))}</button>`}
          <button type="button" class="link-back" data-archive="${g.id}">${icon('archive', 'h-4 w-4')}${esc(t('progress_archive'))}</button>
        </div>
      </li>`;
    })
    .join('');
}

function renderReps() {
  const goals = sortGoals(getGoals());
  const chips = [{ id: 'all', label: t('progress_all') }, ...goals.map((g) => ({ id: g.id, label: goalTitle(g) }))];
  $('rep-filter').innerHTML =
    chips.length > 2 ? chips.map((c) => `<button type="button" class="option !w-auto !px-3.5 !py-1.5" data-filter="${c.id}" aria-pressed="${filter === c.id}">${esc(c.label)}</button>`).join('') : '';
  const list = filter === 'all' ? history : history.filter((h) => h.goalId === filter);
  if (!list.length) {
    $('reps').innerHTML = `<li class="rounded-corner border-detail border-dashed border-rule p-5 text-center text-meta text-ink/70">${esc(t('hub_historyEmpty'))}</li>`;
    return;
  }
  const withVideo = new Set(history.filter((h) => h.hasRecording).slice(0, KEEP_RECORDINGS).map((h) => h.id));
  const day = (ms) => new Date(ms).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'zh-TW', { month: 'short', day: 'numeric' });
  $('reps').innerHTML = list
    .map((h) => {
      const s = situationById(h.situation);
      const v = venueById(h.venue);
      return `
      <li>
        <a href="review.html?id=${h.id}" class="option w-full flex-col !items-stretch gap-3 text-left md:flex-row md:!items-center">
          <span class="flex min-w-0 flex-1 items-center gap-3">
            <span class="tile-icon h-10 w-10 shrink-0 bg-mint">${icon(v.icon, 'h-5 w-5')}</span>
            <span class="min-w-0">
              <span class="block">${esc(s ? L(s.label) : L(v.label))} <span class="font-normal text-ink/70">· ${day(h.at)} · ${fmtTime(h.seconds || 0)}</span></span>
              ${h.fix ? `<span class="mt-0.5 block text-meta font-medium text-ink/80">${icon('crosshair', 'mr-1 inline h-3.5 w-3.5')}${esc(getLang() === 'en' ? h.fix.titleEn : h.fix.title)}</span>` : ''}
            </span>
          </span>
          <span class="flex flex-wrap items-center gap-2">
            <span class="chip">${icon('eye', 'h-3.5 w-3.5')}${h.eyePct}% ${esc(t('hub_eye'))}</span>
            <span class="chip">${icon('notebook-text', 'h-3.5 w-3.5')}${h.notesPct}% ${esc(t('hub_notes'))}</span>
            ${withVideo.has(h.id) ? `<span class="chip !bg-selection">${icon('video', 'h-3.5 w-3.5')}${esc(t('progress_video'))}</span>` : ''}
            ${icon('chevron-right', 'h-5 w-5 text-ink/60')}
          </span>
        </a>
      </li>`;
    })
    .join('');
}

/* ---------- new goal ---------- */
function openGoalDialog() {
  const main = primaryGoal(getGoals(), getPrimaryGoalId());
  // makeMain: null = automatic (yes when there is no main goal or the new date comes first), true/false once the user ticks it.
  draft = { kind: 'interview', situation: null, date: '', weekly: null, language: main?.language || (getLang() === 'zh' ? 'zh' : 'en'), makeMain: null };
  renderGoalForm();
  $('goal-dialog').showModal();
  $('goal-form').querySelector('[data-kind]')?.focus();
}

/** Should the new goal become the main one? The user's tick wins; otherwise only if it comes before the current main goal. */
function autoMain() {
  if (draft.makeMain != null) return draft.makeMain;
  const main = primaryGoal(getGoals(), getPrimaryGoalId());
  if (!main) return true;
  const mine = daysUntil(draft.date || null);
  const theirs = daysUntil(main.date);
  return mine != null && mine >= 0 && (theirs == null || theirs < 0 || mine < theirs);
}

function renderGoalForm() {
  const d = draft;
  const weekly = d.weekly ?? suggestedWeekly(d.date || null);
  const chip = (attr, value, label, on) =>
    `<button type="button" class="option !w-auto !px-3.5 !py-2" ${attr}="${value}" aria-pressed="${on}">${esc(label)}</button>`;
  const today = new Date();
  const min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  $('goal-form').innerHTML = `
    <h2 id="goal-dialog-title" class="font-display text-2xl font-extrabold">${esc(t('goal_newTitle'))}</h2>
    <fieldset class="mt-6">
      <legend class="mb-2 text-label font-bold">${esc(t('goal_kind'))}</legend>
      <div class="flex flex-wrap gap-2">
        ${chip('data-kind', 'interview', t('hub_interviews'), d.kind === 'interview')}
        ${chip('data-kind', 'presentation', t('hub_presentations'), d.kind === 'presentation')}
      </div>
    </fieldset>
    <fieldset class="mt-5">
      <legend class="mb-2 text-label font-bold">${esc(t(d.kind === 'interview' ? 'goal_round' : 'goal_room'))}</legend>
      <div class="flex flex-wrap gap-2">
        ${SITUATIONS.filter((s) => s.kind === d.kind).map((s) => chip('data-sit', s.id, L(s.label), d.situation === s.id)).join('')}
      </div>
    </fieldset>
    <div class="mt-5 grid gap-5 sm:grid-cols-2">
      <label class="block">
        <span class="mb-2 block text-label font-bold">${esc(t('goal_date'))}</span>
        <input type="date" id="goal-date" class="field" min="${min}" value="${esc(d.date)}" />
        <span class="mt-1 block text-meta text-ink/70">${esc(t('goal_dateHint'))}</span>
      </label>
      <fieldset>
        <legend class="mb-2 text-label font-bold">${esc(t('goal_weekly'))}</legend>
        <div class="flex flex-wrap gap-2">${[1, 2, 3, 5, 7].map((n) => chip('data-weekly', n, String(n), weekly === n)).join('')}</div>
        <span class="mt-1 block text-meta text-ink/70">${esc(t('goal_weeklyHint').replace('{n}', suggestedWeekly(d.date || null)))}</span>
      </fieldset>
    </div>
    <fieldset class="mt-5">
      <legend class="mb-2 text-label font-bold">${esc(t('goal_language'))}</legend>
      <div class="flex flex-wrap gap-2">${chip('data-lang', 'en', 'English', d.language === 'en')}${chip('data-lang', 'zh', '中文', d.language === 'zh')}</div>
    </fieldset>
    <label class="mt-5 flex items-center gap-2 text-label font-semibold">
      <input type="checkbox" id="goal-main" class="h-5 w-5 accent-[var(--dp-color-accent)]" ${autoMain() ? 'checked' : ''} />${esc(t('goal_makeMain'))}
    </label>
    <div class="mt-7 flex flex-wrap items-center justify-end gap-3">
      <button type="button" id="goal-cancel" class="link-back">${esc(t('hub_cancel'))}</button>
      <button type="submit" class="btn btn-primary" ${d.situation ? '' : 'disabled'}>${esc(t('goal_save'))}${icon('check', 'h-5 w-5')}</button>
    </div>`;
  refreshIcons();
}

$('goal-form').addEventListener('click', (e) => {
  const b = e.target.closest('[data-kind],[data-sit],[data-weekly],[data-lang]');
  if (e.target.closest('#goal-cancel')) return $('goal-dialog').close();
  if (!b) return;
  if (b.dataset.kind) {
    if (draft.kind !== b.dataset.kind) draft.situation = null;
    draft.kind = b.dataset.kind;
  }
  if (b.dataset.sit) draft.situation = b.dataset.sit;
  if (b.dataset.weekly) draft.weekly = Number(b.dataset.weekly);
  if (b.dataset.lang) draft.language = b.dataset.lang;
  const sel = [...b.attributes].find((a) => a.name.startsWith('data-'));
  renderGoalForm();
  $('goal-form').querySelector(`[${sel.name}="${sel.value}"]`)?.focus();
});
$('goal-form').addEventListener('change', (e) => {
  if (e.target.id === 'goal-date') {
    draft.date = e.target.value;
    renderGoalForm();
    $('goal-date').focus();
  }
  if (e.target.id === 'goal-main') draft.makeMain = e.target.checked;
});
$('goal-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!draft.situation) return;
  const g = makeGoal({ situation: draft.situation, language: draft.language, date: draft.date || null, weeklyTarget: draft.weekly ?? undefined });
  upsertGoal(g);
  if (autoMain() || getGoals().length === 1) setPrimaryGoalId(g.id);
  $('goal-dialog').close();
  render();
});
$('goal-dialog').addEventListener('click', (e) => {
  if (e.target === $('goal-dialog')) $('goal-dialog').close();
});

document.addEventListener('click', (e) => {
  if (e.target.closest('#btn-new-goal')) return openGoalDialog();
  const main = e.target.closest('[data-main]');
  if (main) {
    setPrimaryGoalId(main.dataset.main);
    return render();
  }
  const arch = e.target.closest('[data-archive]');
  if (arch) {
    const g = getGoals().find((x) => x.id === arch.dataset.archive);
    if (g && window.confirm(t('progress_archiveConfirm').replace('{goal}', goalTitle(g)))) {
      upsertGoal({ ...g, archived: true });
      if (getPrimaryGoalId() === g.id) setPrimaryGoalId(null);
      render();
    }
    return;
  }
  const f = e.target.closest('[data-filter]');
  if (f) {
    filter = f.dataset.filter;
    renderReps();
    refreshIcons();
  }
});

function render() {
  renderGoals();
  renderReps();
  refreshIcons();
}

bootPage(() => {
  render();
  if ($('goal-dialog').open) renderGoalForm();
});
if (location.hash === '#new-goal') {
  window.history.replaceState(null, '', location.pathname); // a reload should not reopen the dialog
  openGoalDialog();
}
