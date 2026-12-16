// Practice (home): countdown and streak, today's tasks, the Duolingo-like path of planned sessions
// to interview day, and free practice at the bottom. ?welcome=1 (right after the plan is saved)
// runs a spotlight tour of the page.
import { t, getLang } from './i18n.js';
import { defaultConfig } from './data.js';
import { getPlan, getHistory, getCheckins, addCheckin, getProfile, saveConfig } from './store.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';
import { scoreSession, goalStatus } from './result-core.js';
import { buildPath, unitsOf, currentNode, daysLeft, streak, dailyTasks, isoDay, weekStrip } from './plan-core.js';
import { runTour } from './spotlight.js';
import { log } from './study.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

const free = { format: 'oneOnOne', personality: 'warm', min: 3 };
let openNode = null;

const fmtDate = (iso, opts = { month: 'short', day: 'numeric' }) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'zh-TW', opts);
};
const minutes = (sec) => Math.max(1, Math.round(sec / 60));

/* ---------- starting a session ---------- */
function startSession({ format, personality, sec, planned = false, drill = false, origin = 'practice', stage = null }) {
  const plan = getPlan();
  log('practice_start', { format, personality, sec, planned, drill });
  saveConfig({
    ...defaultConfig,
    origin,
    format,
    personality,
    field: plan?.field || getProfile()?.answers?.field || 'marketing',
    interviewSec: sec,
    timeLimit: sec,
    planned,
    drill,
    stage,
  });
  location.href = 'room.html';
}
const startNode = (n) => startSession({ format: n.playFormat, personality: n.personality, sec: n.sec, planned: n.status === 'current', stage: n.stage });

/* ---------- header ---------- */
function renderHead(plan) {
  const name = getProfile()?.name || getProfile()?.answers?.name;
  const d = daysLeft(plan);
  // The number of days is set larger than the words around it.
  const count =
    !plan || d == null
      ? esc(t('pr_noDate'))
      : d < 0
        ? esc(t('pr_past'))
        : d === 0
          ? esc(t('pr_today'))
          : d === 1
            ? esc(t('pr_dayLeft'))
            : t('pr_daysLeft').split('{n}').map(esc).join(`<span class="mx-0.5 font-display text-xl leading-none tabular-nums">${d}</span>`);
  const s = streak(getCheckins(), getHistory());
  $('pr-head').innerHTML = `
    <div class="min-w-0">
      <h1 class="app-h1">${esc(name ? t('pr_hello').replace('{name}', name) : t('pr_helloAnon'))}</h1>
      ${plan && (plan.role || plan.company) ? `<p class="mt-1 text-ink/70">${esc([plan.role, plan.company].filter(Boolean).join(' · '))}</p>` : ''}
    </div>
    <div id="countdown" class="flex flex-wrap items-center gap-2">
      <span class="inline-flex items-center gap-2 rounded-full bg-amber px-3.5 py-1.5 text-label font-extrabold">
        ${icon('calendar-clock', 'h-4 w-4')}<span>${count}</span>
      </span>
      <span class="inline-flex items-center gap-1.5 rounded-full ${s ? 'bg-pink' : 'bg-ink/[0.07]'} px-3 py-1.5 text-label font-bold" title="${esc(t('pr_streak').replace('{n}', s))}">
        ${icon('flame', 'h-4 w-4')}<span class="tabular-nums">${esc(t('pr_streak').replace('{n}', s))}</span>
      </span>
    </div>`;
}

