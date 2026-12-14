import { t, pick, getLang } from './i18n.js';
import { analysisSteps, categoryScores, feedbackMarkers, audienceUnderstanding } from './data.js';
import { getSession, loadRecording, getConfig, getProfile, addHistory, historyEntry } from './store.js';
import { comparePrediction } from './goals.js';
import { activeSession, log } from './study.js';
import { hasMetrics, scoresFrom, markersFrom, firstFixFrom } from './insights.js';
import { bootPage, esc, icon, fmtTime, refreshIcons } from './ui.js';

const $ = (id) => document.getElementById(id);
// `?id=` reopens a past rep from Progress; otherwise this is the rep that just finished.
const reopenId = new URLSearchParams(location.search).get('id');
const entry = reopenId ? historyEntry(reopenId) : null;
const session = entry
  ? { id: entry.id, origin: entry.origin, situation: entry.situation, goalId: entry.goalId, durationSec: entry.seconds, hasRecording: Boolean(entry.hasRecording), metrics: entry.metrics }
  : getSession();
// Measured in the practice room when available; otherwise the prototype's sample data.
const metrics = hasMetrics(session) ? session.metrics : null;
const SCORES = metrics ? scoresFrom(metrics) : categoryScores;
const MARKERS = metrics ? markersFrom(metrics) : feedbackMarkers;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

let analysisStep = 0;
let analysisDone = false;
let selectedId = null;
let videoUrl = null;

const TONES = {
  positive: { icon: 'thumbs-up', fill: 'bg-mint', key: 'review_tone_positive' },
  warning: { icon: 'triangle-alert', fill: 'bg-amber', key: 'review_tone_warning' },
  critical: { icon: 'circle-alert', fill: 'bg-pink', key: 'review_tone_critical' },
};
const METER_FILLS = ['bg-accent', 'bg-pink', 'bg-amber', 'bg-mint', 'bg-accent'];

/* ---------- analysis (loading state) ---------- */
function renderAnalysis() {
  $('analysis-steps').innerHTML = analysisSteps
    .map((s, i) => {
      const done = i < analysisStep;
      return `
      <li class="flex items-center gap-3 rounded-corner border-detail border-outline ${done ? 'bg-field' : 'bg-panel'} px-4 py-2.5">
        <span class="tile-icon h-9 w-9 ${done ? 'bg-mint' : 'bg-ground'}">${icon(done ? 'check' : s.icon, 'h-4 w-4')}</span>
        <span class="flex-1 text-label font-semibold ${done ? '' : 'text-ink/70'}">${esc(t(s.key))}</span>
      </li>`;
    })
    .join('');
}

