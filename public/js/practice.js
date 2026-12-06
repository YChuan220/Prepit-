// Practice: every interview round and every room size. Pick one, choose a length, walk in
// (or add slides first). Reps count toward the main goal.
import { t } from './i18n.js';
import { getGoals, getPrimaryGoalId } from './store.js';
import { primaryGoal } from './goals.js';
import { SITUATIONS, situationById } from './presets.js';
import { venueById } from './venues.js';
import { L, goalTitle, goalSituation, promptText, startRep } from './app-common.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';

const $ = (id) => document.getElementById(id);
const goal = primaryGoal(getGoals(), getPrimaryGoalId());
let chosen = null;
/** A rep counts toward the main goal only when it is the same type (custom goals take any rep). */
const linkedGoal = (s) => (goal && (goal.customLabel || goalSituation(goal).kind === s.kind) ? goal : null);
let length = 180;

function tile(s) {
  const v = venueById(s.venue);
  const mine = goal?.situation === s.id;
  return `
    <li>
      <button type="button" class="option h-full w-full !items-start text-left" data-situation="${s.id}">
        <span class="tile-icon h-10 w-10 shrink-0 ${mine ? 'bg-accent text-white' : 'bg-selection'}">${icon(s.icon, 'h-5 w-5')}</span>
        <span class="min-w-0">
          <span class="block">${esc(L(s.label))}</span>
          <span class="mt-1 block text-meta font-medium text-ink/70">${esc(mine ? t('practice_yourGoal') : L(s.kind === 'interview' ? v.label : v.size))}</span>
        </span>
      </button>
    </li>`;
}

function renderSituations() {
  $('interviews').innerHTML = SITUATIONS.filter((s) => s.kind === 'interview').map(tile).join('');
  $('presentations').innerHTML = SITUATIONS.filter((s) => s.kind === 'presentation').map(tile).join('');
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
    <p class="mt-5 rounded-corner border-detail border-dashed border-outline bg-selection p-3 text-meta">“${esc(promptText(chosen, goal))}”</p>
    ${goal ? `<p class="mt-3 text-meta text-ink/75">${icon('target', 'mr-1 inline h-3.5 w-3.5')}${esc(linkedGoal(chosen) ? t('practice_countsFor').replace('{goal}', goalTitle(goal)) : t('practice_notLinked'))}</p>` : ''}
    <div class="mt-7 flex flex-wrap items-center justify-end gap-3">
      <button type="button" id="btn-cancel" class="link-back">${esc(t('hub_cancel'))}</button>
      <button type="button" id="btn-setup" class="btn btn-secondary">${icon('file-up', 'h-5 w-5')}${esc(t('hub_addSlides'))}</button>
      <button type="button" id="btn-go" class="btn btn-primary">${esc(t('hub_go'))}${icon('arrow-right', 'h-5 w-5')}</button>
    </div>`;
  refreshIcons();
}

document.addEventListener('click', (e) => {
  const tileBtn = e.target.closest('[data-situation]');
  if (tileBtn) {
    chosen = situationById(tileBtn.dataset.situation);
    length = 180;
    renderDialog();
    $('start-dialog').showModal();
    $('btn-go').focus();
    return;
  }
  if (e.target.closest('#btn-cancel')) return $('start-dialog').close();
  const start = (toSetup) => startRep({ situation: chosen, seconds: length, goal: linkedGoal(chosen), origin: 'hub', planned: goal?.situation === chosen.id, toSetup });
  if (e.target.closest('#btn-go')) return start(false);
  if (e.target.closest('#btn-setup')) return start(true);
});
document.addEventListener('change', (e) => {
  if (e.target.name === 'length') length = Number(e.target.value);
});
$('start-dialog').addEventListener('click', (e) => {
  if (e.target === $('start-dialog')) $('start-dialog').close();
});

bootPage(() => {
  renderSituations();
  if ($('start-dialog').open) renderDialog();
});
