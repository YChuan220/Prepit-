// /study: the researcher's page for moderated interviews. Start a session for a participant
// (which clears this browser's Prep! data and opens the home page), end it, see one summary row
// per participant, export CSV / JSON, or clear everything. Everything stays on this computer.
import { t, getLang } from './i18n.js';
import { activeSession, finishedSessions, startSession, endSession, clearAll } from './study.js';
import { summarizeSession, toCSV, nextPid, GROUPS } from './study-core.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';

const $ = (id) => document.getElementById(id);
const allSessions = () => [...finishedSessions(), ...(activeSession() ? [activeSession()] : [])];
const groupLabel = (g) => t(g === 'presentation' ? 'study_groupB' : 'study_groupA');
const time = (ms) => new Date(ms).toLocaleTimeString(getLang() === 'en' ? 'en-US' : 'zh-TW', { hour: '2-digit', minute: '2-digit' });

function renderCurrent() {
  const s = activeSession();
  if (s) {
    $('current').innerHTML = `
      <div class="app-card !bg-selection">
        <p class="chip !bg-mint">${icon('circle-dot', 'h-3.5 w-3.5')}${esc(t('study_running'))}</p>
        <h2 id="current-title" class="mt-3 font-display text-2xl font-extrabold">${esc(s.pid)} · ${esc(groupLabel(s.group))}</h2>
        <p class="mt-1 text-meta text-ink/75">${esc(t('study_runningMeta').replace('{time}', time(s.startedAt)).replace('{n}', s.events.length))}</p>
        <div class="mt-5 flex flex-wrap gap-3">
          <a href="index.html" class="btn btn-secondary">${icon('external-link', 'h-4 w-4')}${esc(t('study_openProduct'))}</a>
          <button type="button" id="btn-end" class="btn btn-primary">${icon('square', 'h-4 w-4')}${esc(t('study_end'))}</button>
        </div>
      </div>`;
    return;
  }
  const pid = nextPid(allSessions());
  $('current').innerHTML = `
    <form id="start-form" class="app-card" novalidate>
      <h2 id="current-title" class="subheading">${esc(t('study_new'))}</h2>
      <div class="mt-4 grid gap-5 sm:grid-cols-[200px_minmax(0,1fr)]">
        <label class="block">
          <span class="mb-2 block text-label font-bold">${esc(t('study_pid'))}</span>
          <input id="pid" class="field" maxlength="12" autocomplete="off" value="${esc(pid)}" required />
        </label>
        <fieldset>
          <legend class="mb-2 text-label font-bold">${esc(t('study_group'))}</legend>
          <div class="flex flex-wrap gap-2">
            ${GROUPS.map((g, i) => `
              <label class="option !w-auto !px-3.5 !py-2">
                <input type="radio" class="sr-only" name="group" value="${g}" ${i === 0 ? 'checked' : ''} />
                <span>${esc(groupLabel(g))}</span><span class="check-mark" aria-hidden="true">${icon('check', 'h-3.5 w-3.5')}</span>
              </label>`).join('')}
          </div>
        </fieldset>
      </div>
      <p class="mt-4 text-meta text-ink/75">${icon('triangle-alert', 'mr-1 inline h-3.5 w-3.5')}${esc(t('study_startNote'))}</p>
      <button type="submit" class="btn btn-primary mt-5">${icon('play', 'h-4 w-4')}${esc(t('study_start'))}</button>
    </form>`;
}

const COLUMNS = [
  ['pid', 'P'],
  ['group', 'study_colGroup'],
  ['t1_total_sec', 'study_colT1'],
  ['t1_backs', 'study_colBacks'],
  ['t1_camera', 'study_colCamera'],
  ['guess', 'study_colGuess'],
  ['warmup_fix', 'study_colFix'],
  ['guess_match', 'study_colMatch'],
  ['t2_used_plan', 'study_colPlan'],
  ['delta_eye_pct', 'study_colDeltaEye'],
];

function renderSessions() {
  const list = allSessions();
  if (!list.length) {
    $('sessions').innerHTML = `<p class="p-5 text-center text-meta text-ink/70">${esc(t('study_none'))}</p>`;
    return;
  }
  const active = activeSession();
  const rows = list.map((s) => ({ ...summarizeSession(s), running: active && s.startedAt === active.startedAt }));
  const fmt = (k, v) => (v == null ? '—' : k === 'group' ? groupLabel(v) : typeof v === 'boolean' ? (v ? '✓' : '✗') : String(v));
  $('sessions').innerHTML = `
    <table class="w-full min-w-[760px] text-left text-meta">
      <thead class="border-b-2 border-outline bg-ground">
        <tr>${COLUMNS.map(([, k]) => `<th scope="col" class="px-3 py-2.5 font-bold">${esc(k === 'P' ? t('study_pid') : t(k))}</th>`).join('')}</tr>
      </thead>
      <tbody>
        ${rows
          .map(
            (r) => `<tr class="border-b border-rule last:border-0 ${r.running ? 'bg-selection' : ''}">
              ${COLUMNS.map(([k]) => `<td class="px-3 py-2.5 tabular-nums">${esc(fmt(k, r[k]))}${k === 'pid' && r.running ? ` <span class="chip !bg-mint">${esc(t('study_runningShort'))}</span>` : ''}</td>`).join('')}
            </tr>`,
          )
          .join('')}
      </tbody>
    </table>`;
}

/** Hand the researcher a file; it is built here and never sent anywhere. */
function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const stamp = () => {
  const d = new Date(); // local time, so the file name matches the clock in the room
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
};

document.addEventListener('submit', async (e) => {
  if (e.target.id !== 'start-form') return;
  e.preventDefault();
  const pid = $('pid').value.trim();
  if (!pid) return $('pid').focus();
  const group = new FormData(e.target).get('group');
  await startSession({ pid, group });
  location.href = 'index.html';
});

document.addEventListener('click', (e) => {
  if (e.target.closest('#btn-end')) {
    endSession();
    return render();
  }
  if (e.target.closest('#btn-csv')) return download(`prep-study-${stamp()}.csv`, toCSV(allSessions().map(summarizeSession)), 'text/csv;charset=utf-8');
  if (e.target.closest('#btn-json')) return download(`prep-study-${stamp()}.json`, JSON.stringify(allSessions(), null, 2), 'application/json');
  if (e.target.closest('#btn-clear') && allSessions().length && window.confirm(t('study_clearConfirm').replace('{n}', allSessions().length))) {
    clearAll();
    render();
  }
});

function render() {
  renderCurrent();
  renderSessions();
  refreshIcons();
}

bootPage(render);