function runAnalysis() {
  if (analysisStep < analysisSteps.length) {
    analysisStep += 1;
    renderAnalysis();
    refreshIcons();
    setTimeout(runAnalysis, reduceMotion ? 120 : 350);
    return;
  }
  setTimeout(() => {
    analysisDone = true;
    $('analyzing').hidden = true;
    $('report').hidden = false;
    renderReport();
    refreshIcons();
    $('report-title').focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, 500);
}

/* ---------- report ---------- */
function renderScores() {
  const lang = getLang();
  $('scores').innerHTML = SCORES
    .map(
      (s, i) => s.score == null ? `
      <li class="panel-flat p-4 md:p-5">
        <p class="font-display text-4xl font-extrabold text-ink/40">—</p>
        <p class="mt-1 min-h-[2.6em] text-label font-semibold">${esc(pick(s, 'category', lang))}</p>
        <p class="mt-3 text-meta text-ink/70">${esc(t('review_notTracked'))}</p>
      </li>` : `
      <li class="panel-flat p-4 md:p-5">
        <p class="font-display text-4xl font-extrabold tabular-nums">${s.score}</p>
        <p class="mt-1 min-h-[2.6em] text-label font-semibold">${esc(pick(s, 'category', lang))}</p>
        <div class="meter mt-3" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${s.score}" aria-label="${esc(pick(s, 'category', lang))}">
          <span class="${METER_FILLS[i]}" style="width:${s.score}%"></span>
        </div>
      </li>`,
    )
    .join('');
}

function renderMarkers() {
  const lang = getLang();
  if (!MARKERS.length) {
    $('markers').innerHTML = `<li class="rounded-corner border-detail border-dashed border-rule p-4 text-center text-meta text-ink/70">${esc(t('review_noMoments'))}</li>`;
    return;
  }
  $('markers').innerHTML = MARKERS
    .map((m) => {
      const tone = TONES[m.tone];
      const active = m.id === selectedId;
      return `
      <li>
        <button type="button" data-marker="${m.id}" aria-pressed="${active}"
          class="option w-full !items-start text-left ${active ? '!bg-selection' : ''}" style="${active ? 'box-shadow:4px 4px 0 0 var(--dp-color-accent)' : ''}">
          <span class="tile-icon h-10 w-10 ${tone.fill}">${icon(tone.icon, 'h-5 w-5')}</span>
          <span class="min-w-0">
            <span class="flex flex-wrap items-center gap-2 text-meta">
              <span class="font-display font-extrabold tabular-nums text-accent">${fmtTime(m.timestamp)}</span>
              <span class="font-semibold text-ink/75">${esc(t(tone.key))}</span>
            </span>
            <span class="mt-0.5 block font-display text-base font-bold">${esc(pick(m, 'title', lang))}</span>
          </span>
        </button>
      </li>`;
    })
    .join('');
}

function renderDetail() {
  const lang = getLang();
  const m = MARKERS.find((x) => x.id === selectedId);
  const el = $('marker-detail');
  if (!m) {
    el.innerHTML = `
      <div class="flex h-full min-h-[220px] flex-col items-center justify-center gap-3 text-center text-ink/75">
        ${icon('mouse-pointer-click', 'h-8 w-8')}
        <p class="max-w-xs text-label">${esc(t('review_pickMarker'))}</p>
      </div>`;
    return;
  }
  const tone = TONES[m.tone];
  const block = (label, text, fill) => `
    <div class="rounded-corner border-detail border-outline ${fill} p-4">
      <p class="text-meta font-bold uppercase tracking-[0.08em]">${esc(label)}</p>
      <p class="mt-1 leading-relaxed">${esc(text)}</p>
    </div>`;
  el.innerHTML = `
    <p class="flex flex-wrap items-center gap-2 text-meta font-semibold text-ink/75">
      <span class="chip ${tone.fill}">${icon(tone.icon, 'h-3.5 w-3.5')}${esc(t(tone.key))}</span>
      <span>${esc(pick(m, 'category', lang))}</span>
      <span class="font-display font-extrabold tabular-nums text-accent">${fmtTime(m.timestamp)}</span>
    </p>
    <h3 class="subheading mt-3 !text-xl">${esc(pick(m, 'title', lang))}</h3>
    <div class="mt-5 grid gap-3">
      ${block(t('review_whatHappened'), pick(m, 'whatHappened', lang), 'bg-panel')}
      ${block(t('review_whyItMatters'), pick(m, 'whyItMatters', lang), 'bg-panel')}
      ${block(t('review_tryNext'), pick(m, 'tryNextTime', lang), 'bg-field')}
    </div>`;
}

function renderUnderstanding() {
  const lang = getLang();
  const u = audienceUnderstanding;
  const item = (iconName, fill, label, text) => `
    <li class="flex items-start gap-3">
      <span class="tile-icon h-9 w-9 ${fill}">${icon(iconName, 'h-4 w-4')}</span>
      <span><span class="block text-meta font-bold uppercase tracking-[0.08em] text-ink/75">${esc(label)}</span><span class="mt-0.5 block">${esc(text)}</span></span>
    </li>`;
  $('understanding').innerHTML = `
    <div class="grid gap-8 md:grid-cols-[220px_minmax(0,1fr)] md:items-start">
      <div class="text-center">
        <div class="mx-auto flex h-40 w-40 items-center justify-center rounded-full border-line border-outline bg-panel shadow-hard-accent">
          <span class="font-display text-5xl font-extrabold tabular-nums">${u.understandingScore}%</span>
        </div>
        <p class="mt-5 text-label font-bold">${esc(t('review_estimated'))}</p>
        <p class="text-meta text-ink/75">${esc(t('review_aiEstimated'))}</p>
      </div>
      <div>
        <ul class="grid gap-4 sm:grid-cols-2">
          ${item('lightbulb', 'bg-selection', t('review_mainIdea'), pick(u, 'mainIdea', lang))}
          ${item('thumbs-up', 'bg-mint', t('review_remembered'), pick(u, 'whatTheyRemembered', lang))}
          ${item('circle-alert', 'bg-amber', t('review_missed'), pick(u, 'whatTheyMissed', lang))}
          ${item('triangle-alert', 'bg-pink', t('review_confused'), pick(u, 'whatConfusedThem', lang))}
        </ul>
        <h3 class="mt-8 text-label font-bold">${esc(t('review_questionsTitle'))}</h3>
        <ol class="mt-3 grid gap-5 sm:grid-cols-3">
          ${(lang === 'en' ? u.questionsEn : u.questions)
            .map((q, i) => `<li class="speech text-label font-semibold"><span class="sr-only">Q${i + 1}. </span>“${esc(q)}”</li>`)
            .join('')}
        </ol>
      </div>
    </div>`;
}

function renderPlayState() {
  const v = $('replay');
  const playing = !v.paused && !v.ended;
  $('play-icon').innerHTML = icon(playing ? 'pause' : 'play', 'h-7 w-7');
  $('play-label').textContent = playing ? t('review_pauseVideo') : t('review_play');
  $('btn-play').closest('#play-wrap').classList.toggle('opacity-0', playing);
  refreshIcons();
}

/* ---------- first rep after onboarding ---------- */
const isWarmup = entry ? entry.origin === 'onboarding' : getConfig().challengeId === 'warmup';
const showFix = isWarmup || Boolean(metrics);
const prediction = getProfile()?.answers?.predict?.value || null;

/** The marker that answers the worry the user named first (simulated data for now). */
function firstFixMarker() {
  if (metrics) return firstFixFrom(metrics, MARKERS);
  const byGuess = { notes: 'm1', nervous: 'm1', ramble: 'm3', blank: 'm3' };
  const id = byGuess[prediction] || 'm1';
  const m = feedbackMarkers.find((x) => x.id === id);
  const dur = session.durationSec || 60;
  const warm = {
    m1: {
      whatHappened: '你有大約 8 秒視線往下，沒有看鏡頭。',
      whatHappenedEn: 'You looked down, away from the camera, for about 8 seconds.',
      tryNextTime: '想事情可以停一下，但說話時把視線帶回鏡頭。',
      tryNextTimeEn: 'Pause to think if you need to — then bring your eyes back to the camera while you speak.',
    },
    m3: {
      whatHappened: '你先講了很多細節，到最後才說出重點。',
      whatHappenedEn: 'You gave a lot of detail before you got to your main point.',
      tryNextTime: '第一句就說結論，再用一個例子支持。',
      tryNextTimeEn: 'Lead with your point in the first sentence, then back it with one example.',
    },
  }[id];
  // Keep the moment inside the recording: the warm-up is only a minute long.
  return { ...m, ...warm, timestamp: Math.max(3, Math.min(m.timestamp, Math.round(dur * 0.55))) };
}

function renderFirstFix() {
  const el = $('first-fix');
  if (!showFix) return;
  const lang = getLang();
  const m = firstFixMarker();
  el.hidden = false;
  el.innerHTML = `
    <div class="book px-5 pb-7 pt-11 md:px-9 md:pb-9">
      <span class="book-tab bg-pink">${icon('crosshair', 'h-4 w-4')}<span>${esc(t('rv_fixTab'))}</span></span>
      <p class="text-ink/80">${esc(t('rv_fixLead'))}</p>
      <div class="mt-5 grid gap-6 md:grid-cols-[minmax(0,1fr)_auto] md:items-end">
        <div>
          <p class="flex flex-wrap items-center gap-2 text-meta font-semibold text-ink/75">
            <span class="chip bg-amber">${esc(pick(m, 'category', lang))}</span>
            <span class="font-display font-extrabold tabular-nums text-accent">${fmtTime(m.timestamp)}</span>
          </p>
          <h2 id="first-fix-title" class="heading mt-3">${esc(pick(m, 'title', lang))}</h2>
          <p class="mt-2 leading-relaxed">${esc(pick(m, 'whatHappened', lang))}</p>
          <p class="mt-3 rounded-corner border-detail border-outline bg-field p-3 font-semibold">${icon('arrow-right', 'mr-1 inline h-4 w-4')}${esc(pick(m, 'tryNextTime', lang))}</p>
        </div>
        <div class="flex flex-col gap-3 md:items-end">
          ${videoUrl ? `<button type="button" id="btn-jump" data-at="${m.timestamp}" class="btn btn-secondary">${icon('play', 'h-5 w-5')}${esc(t('rv_jump'))}</button>` : ''}
          ${fromOnboarding ? `<a href="plan.html?setup=1" class="btn btn-primary btn-lg">${icon('calendar-check', 'h-5 w-5')}${esc(t('review_buildPlan'))}</a>` : ''}
          ${entry ? '' : `<a href="room.html" class="btn ${fromOnboarding ? 'btn-secondary' : 'btn-primary btn-lg'}">${icon('rotate-ccw', 'h-5 w-5')}${esc(t('rv_retryNow'))}</a>`}
        </div>
      </div>
      ${guessLine(m)}
      ${entry ? '' : `<p class="mt-4 text-meta text-ink/75">${esc(t('rv_retryNote'))}</p>`}
    </div>`;
}

/** On the warm-up: the user's guess from onboarding, set against what was measured. */
function guessLine(m) {
  if (!isWarmup || !prediction) return '';
  const verdict = comparePrediction(prediction, m.type);
  const labels = {
    notes: { en: 'Looking at my notes', zh: '一直看稿' },
    ramble: { en: 'Rambling', zh: '講太多、重點太晚' },
    blank: { en: 'Going blank', zh: '腦袋空白、停頓太久' },
    nervous: { en: 'Sounding nervous', zh: '聽起來很緊張' },
  };
  const guess = labels[prediction] ? (getLang() === 'en' ? labels[prediction].en : labels[prediction].zh) : '';
  const text = {
    match: t('ob_guessMatch'),
    miss: t('ob_guessMiss').replace('{guess}', guess),
    unmeasured: t('ob_guessUnmeasured').replace('{guess}', guess),
    open: t('ob_guessOpen'),
  }[verdict];
  const fill = { match: 'bg-mint', miss: 'bg-amber', unmeasured: 'bg-ground', open: 'bg-selection' }[verdict];
  return `<p class="mt-5 flex items-start gap-2 rounded-corner border-detail border-outline ${fill} p-3 text-label">${icon('lightbulb', 'mt-0.5 h-4 w-4 shrink-0')}<span>${esc(text)}</span></p>`;
}

function renderInvite() {
  const el = $('invite');
  if (!isWarmup) return;
  el.hidden = false;
  el.innerHTML = `
    <div class="flex flex-col gap-5 rounded-[30px] border-line border-outline bg-selection p-6 md:flex-row md:items-center md:p-8">
      <span class="tile-icon h-14 w-14 bg-mint">${icon('users', 'h-7 w-7')}</span>
      <div class="min-w-0 flex-1">
        <h2 id="invite-title" class="subheading">${esc(t('rv_inviteTitle'))}</h2>
        <p class="mt-1 leading-relaxed text-ink/85">${esc(t('rv_inviteBody'))}</p>
      </div>
      <button type="button" id="btn-invite" class="btn btn-secondary shrink-0">${icon('link', 'h-5 w-5')}<span id="invite-label">${esc(t('rv_inviteCopy'))}</span></button>
    </div>`;
}

document.addEventListener('click', async (e) => {
  const jump = e.target.closest('#btn-jump');
  if (jump) {
    $('replay').scrollIntoView({ block: 'center' });
    return seekTo(Number(jump.dataset.at));
  }
  if (e.target.closest('#btn-invite')) {
    const url = new URL('index.html', location.href).href;
    try {
      await navigator.clipboard.writeText(url);
    } catch {
      window.prompt(t('rv_inviteCopy'), url);
    }
    $('invite-label').textContent = t('rv_inviteCopied');
  }
});

/* Attention over time, with the moments that moved it. */
function renderAttention() {
  const el = $('attention-chart');
  if (!metrics || metrics.attention.length < 3) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  const a = metrics.attention;
  const W = 600;
  const H = 120;
  const x = (i) => (i / (a.length - 1)) * W;
  const y = (v) => H - (v / 100) * H;
  const line = a.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const dots = MARKERS.map((m) => {
    const i = Math.min(a.length - 1, Math.max(0, m.timestamp));
    const fill = { positive: 'var(--dp-color-accent-fresh)', warning: 'var(--dp-color-accent-warm)', critical: 'var(--dp-color-accent-secondary)' }[m.tone];
    return `<circle cx="${x(i).toFixed(1)}" cy="${y(a[i]).toFixed(1)}" r="6" fill="${fill}" stroke="var(--dp-color-outline)" stroke-width="2"><title>${fmtTime(m.timestamp)} ${esc(pick(m, 'title', getLang()))}</title></circle>`;
  }).join('');
  el.innerHTML = `
    <div class="flex flex-wrap items-baseline justify-between gap-2">
      <h3 class="subheading">${esc(t('review_attentionTitle'))}</h3>
      <p class="text-meta text-ink/75">${esc(t('review_attentionNote').replace('{left}', metrics.left).replace('{total}', metrics.total))}</p>
    </div>
    <svg viewBox="-8 -8 ${W + 16} ${H + 16}" class="mt-4 h-36 w-full" preserveAspectRatio="none" role="img" aria-label="${esc(t('review_attentionTitle'))}">
      <line x1="0" y1="${y(50)}" x2="${W}" y2="${y(50)}" stroke="var(--dp-color-rule-muted)" stroke-dasharray="6 6" vector-effect="non-scaling-stroke" />
      <path d="${line}" fill="none" stroke="var(--dp-color-accent)" stroke-width="3" vector-effect="non-scaling-stroke" stroke-linejoin="round" />
      ${dots}
    </svg>
    <div class="mt-1 flex justify-between text-meta tabular-nums text-ink/70"><span>00:00</span><span>${fmtTime(a.length - 1)}</span></div>`;
}

/* Where this review sits in the product: the end of onboarding, or one rep among many. */
const fromOnboarding = !entry && (session.origin || (isWarmup ? 'onboarding' : '')) === 'onboarding';
function renderActions() {
  const top = fromOnboarding ? ['plan.html?setup=1', 'review_buildPlan'] : entry ? ['plan.html', 'review_toProgress'] : ['practice.html', 'review_toToday'];
  $('top-link').setAttribute('href', top[0]);
  $('top-label').textContent = t(top[1]);
  if (fromOnboarding) {
    $('actions').innerHTML = `
      <a href="plan.html?setup=1" class="btn btn-primary btn-lg">${icon('calendar-check', 'h-5 w-5')}${esc(t('review_buildPlan'))}</a>
      <a href="room.html" class="btn btn-secondary">${icon('rotate-ccw', 'h-5 w-5')}${esc(t('rv_retryNow'))}</a>`;
  } else if (entry) {
    $('actions').innerHTML = `
      <a href="plan.html" class="btn btn-primary">${esc(t('review_toProgress'))}</a>
      <a href="practice.html" class="link-back">${esc(t('review_toToday'))}</a>`;
  } else {
    $('actions').innerHTML = `
      <a href="room.html" class="btn btn-primary btn-lg">${icon('rotate-ccw', 'h-5 w-5')}${esc(t('rv_retryNow'))}</a>
      <a href="prep-note.html" class="btn btn-secondary">${icon('book-open', 'h-5 w-5')}${esc(t('review_prepNote'))}</a>
      <a href="practice.html" class="link-back">${esc(t('review_toToday'))}</a>`;
  }
}

/* Keep a short summary of every measured rep for the hub (once per session). */
(function recordHistory() {
  if (entry || !metrics || !session.id) return;
  const fix = firstFixFrom(metrics, MARKERS);
  // Study sessions: log each rep once, even if the review page is reloaded.
  if (!activeSession()?.events.some((e) => e.type === 'rep_result' && e.repId === session.id))
    log('rep_result', { repId: session.id, origin: session.origin, seconds: metrics.seconds, eyePct: metrics.eyePct, notesPct: metrics.notesPct, fix: fix.type, simulated: metrics.simulated });
  addHistory({
    id: session.id,
    at: session.id,
    origin: session.origin,
    situation: session.situation,
    goalId: session.goalId || null,
    planned: Boolean(session.planned),
    drill: Boolean(session.drill),
    hasRecording: Boolean(session.hasRecording),
    metrics,
    venue: metrics.venue,
    seconds: metrics.seconds,
    eyePct: metrics.eyePct,
    notesPct: metrics.notesPct,
    attentionEnd: metrics.attentionEnd,
    left: metrics.left,
    endedByRoom: metrics.endedByRoom,
    simulated: metrics.simulated,
    fix: { type: fix.type, title: fix.title, titleEn: fix.titleEn },
  });
})();

function renderReport() {
  $('duration-text').textContent = fmtTime(session.durationSec || 0);
  renderActions();
  if (metrics) $('review-note').textContent = metrics.simulated ? t('review_measuredSim') : t('review_measured');
  renderAttention();
  // Understanding needs speech analysis, which the room does not do yet: hide the sample data next to real numbers.
  if (metrics) document.querySelector('[aria-labelledby="understanding-title"]').hidden = true;
  renderFirstFix();
  renderScores();
  renderMarkers();
  renderDetail();
  renderUnderstanding();
  if (videoUrl) renderPlayState();
}

/* ---------- video ---------- */
async function setupVideo() {
  if (!session.hasRecording) return;
  const blob = await loadRecording(session.id);
  if (!blob) return;
  videoUrl = URL.createObjectURL(blob);
  const v = $('replay');
  v.src = videoUrl;
  v.classList.remove('hidden');
  $('no-recording').hidden = true;
  $('play-wrap').hidden = false;
  $('video-time').classList.remove('hidden');
  v.addEventListener('timeupdate', () => ($('video-time').textContent = fmtTime(v.currentTime)));
  ['play', 'pause', 'ended'].forEach((ev) => v.addEventListener(ev, renderPlayState));
  v.addEventListener('click', () => (v.paused ? v.play() : v.pause()));
  $('btn-play').addEventListener('click', () => (v.paused ? v.play() : v.pause()));
  renderPlayState();
}

function seekTo(seconds) {
  const v = $('replay');
  if (!videoUrl) return;
  v.currentTime = Math.max(0, seconds - 3);
  v.play().catch(() => {});
}

$('markers').addEventListener('click', (e) => {
  const b = e.target.closest('[data-marker]');
  if (!b) return;
  selectedId = b.dataset.marker;
  renderMarkers();
  renderDetail();
  refreshIcons();
  document.querySelector(`[data-marker="${selectedId}"]`)?.focus();
  const m = MARKERS.find((x) => x.id === selectedId);
  if (m) seekTo(m.timestamp);
});

window.addEventListener('pagehide', () => videoUrl && URL.revokeObjectURL(videoUrl));

bootPage(() => {
  if (analysisDone) renderReport();
  else renderAnalysis();
});
setupVideo();
runAnalysis();