/* ---------- today's tasks ---------- */
function renderTasks(plan) {
  const tasks = dailyTasks(plan, getHistory(), getCheckins());
  const row = (task) => {
    let title = '';
    let sub = '';
    let ic = 'circle';
    let action = '';
    if (task.id === 'checkin') {
      title = t('pr_task_checkin');
      ic = 'calendar-check';
      action = task.done ? '' : `<button type="button" class="btn btn-primary btn-sm" data-task="checkin">${esc(t('pr_task_checkinDo'))}</button>`;
    } else if (task.id === 'session') {
      const n = task.node;
      title = t('pr_task_session');
      sub = t('pr_nodeMeta').replace('{format}', t(`fmt_${n.playFormat}`)).replace('{persona}', t(`pers_${n.personality}`)).replace('{min}', minutes(n.sec));
      ic = 'mic';
      action = task.done ? '' : `<button type="button" class="btn btn-primary btn-sm" data-task="session">${esc(t('pr_go'))}</button>`;
    } else {
      title = t('pr_task_drill').replace('{focus}', t(`pr_focus_${task.focus}`));
      sub = `${t('fmt_oneOnOne')} · ${t('pr_min').replace('{n}', 1)}`;
      ic = task.focus === 'gesture' ? 'hand' : 'eye';
      action = task.done ? '' : `<button type="button" class="btn btn-secondary btn-sm" data-task="drill" data-focus="${task.focus}">${esc(t('pr_go'))}</button>`;
    }
    return `
      <li class="flex items-center gap-3 rounded-corner ${task.done ? 'bg-field' : 'bg-ink/[0.04]'} p-3">
        <span class="tile-icon h-9 w-9 ${task.done ? 'bg-mint' : 'bg-selection'}">${icon(task.done ? 'check' : ic, 'h-4 w-4')}</span>
        <span class="min-w-0 flex-1">
          <span class="block font-semibold ${task.done ? 'text-ink/60 line-through decoration-2' : ''}">${esc(title)}</span>
          ${sub ? `<span class="block truncate text-[12px] text-ink/65">${esc(sub)}</span>` : ''}
        </span>
        ${task.done ? `<span class="sr-only">${esc(t('pr_done'))}</span>` : action}
      </li>`;
  };
  const doneN = tasks.filter((x) => x.done).length;
  const allDone = doneN === tasks.length;
  const letters = t('pr_weekDays').split(',');
  const week = weekStrip(getCheckins(), getHistory());
  const strip = `
    <div class="mt-4 border-t-2 border-dashed border-rule pt-3">
      <p class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(t('pr_week'))}</p>
      <ol class="mt-2 grid grid-cols-7 gap-1.5">
        ${week
          .map(
            (d) => `<li class="flex flex-col items-center gap-1">
              <span class="text-[11px] font-bold ${d.today ? 'text-accent' : 'text-ink/60'}">${esc(letters[d.dow])}</span>
              <span class="flex h-7 w-7 items-center justify-center rounded-full border-2 ${d.done ? 'border-outline bg-amber' : d.today ? 'border-accent bg-panel' : d.future ? 'border-dashed border-rule bg-panel' : 'border-rule bg-field'}" aria-label="${esc(d.iso)}${d.done ? ' ✓' : ''}">${d.done ? icon('flame', 'h-3.5 w-3.5') : ''}</span>
            </li>`,
          )
          .join('')}
      </ol>
    </div>`;
  $('tasks').innerHTML = `
    <div class="flex items-center justify-between gap-2">
      <h2 id="tasks-title" class="subheading">${esc(t('pr_tasks'))}</h2>
      <span class="tag ${doneN === tasks.length ? 'bg-mint' : 'bg-ink/[0.07]'} px-2 py-0.5 text-[12px] font-bold tabular-nums">${doneN}/${tasks.length}</span>
    </div>
    ${allDone ? `<div class="mt-4 flex items-center gap-3 rounded-corner bg-mint p-3"><span class="tile-icon h-9 w-9 bg-panel">${icon('party-popper', 'h-4 w-4')}</span><span class="min-w-0"><span class="block font-semibold">${esc(t('pr_allDone'))}</span><span class="block text-[12px] text-ink/75">${esc(t('pr_allDoneMore'))}</span></span></div>` : ''}
    <ul class="mt-4 space-y-2.5">${tasks.map(row).join('')}</ul>
    ${strip}`;
}

/* ---------- the path ---------- */
const OFFSETS = [0, 52, 78, 52, 0, -52, -78, -52];
const UNIT_TINT = { 1: 'bg-mint', 2: 'bg-selection', 3: 'bg-pink' };

function nodeIcon(n) {
  if (n.status === 'done') return 'check';
  if (n.kind === 'final') return 'trophy';
  if (n.kind === 'checkpoint') return 'flag';
  return n.status === 'locked' ? 'lock' : 'mic';
}

