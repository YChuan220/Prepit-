// Interview result: overall score, then content (illustrative), gestures and eye contact in that order,
// the stage goal, the replay with question chapters, and each question's breakdown.
import { t, getLang } from './i18n.js';
import { getSession, loadRecording, getConfig, saveConfig, addHistory, historyEntry, getHistory, getPlan, markOnboarded } from './store.js';
import { defaultConfig } from './data.js';
import { activeSession, log } from './study.js';
import { bootPage, esc, icon, fmtTime, refreshIcons } from './ui.js';
import { scoreSession, weakest, goalStatus, compareFirstLatest, WEIGHTS, firstRunScores, FIRST_RUN_WEIGHTS } from './result-core.js';
import { buildPath, currentNode } from './plan-core.js';

const $ = (id) => document.getElementById(id);
const reopenId = new URLSearchParams(location.search).get('id');
const entry = reopenId ? historyEntry(reopenId) : null;
const session = entry || getSession();
const metrics = session?.metrics?.questions ? session.metrics : null;
const scores = scoreSession(metrics);
const L = (o) => (o ? o[getLang()] || o.en || '' : '');
const colon = () => (getLang() === 'zh' ? '：' : ': ');

/* The stage this interview counts for: the one it was started from, or where the plan is now. */
function stageOf() {
  if (session?.stage) return session.stage;
  const plan = getPlan();
  return plan ? currentNode(buildPath(plan, getHistory()))?.stage || 3 : 1;
}

/* ---------- once per session: history and the study log ---------- */
(function recordHistory() {
  if (entry || !metrics || !session?.id) return;
  const fix = weakest(scores);
  if (!activeSession()?.events.some((e) => e.type === 'rep_result' && e.repId === session.id))
    log('rep_result', { repId: session.id, origin: session.origin, seconds: metrics.durationSec, eyePct: metrics.eyePct, gesturePct: metrics.gesturePct, notesPct: metrics.notesPct, total: scores.total, fix, simulated: metrics.simulated });
  addHistory({
    id: session.id,
    at: session.id,
    origin: session.origin,
    planned: Boolean(session.planned),
    drill: Boolean(session.drill),
    stage: session.stage || null,
    hasRecording: Boolean(session.hasRecording),
    metrics,
    seconds: metrics.durationSec,
    eyePct: metrics.eyePct,
    gesturePct: metrics.gesturePct,
    notesPct: metrics.notesPct,
    total: scores.total,
    simulated: metrics.simulated,
    fix: { type: fix },
  });
})();

/* ---------- pieces ---------- */
function ring(value) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return `
    <svg viewBox="0 0 128 128" class="h-36 w-36 shrink-0" role="img" aria-label="${esc(t('rs_total'))} ${value}/100">
      <circle cx="64" cy="64" r="${r}" fill="none" stroke="currentColor" class="text-field" stroke-width="14"/>
      <circle cx="64" cy="64" r="${r}" fill="none" stroke="currentColor" class="text-accent" stroke-width="14" stroke-linecap="round"
        stroke-dasharray="${((value / 100) * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 64 64)"/>
      <text x="64" y="70" text-anchor="middle" class="fill-ink font-display" font-size="34" font-weight="800">${value}</text>
      <text x="64" y="90" text-anchor="middle" class="fill-ink/60" font-size="11" font-weight="700">/ 100</text>
    </svg>`;
}

const tag = (key) => `<span class="tag bg-pink/40 px-2 py-0.5 text-[11px] font-bold normal-case tracking-normal">${esc(t(key))}</span>`;
const bar = (pct, fill) => `<div class="h-2.5 overflow-hidden rounded-full border-2 border-outline bg-field"><div class="h-full ${fill}" style="width:${Math.max(0, Math.min(100, pct))}%"></div></div>`;

const SKILLS = [
  { key: 'content', icon: 'message-square-text', fill: 'bg-accent', tint: 'bg-selection' },
  { key: 'gesture', icon: 'hand', fill: 'bg-amber', tint: 'bg-amber' },
  { key: 'eye', icon: 'eye', fill: 'bg-mint', tint: 'bg-mint' },
];