function renderPath(plan) {
  if (!plan) {
    $('path').innerHTML = `
      <div class="app-card text-center">
        <span class="tile-icon mx-auto h-12 w-12 bg-amber">${icon('map', 'h-6 w-6')}</span>
        <h2 class="subheading mt-3">${esc(t('pr_noPlanTitle'))}</h2>
        <p class="mx-auto mt-1 max-w-sm text-ink/75">${esc(t('pr_noPlanBody'))}</p>
        <a href="plan.html?setup=1" class="btn btn-primary mt-5">${icon('route', 'h-5 w-5')}${esc(t('pr_noPlanCta'))}</a>
      </div>`;
    return;
  }
  const path = buildPath(plan, getHistory());
  const units = unitsOf(path, plan);
  const hist = getHistory();
  // Goal stages: a stage's goal is met once one of its sessions reaches every target.
  const goalLine = (stage) => {
    const items = goalStatus(stage, {}).items.map((i) => t(`rs_goal_${i.key}`).replace('{n}', i.target));
    const met = hist.some((h) => h.stage === stage && h.metrics?.questions && goalStatus(stage, scoreSession(h.metrics)).met);
    return `<p class="tag mt-1.5 inline-flex flex-wrap items-center gap-1.5 px-2.5 py-0.5 text-[12px] font-bold">${icon(met ? 'circle-check' : 'target', 'h-3.5 w-3.5')}${esc(t('pr_goal'))}${getLang() === 'zh' ? '：' : ': '}${esc(items.join(getLang() === 'zh' ? '、' : ', '))}${met ? `<span class="ml-1 rounded-full bg-ink px-1.5 text-ground">${esc(t('pr_goalMet'))}</span>` : ''}</p>`;
  };
  // A stage's goal is shown once, on its first week (in date order).
  const shown = new Set();
  const withGoal = units.map((u) => {
    const stage = u.nodes[0].stage;
    if (shown.has(stage)) return false;
    shown.add(stage);
    return true;
  });
  // The path climbs: week 1 at the bottom, interview day at the top. Each week's band sits under
  // its nodes, where you walk into it.
  const week = (u, i) => {
    const stage = u.nodes[0].stage;
    const nodes = [...u.nodes].reverse();
    return `
        <div class="path-week">
          <ol class="flex flex-col items-center gap-7">
            ${nodes
              .map((n) => {
                const x = OFFSETS[n.index % OFFSETS.length];
                const label = `${t(`pr_kind_${n.kind}`)} ${n.index + 1} · ${fmtDate(n.date)}`;
                return `
              <li style="transform:translateX(${x}px)" class="relative">
                ${n.status === 'current' ? `<span class="path-start" aria-hidden="true">${esc(t('pr_startHere'))}</span>` : ''}
                <button type="button" class="path-node" ${n.status === 'current' ? 'id="path-current"' : ''} data-node="${n.index}" data-status="${n.status}" data-kind="${n.kind}"
                  aria-label="${esc(`${label} · ${t(n.status === 'locked' ? 'pr_nodeLocked' : n.status === 'done' ? 'pr_nodeDone' : 'pr_nodeStart')}`)}">
                  ${icon(nodeIcon(n), n.kind === 'final' ? 'h-8 w-8' : 'h-7 w-7')}
                </button>
              </li>`;
              })
              .join('')}
          </ol>
          <div class="path-unit ${UNIT_TINT[stage]} mt-8">
            <p class="text-[12px] font-extrabold uppercase tracking-[0.1em] text-ink/70">${esc(t('pr_unit').replace('{n}', u.week))} · ${esc(fmtDate(u.nodes[0].date))}</p>
            <p class="mt-0.5 font-display text-lg font-extrabold leading-snug">${esc(t(`pr_stage${stage}`))}</p>
            ${withGoal[i] ? goalLine(stage) : ''}
          </div>
        </div>`;
  };
  // Weeks you have reached, plus the next locked one, are shown in full. Locked weeks beyond that
  // fade out under a blur toward the top: there is more ahead, without the clutter.
  const firstLocked = units.findIndex((u) => u.nodes.every((n) => n.status === 'locked'));
  const openCount = firstLocked === -1 ? units.length : firstLocked + 1;
  const ahead = units.slice(openCount);
  const aheadSessions = ahead.reduce((sum, u) => sum + u.nodes.length, 0);
  const html = (list, offset) => list.map((u, j) => week(u, offset + j)).reverse().join('<div class="h-10" aria-hidden="true"></div>');
  $('path').innerHTML = `
    <div class="flex flex-col items-center gap-2 text-center">
      <span class="flex h-[76px] w-[76px] items-center justify-center rounded-full border-line border-outline bg-amber">${icon('briefcase', 'h-8 w-8')}</span>
      <p class="font-display text-lg font-extrabold">${esc(t('pr_interviewDay'))}</p>
      <p class="text-meta font-semibold text-ink/70">${esc(plan.date ? fmtDate(plan.date, { month: 'long', day: 'numeric', weekday: 'short' }) : t('pr_noDate'))}</p>
    </div>
    ${
      ahead.length
        ? `<div class="path-ahead mt-6">
        <div class="path-ahead-track" inert aria-hidden="true">${html(ahead, openCount)}</div>
        <p class="path-more">${icon('sparkles', 'h-4 w-4')}${esc(t('pr_moreAhead').replace('{n}', aheadSessions))}</p>
      </div>`
        : ''
    }
    <div class="${ahead.length ? 'mt-10' : 'mt-12'}">${html(units.slice(0, openCount), 0)}</div>`;
}

function openNodeDialog(index) {
  const plan = getPlan();
  const n = buildPath(plan, getHistory())[index];
  if (!n) return;
  openNode = n;
  const meta = t('pr_nodeMeta').replace('{format}', t(`fmt_${n.playFormat}`)).replace('{persona}', t(`pers_${n.personality}`)).replace('{min}', minutes(n.sec));
  const note = n.status === 'locked' ? t('pr_nodeLocked') : n.status === 'done' ? t('pr_nodeDone') : '';
  $('node-body').innerHTML = `
    <div class="flex items-start gap-4">
      <span class="tile-icon h-12 w-12 ${n.status === 'current' ? 'bg-accent text-white' : n.status === 'done' ? 'bg-amber' : 'bg-ground'}">${icon(nodeIcon(n), 'h-6 w-6')}</span>
      <div class="min-w-0">
        <p class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(fmtDate(n.date, { month: 'short', day: 'numeric', weekday: 'short' }))}</p>
        <h2 id="node-title" class="modal-title leading-tight">${esc(t(`pr_kind_${n.kind}`))} ${n.index + 1}</h2>
        <p class="mt-1 font-semibold text-ink/85">${esc(meta)}</p>
        ${note ? `<p class="mt-2 text-meta text-ink/75">${esc(note)}</p>` : ''}
      </div>
    </div>
    <div class="dialog-actions">
      <button type="button" class="btn btn-secondary" data-dlg="close">${esc(t('pr_close'))}</button>
      ${n.status !== 'locked' ? `<button type="button" class="btn btn-primary" data-dlg="start">${icon('play', 'h-5 w-5')}${esc(t(n.status === 'done' ? 'pr_nodeAgain' : 'pr_nodeStart'))}</button>` : ''}
    </div>`;
  refreshIcons();
  $('node-dialog').showModal();
}

/* ---------- free practice ---------- */
function seg(name, values, current, label) {
  return `
    <fieldset>
      <legend class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(label)}</legend>
      <div class="mt-2 flex flex-wrap gap-2">
        ${values
          .map(
            ([v, text]) => `<label class="option !px-3.5 !py-2"><input type="radio" name="${name}" value="${v}" class="sr-only" ${String(current) === String(v) ? 'checked' : ''} /><span>${esc(text)}</span></label>`,
          )
          .join('')}
      </div>
    </fieldset>`;
}

function renderFree() {
  $('free').innerHTML = `
    <div class="flex flex-wrap items-start gap-4">
      <span class="tile-icon h-11 w-11 bg-amber">${icon('dumbbell', 'h-5 w-5')}</span>
      <div class="min-w-0 flex-1">
        <h2 id="free-title" class="subheading">${esc(t('pr_free'))}</h2>
        <p class="mt-0.5 text-meta text-ink/75">${esc(t('pr_freeLead'))}</p>
      </div>
    </div>
    <form id="free-form" class="mt-5 grid gap-5 md:grid-cols-[auto_auto_1fr] md:items-start">
      ${seg('format', [['oneOnOne', t('fmt_oneOnOne')], ['panel', t('fmt_panel')], ['group', t('fmt_group')]], free.format, t('pr_freeFormat'))}
      ${seg('personality', [['warm', t('pers_warm')], ['strict', t('pers_strict')]], free.personality, t('pr_freePersona'))}
      ${seg('min', [1, 3, 5, 10].map((m) => [m, t('pr_min').replace('{n}', m)]), free.min, t('pr_freeLength'))}
      <div class="flex justify-end border-t-2 border-dashed border-rule pt-4 md:col-span-3"><button type="submit" class="btn btn-primary">${icon('play', 'h-5 w-5')}${esc(t('pr_freeStart'))}</button></div>
    </form>`;
}