function renderScores({ first = false } = {}) {
  // The first practice hides the illustrative content score (too short to mean anything).
  const sc = first ? firstRunScores(scores) : scores;
  const weights = first ? FIRST_RUN_WEIGHTS : WEIGHTS;
  const skills = first ? SKILLS.filter((s) => s.key !== 'content') : SKILLS;
  return `
    <section class="app-card mt-6 grid gap-6 md:grid-cols-[auto_1fr] md:items-center" aria-labelledby="sc-title">
      <div class="flex items-center gap-5 md:flex-col md:items-center md:gap-2 md:pr-4">
        ${ring(sc.total)}
        <div class="md:text-center">
          <h2 id="sc-title" class="subheading">${esc(t('rs_total'))}</h2>
          <p class="mt-1 max-w-[220px] text-[12px] text-ink/70">${esc(t(first ? 'rs_totalNoteFirst' : 'rs_totalNote'))}</p>
        </div>
      </div>
      <ul class="space-y-4">
        ${skills.map(
          (s) => `
          <li class="rounded-corner bg-ink/[0.04] p-4">
            <div class="flex flex-wrap items-center gap-2">
              <span class="tile-icon h-9 w-9 ${s.tint}">${icon(s.icon, 'h-4 w-4')}</span>
              <span class="font-semibold">${esc(t(`rs_${s.key}`))}</span>
              <span class="tag px-2 py-0.5 text-[11px] font-bold tabular-nums">${Math.round(weights[s.key] * 100)}%</span>
              ${s.key === 'content' ? tag('rs_illustrative') : ''}
              <span class="ml-auto font-display text-2xl font-extrabold tabular-nums">${sc[s.key]}</span>
            </div>
            <div class="mt-3">${bar(sc[s.key], s.fill)}</div>
            <p class="mt-2 text-[12px] text-ink/70">${esc(t(`rs_${s.key}How`))}</p>
          </li>`,
        ).join('')}
      </ul>
    </section>`;
}

function renderGoal() {
  const g = goalStatus(stageOf(), scores);
  const item = (i) => `
    <li class="flex items-center gap-2">
      <span class="tile-icon h-7 w-7 ${i.met ? 'bg-mint' : 'bg-ground'}">${icon(i.met ? 'check' : 'target', 'h-3.5 w-3.5')}</span>
      <span class="font-semibold">${esc(t(`rs_goal_${i.key}`).replace('{n}', i.target))}</span>
      <span class="text-ink/70 tabular-nums">${esc(t('rs_goalYou').replace('{n}', i.key === 'total' ? i.value : `${i.value}%`))}</span>
    </li>`;
  return `
    <section class="app-card mt-6 ${g.met ? '!bg-mint/40' : ''}" aria-labelledby="goal-title">
      <div class="flex flex-wrap items-center gap-3">
        <span class="tile-icon h-10 w-10 bg-amber">${icon('flag', 'h-5 w-5')}</span>
        <div class="min-w-0 flex-1">
          <p class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(t('rs_goalStage').replace('{n}', g.stage))} · ${esc(t(`pr_stage${g.stage}`))}</p>
          <h2 id="goal-title" class="subheading">${esc(t(g.met ? 'rs_goalMet' : 'rs_goalNotYet'))}</h2>
        </div>
      </div>
      <ul class="mt-4 space-y-2 text-[14px]">${g.items.map(item).join('')}</ul>
    </section>`;
}

function renderReplay() {
  const answers = scores.answers.filter((a) => a.answer.seconds > 0);
  return `
    <section class="mt-10" aria-labelledby="replay-title">
      <h2 id="replay-title" class="subheading">${esc(t('rs_replay'))}</h2>
      <div class="mt-4 overflow-hidden rounded-[24px] border-line border-outline bg-slate shadow-hard-sm">
        <div class="relative ${session?.hasRecording ? 'aspect-video' : 'h-36'}">
          <video id="replay" class="hidden h-full w-full -scale-x-100 object-cover" playsinline controls preload="metadata"></video>
          <div id="no-recording" class="absolute inset-0 flex flex-col items-center justify-center gap-2 px-6 text-center text-ground">
            ${icon('video-off', 'h-9 w-9')}
            <p class="font-display text-lg font-bold">${esc(t('rs_noRecording'))}</p>
            <p class="text-meta text-ground/80">${esc(t('rs_noRecordingWhy'))}</p>
          </div>
        </div>
      </div>
      ${
        answers.length
          ? `<div class="mt-3 flex flex-wrap gap-2" role="group" aria-label="${esc(t('rs_chapters'))}">
              ${answers.map((a, i) => `<button type="button" class="chip-btn tabular-nums" data-seek="${a.answer.start || 0}">${esc(t('iv_qOf').replace('{n}', i + 1).replace('{total}', answers.length))} · ${fmtTime(a.answer.start || 0)}</button>`).join('')}
            </div>`
          : ''
      }
    </section>`;
}