/* ---------- page ---------- */
function render() {
  const plan = getPlan();
  renderHead(plan);
  renderTasks(plan);
  renderPath(plan);
  renderFree();
}

$('path').addEventListener('click', (e) => {
  const b = e.target.closest('[data-node]');
  if (b) openNodeDialog(Number(b.dataset.node));
});
$('node-dialog').addEventListener('click', (e) => {
  const b = e.target.closest('[data-dlg]');
  if (e.target === $('node-dialog') || b?.dataset.dlg === 'close') $('node-dialog').close();
  else if (b?.dataset.dlg === 'start' && openNode) startNode(openNode);
});
$('tasks').addEventListener('click', (e) => {
  const b = e.target.closest('[data-task]');
  if (!b) return;
  if (b.dataset.task === 'checkin') {
    addCheckin(isoDay(Date.now()));
    log('checkin');
    render();
    refreshIcons();
  } else if (b.dataset.task === 'session') {
    const n = currentNode(buildPath(getPlan(), getHistory()));
    if (n) startNode(n);
  } else startSession({ format: 'oneOnOne', personality: 'warm', sec: 60, drill: true });
});
$('free').addEventListener('change', (e) => {
  if (e.target.name in free) free[e.target.name] = e.target.name === 'min' ? Number(e.target.value) : e.target.value;
});
$('free').addEventListener('submit', (e) => {
  e.preventDefault();
  startSession({ format: free.format, personality: free.personality, sec: free.min * 60 });
});

bootPage(render);

// The path climbs from the bottom, so on wide screens (today's tasks sit in the side column) open
// with the current step in view. On phones the tasks come first and already start today's session.
if (!params.has('welcome') && !params.has('intro') && matchMedia('(min-width: 1024px)').matches) {
  // The page has just been drawn (bootPage renders right away), so the node is there to measure.
  const cur = $('path-current');
  if (cur && cur.getBoundingClientRect().bottom > innerHeight - 40) cur.scrollIntoView({ block: 'center' });
}

/* First visit after the plan is saved: show the page around. */
if (params.get('welcome') === '1') {
  history.replaceState(null, '', location.pathname);
  setTimeout(
    () =>
      runTour([
        { target: '#path-current', title: t('pr_tour1Title'), body: t('pr_tour1Body') },
        { target: '#tasks', title: t('pr_tour2Title'), body: t('pr_tour2Body') },
        { target: '#countdown', title: t('pr_tour3Title'), body: t('pr_tour3Body') },
        { target: '#free', title: t('pr_tour4Title'), body: t('pr_tour4Body') },
      ], { onDone: () => scrollTo({ top: 0 }) }),
    250,
  );
}

/* Right after the first result ("Prep it!"): the three pages, then the plan form. */
if (params.get('intro') === '1') {
  history.replaceState(null, '', location.pathname);
  const bar = matchMedia('(min-width: 1024px)').matches ? '.app-sidebar' : '.app-tabbar';
  setTimeout(
    () =>
      runTour(
        [
          { target: `${bar} [data-tab="practice"]`, title: t('pr_introPracticeTitle'), body: t('pr_introPracticeBody') },
          { target: `${bar} [data-tab="plan"]`, title: t('pr_introPlanTitle'), body: t('pr_introPlanBody') },
          { target: `${bar} [data-tab="profile"]`, title: t('pr_introProfileTitle'), body: t('pr_introProfileBody') },
          { target: null, title: t('pr_introPlanNowTitle'), body: t('pr_introPlanNowBody') },
        ],
        { doneLabel: t('pr_introPlanNowGo'), onDone: () => (location.href = 'plan.html?setup=1') },
      ),
    250,
  );
}