const TYPE_TINT = { fixed: 'bg-mint', field: 'bg-selection', unexpected: 'bg-pink', reverse: 'bg-amber' };
function renderQuestions() {
  const asked = metrics?.asked || [];
  const byId = new Map(scores.answers.map((a) => [a.id, a]));
  const rows = asked.map((q, i) => {
    const a = byId.get(q.id);
    const text = L(q.text);
    const head = `
      <div class="flex flex-wrap items-center gap-1.5 text-[12px] font-bold">
        <span class="tag px-2 py-0.5 tabular-nums">Q${i + 1}</span>
        <span class="tag ${TYPE_TINT[q.type] || 'bg-selection'} px-2 py-0.5">${esc(t(`iv_type_${q.type}`))}</span>
        ${q.category && q.type !== 'unexpected' ? `<span class="truncate font-semibold text-ink/65">${esc(L(q.category))}</span>` : ''}
      </div>
      <p class="mt-2 font-semibold leading-snug">${esc(getLang() === 'zh' ? `「${text}」` : `“${text}”`)}</p>`;
    if (!a || !a.answer.seconds) {
      return `<li class="app-card !p-4">${head}<p class="mt-3 text-meta text-ink/65">${esc(t('rs_notAnswered'))}</p></li>`;
    }
    const ans = a.answer;
    const flags = [ans.timeUp ? t('rs_timeUp') : '', ans.cutOff ? t('rs_cutOff') : ''].filter(Boolean);
    return `
      <li class="app-card !p-4">
        ${head}
        <div class="mt-4 grid gap-4 md:grid-cols-[minmax(0,220px)_minmax(0,1fr)]">
          <div class="space-y-3 text-[13px]">
            <p class="flex flex-wrap items-center gap-1.5 font-semibold">${icon('timer', 'h-4 w-4')}<span class="tabular-nums">${esc(t('rs_answerTime').replace('{s}', ans.seconds).replace('{limit}', ans.limit || 60))}</span>
              ${flags.map((f) => `<span class="tag bg-amber px-1.5 text-[11px] font-bold">${esc(f)}</span>`).join('')}</p>
            <div><p class="mb-1 flex justify-between font-semibold"><span>${esc(t('rs_gesture'))}</span><span class="tabular-nums">${ans.gesturePct ?? '—'}%</span></p>${bar(ans.gesturePct ?? 0, 'bg-amber')}</div>
            <div><p class="mb-1 flex justify-between font-semibold"><span>${esc(t('rs_eye'))}</span><span class="tabular-nums">${ans.eyePct ?? '—'}%</span></p>${bar(ans.eyePct ?? 0, 'bg-mint')}</div>
          </div>
          <div class="rounded-corner border-2 border-dashed border-outline/60 bg-ground p-3">
            <p class="flex flex-wrap items-center gap-2 text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(t('rs_points'))} ${tag('rs_illustrative')}
              <span class="ml-auto normal-case tracking-normal tabular-nums">${a.covered}/${a.points.length}</span></p>
            <ul class="mt-2 space-y-1.5 text-[13px]">
              ${a.points.map((p, k) => `<li class="flex items-center gap-2 ${k < a.covered ? '' : 'text-ink/55'}"><span class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${k < a.covered ? 'border-outline bg-mint' : 'border-dashed border-rule'}">${k < a.covered ? icon('check', 'h-3 w-3') : ''}</span>${esc(L(p))}</li>`).join('')}
            </ul>
          </div>
        </div>
      </li>`;
  });
  return `
    <section class="mt-10" aria-labelledby="q-title">
      <h2 id="q-title" class="subheading">${esc(t('rs_byQuestion'))}</h2>
      <ol class="mt-4 space-y-4">${rows.join('') || `<li class="app-card text-meta text-ink/70">${esc(t('rs_noQuestions'))}</li>`}</ol>
    </section>`;
}

function renderHowContent() {
  const steps = ['rs_how1', 'rs_how2', 'rs_how3'];
  return `
    <section class="mt-10 rounded-[24px] border-2 border-dashed border-outline bg-selection/30 p-5 md:p-7" aria-labelledby="how-title">
      <div class="flex flex-wrap items-center gap-2">
        <h2 id="how-title" class="subheading">${esc(t('rs_howTitle'))}</h2>${tag('rs_illustrative')}
      </div>
      <ol class="mt-4 grid gap-3 md:grid-cols-3">
        ${steps.map((k, i) => `<li class="rounded-corner bg-ink/[0.04] p-4"><span class="font-display text-2xl font-extrabold text-accent">${i + 1}</span><p class="mt-1 text-[14px] leading-snug">${esc(t(k))}</p></li>`).join('')}
      </ol>
      <p class="mt-3 text-[12px] text-ink/70">${esc(t('rs_howNote'))}</p>
    </section>`;
}

function renderNext() {
  const focus = weakest(scores);
  const aha = compareFirstLatest(getHistory());
  return `
    <section class="mt-10 grid gap-4 md:grid-cols-2" aria-label="${esc(t('rs_next'))}">
      <div class="app-card">
        <span class="tile-icon h-10 w-10 bg-amber">${icon(focus === 'gesture' ? 'hand' : 'eye', 'h-5 w-5')}</span>
        <h2 class="subheading mt-3">${esc(t('rs_nextTitle').replace('{skill}', t(`rs_${focus}`)))}</h2>
        <p class="mt-1 text-[14px] text-ink/80">${esc(t(`rs_tip_${focus}`))}</p>
        <button type="button" class="btn btn-primary btn-sm mt-4" data-drill="${focus}">${icon('play', 'h-4 w-4')}${esc(t('rs_drill'))}</button>
      </div>
      <div class="app-card ${aha ? '' : 'opacity-80'}">
        <span class="tile-icon h-10 w-10 bg-pink">${icon(aha ? 'sparkles' : 'lock', 'h-5 w-5')}</span>
        <h2 class="subheading mt-3">${esc(t('rs_ahaTitle'))}</h2>
        <p class="mt-1 text-[14px] text-ink/80">${esc(aha ? t('rs_ahaReady').replace('{n}', aha.sessions) : t('rs_ahaLocked'))}</p>
        ${aha ? `<a href="aha.html" class="btn btn-secondary btn-sm mt-4">${icon('arrow-right', 'h-4 w-4')}${esc(t('rs_ahaGo'))}</a>` : ''}
      </div>
    </section>`;
}

function renderActions() {
  const fromOnboarding = !entry && session?.origin === 'onboarding';
  const back = entry ? ['plan.html', 'review_toProgress'] : ['practice.html', 'review_toToday'];
  return `
    <div class="mt-12 flex flex-wrap items-center justify-center gap-3">
      ${
        fromOnboarding
          ? `<a href="plan.html?setup=1" class="btn btn-primary">${icon('map', 'h-5 w-5')}${esc(t('rs_makePlan'))}</a>`
          : `<button type="button" class="btn btn-primary" data-again>${icon('rotate-ccw', 'h-5 w-5')}${esc(t('rs_again'))}</button>
             <a href="${back[0]}" class="btn btn-secondary">${esc(t(back[1]))}</a>`
      }
    </div>`;
}

/* ---------- the first practice, right after onboarding: congratulations, then the core result only ---------- */
const firstRun = !entry && session?.origin === 'onboarding' && Boolean(metrics);
let firstStage = 'congrats'; // congrats | result

function renderCongrats() {
  const secs = (metrics.questions || []).reduce((n, a) => n + (a.seconds || 0), 0);
  const shapes = [
    ['bg-amber', 'left-[6%] top-[18%] h-5 w-5 rotate-12 rounded-[5px]'],
    ['bg-pink', 'right-[8%] top-[10%] h-6 w-6 rounded-full'],
    ['bg-mint', 'max-sm:hidden left-[14%] bottom-[12%] h-4 w-4 rounded-full'],
    ['bg-accent', 'max-sm:hidden right-[14%] bottom-[20%] h-4 w-7 -rotate-12 rounded-full'],
    ['bg-selection', 'left-[42%] top-[4%] h-3 w-3 rounded-full'],
  ];
  return `
    <section class="relative mx-auto mt-6 max-w-xl px-2 py-10 text-center md:mt-12" aria-labelledby="rs-title">
      ${shapes.map(([c, pos]) => `<span class="pointer-events-none absolute border-detail border-outline ${c} ${pos}" aria-hidden="true"></span>`).join('')}
      <span class="tile-icon mx-auto flex h-20 w-20 rounded-[24px] bg-amber shadow-hard">${icon('party-popper', 'h-10 w-10')}</span>
      <p class="mt-6"><span class="tag bg-mint">${esc(t('rs_firstEyebrow'))}</span></p>
      <h1 id="rs-title" class="display-lg mt-3" tabindex="-1">${esc(t('rs_congratsTitle'))}</h1>
      <p class="mx-auto mt-4 max-w-md text-lg leading-relaxed text-ink/80">${esc(t('rs_congratsBody').replace('{s}', secs))}</p>
      <div class="modal-actions !mt-9">
        <button type="button" class="btn btn-primary btn-lg" data-first="result">${esc(t('rs_congratsCta'))}${icon('arrow-right', 'h-5 w-5')}</button>
      </div>
    </section>`;
}

function renderFirstResult() {
  const focus = weakest(scores);
  return `
    <section class="mx-auto max-w-[880px]" aria-labelledby="rs-title">
      <p class="mt-4"><span class="tag bg-mint">${esc(t('rs_firstEyebrow'))}</span></p>
      <h1 id="rs-title" class="app-h1 mt-3" tabindex="-1">${esc(t('rs_firstTitle'))}</h1>
      <p class="mt-2 max-w-2xl text-ink/75">${esc(t('rs_firstLead'))}</p>
      ${metrics.simulated ? `<p class="note mt-5 flex items-start gap-2.5"><span class="hint-icon">${icon('info', 'h-4 w-4')}</span><span>${esc(t('rs_simulated'))}</span></p>` : ''}
      ${renderScores({ first: true })}
      <div class="app-card mt-6 flex flex-col gap-4 sm:flex-row sm:items-center">
        <span class="tile-icon h-12 w-12 bg-amber">${icon(focus === 'gesture' ? 'hand' : 'eye', 'h-6 w-6')}</span>
        <div class="min-w-0 flex-1">
          <h2 class="subheading">${esc(t('rs_firstFix').replace('{skill}', t(`rs_${focus}`)))}</h2>
          <p class="mt-1 text-[15px] leading-relaxed text-ink/80">${esc(t(`rs_tip_${focus}`))}</p>
        </div>
      </div>
      <div class="mt-10 flex flex-col items-center gap-3 text-center">
        <p class="text-meta text-ink/70">${esc(t('rs_prepItLead'))}</p>
      </div>
      <!-- Phones: pinned to the bottom edge, so the next step is always one tap away. -->
      <div class="ob-actions mt-3 flex justify-center">
        <button type="button" class="btn btn-primary btn-lg min-w-[220px] max-sm:w-full" data-first="prepit">${esc(t('rs_prepIt'))}${icon('arrow-right', 'h-5 w-5')}</button>
      </div>
    </section>`;
}

function renderFirst() {
  $('view').innerHTML = firstStage === 'congrats' ? renderCongrats() : renderFirstResult();
  refreshIcons();
  $('rs-title')?.focus({ preventScroll: true });
}

function render() {
  if (firstRun) return renderFirst();
  if (!metrics) {
    $('view').innerHTML = `
      <div class="app-card mx-auto mt-10 max-w-lg text-center">
        <span class="tile-icon mx-auto h-12 w-12 bg-amber">${icon('mic-off', 'h-6 w-6')}</span>
        <h1 class="subheading mt-4">${esc(t('rs_empty'))}</h1>
        <a href="practice.html" class="btn btn-primary mt-6">${esc(t('review_toToday'))}</a>
      </div>`;
    refreshIcons();
    return;
  }
  const m = metrics;
  const when = new Date(session.id || Date.now()).toLocaleString(getLang() === 'zh' ? 'zh-TW' : 'en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
  const chip = (txt) => `<span class="tag px-2.5 py-0.5 text-[12px] font-bold">${esc(txt)}</span>`;
  $('view').innerHTML = `
    <a href="${entry ? 'plan.html' : 'practice.html'}" class="link-back">${icon('arrow-left', 'h-4 w-4')}${esc(t(entry ? 'review_toProgress' : 'review_toToday'))}</a>
    <h1 class="app-h1 mt-3" tabindex="-1" id="rs-title">${esc(t('rs_title'))}</h1>
    <div class="mt-3 flex flex-wrap gap-2">
      ${chip(t(`fmt_${m.format || 'oneOnOne'}`))}${chip(t(`pers_${m.personality || 'warm'}`))}${chip(t(`iv_field_${m.field || 'marketing'}`))}
      ${chip(t('rs_metaQuestions').replace('{n}', (m.questions || []).length))}${chip(when)}
    </div>
    ${m.simulated ? `<p class="mt-4 flex items-start gap-2 rounded-corner border-detail border-outline bg-amber/40 p-3 text-[13px] font-semibold">${icon('info', 'h-4 w-4 shrink-0')}${esc(t('rs_simulated'))}</p>` : ''}
    ${renderScores()}
    ${renderGoal()}
    ${renderReplay()}
    ${renderQuestions()}
    ${renderHowContent()}
    ${renderNext()}
    ${renderActions()}`;
  refreshIcons();
  setupVideo();
}

let videoUrl = null;
async function setupVideo() {
  if (!session?.hasRecording) return;
  const blob = videoUrl ? null : await loadRecording(session.id);
  if (!videoUrl && blob) videoUrl = URL.createObjectURL(blob);
  if (!videoUrl) return;
  const v = $('replay');
  v.src = videoUrl;
  v.classList.remove('hidden');
  $('no-recording').hidden = true;
}

$('view').addEventListener('click', (e) => {
  const first = e.target.closest('[data-first]');
  if (first?.dataset.first === 'result') {
    firstStage = 'result';
    scrollTo({ top: 0 });
    renderFirst();
    return;
  }
  if (first?.dataset.first === 'prepit') {
    // Into the app: a short tour of the three pages, then the plan form.
    markOnboarded();
    log('first_result_done', { repId: session.id });
    location.href = 'practice.html?intro=1';
    return;
  }
  const seek = e.target.closest('[data-seek]');
  if (seek) {
    const v = $('replay');
    if (v && !v.classList.contains('hidden')) {
      v.currentTime = Number(seek.dataset.seek) || 0;
      v.play().catch(() => {});
    }
  }
  const drill = e.target.closest('[data-drill]');
  if (drill || e.target.closest('[data-again]')) {
    const m = metrics;
    const cfg = getConfig();
    saveConfig({
      ...defaultConfig,
      origin: 'practice',
      format: drill ? 'oneOnOne' : m.format,
      personality: drill ? 'warm' : m.personality,
      field: m.field,
      interviewSec: drill ? 60 : cfg.interviewSec || 180,
      timeLimit: drill ? 60 : cfg.timeLimit || cfg.interviewSec || 180,
      planned: false,
      drill: Boolean(drill),
      focus: drill ? drill.dataset.drill : null,
    });
    location.href = 'room.html';
  }
});

bootPage(render);
