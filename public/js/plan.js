// Plan: the form that builds the practice plan (?setup=1 after the first interview, ?edit=1 later)
// and the overview (plan summary, progress, recordings and results, prep list, the locked aha report).
import { t, getLang } from './i18n.js';
import { getPlan, savePlan, getProfile, saveProfile, getHistory, markOnboarded, saveCv, addPastPlan } from './store.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';
import { makePlan, buildPath, daysLeft, suggestedPerWeek, isoDay, FORMATS, PER_WEEK, SESSION_MINUTES } from './plan-core.js';
import { FIELDS } from './questions.js';
import { log } from './study.js';
import { scoreSession, compareFirstLatest, scoreTrend } from './result-core.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const setup = params.get('setup') === '1';
let editing = setup || params.get('edit') === '1' || !getPlan();
const today = isoDay(Date.now());

const profile = getProfile() || {};
const fieldGuess = profile.answers?.field || 'marketing';

/* The draft the form edits. */
let draft = (() => {
  const p = getPlan();
  return p
    ? { ...p, noDate: !p.date }
    : makePlan({ field: fieldGuess, formats: ['oneOnOne'], personality: 'mixed', sessionMin: 5, purpose: profile.answers?.purpose });
})();
let cvFile = null;
let errors = {};

const fmtDate = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'zh-TW', { month: 'short', day: 'numeric', weekday: 'short' });
};

/* ---------- form ---------- */
const radio = (name, value, checked, label, extra = '') => `
  <label class="option !px-3.5 !py-2.5">
    <input type="radio" name="${name}" value="${esc(value)}" class="sr-only" ${checked ? 'checked' : ''} />
    <span>${esc(label)}</span>${extra}
  </label>`;
const check = (name, value, checked, label, note = '') => `
  <label class="option !px-3.5 !py-2.5">
    <input type="checkbox" name="${name}" value="${esc(value)}" class="sr-only" ${checked ? 'checked' : ''} />
    <span class="min-w-0"><span class="block">${esc(label)}</span>${note ? `<span class="block text-[12px] font-medium text-ink/65">${esc(note)}</span>` : ''}</span>
    <span class="check-mark">${icon('check', 'h-3.5 w-3.5')}</span>
  </label>`;
const group = (title, body, { id, help = '', optional = false, err = '', top = false } = {}) => `
  <fieldset class="${top ? '' : 'border-t-2 border-dashed border-rule pt-5'}" ${id ? `id="${id}"` : ''}>
    <legend class="float-left w-full font-display text-lg font-extrabold">${esc(title)}${optional ? ` <span class="text-meta font-semibold text-ink/60">(${esc(t('pl_optional'))})</span>` : ''}</legend>
    ${help ? `<p class="clear-both pt-1 text-meta text-ink/70">${esc(help)}</p>` : ''}
    <div class="clear-both pt-3">${body}</div>
    ${err ? `<p class="mt-2 text-meta font-bold text-[#c2264b]" role="alert">${esc(err)}</p>` : ''}
  </fieldset>`;

function previewText() {
  const plan = makePlan(draft);
  const n = buildPath(plan, [], Date.now()).length;
  return plan.date ? t('pl_preview').replace('{n}', n).replace('{date}', fmtDate(plan.date)) : t('pl_previewNoDate').replace('{n}', n);
}

function renderForm() {
  const best = suggestedPerWeek(draft.date);
  const fields = ['marketing', ...FIELDS.filter((f) => f !== 'marketing')];
  return `
    <form id="plan-form" class="mx-auto max-w-[720px]" novalidate>
      <p class="eyebrow">${esc(t('nav_plan'))}</p>
      <h1 class="app-h1 mt-1">${esc(t('pl_formTitle'))}</h1>
      <p class="mt-2 max-w-xl text-ink/80">${esc(t(setup ? 'pl_formFromReview' : 'pl_formLead'))}</p>

      <div class="app-card mt-6 space-y-6">
        ${group(
          t('pl_date'),
          `<div class="flex flex-col gap-3 sm:flex-row sm:items-center">
            <label for="f-date" class="sr-only">${esc(t('pl_date'))}</label>
            <input type="date" id="f-date" class="field sm:max-w-[240px]" min="${today}" value="${esc(draft.date || '')}" ${draft.noDate ? 'disabled' : ''} />
            ${check('noDate', '1', draft.noDate, t('pl_noDate'))}
          </div>`,
          { id: 'g-date', err: errors.date, top: true },
        )}
        <div class="grid gap-6 sm:grid-cols-2">
          ${group(t('pl_company'), `<input id="f-company" class="field" maxlength="60" placeholder="${esc(t('pl_companyPh'))}" value="${esc(draft.company)}" aria-label="${esc(t('pl_company'))}" />`, { optional: true })}
          ${group(t('pl_role'), `<input id="f-role" class="field" maxlength="60" placeholder="${esc(t('pl_rolePh'))}" value="${esc(draft.role)}" aria-label="${esc(t('pl_role'))}" />`, { optional: true })}
        </div>
        ${group(t('pl_field'), `<div class="flex flex-wrap gap-2">${fields.map((f) => radio('field', f, draft.field === f, t(`iv_field_${f}`))).join('')}</div>`)}
        ${group(
          t('pl_formats'),
          `<div class="grid gap-2 sm:grid-cols-3">${FORMATS.map((f) => check('formats', f, draft.formats.includes(f), t(`fmt_${f}`), f === 'group' ? t('fmt_groupNote') : '')).join('')}</div>`,
          { id: 'g-formats', help: t('pl_formatsHelp'), err: errors.formats },
        )}
        ${group(t('pl_persona'), `<div class="flex flex-wrap gap-2">${['mixed', 'warm', 'strict'].map((p) => radio('personality', p, draft.personality === p, t(`pl_persona_${p}`))).join('')}</div>`)}
        <div class="grid gap-6 sm:grid-cols-2">
          ${group(
            t('pl_perWeek'),
            `<div class="flex flex-wrap gap-2">${PER_WEEK.map((n) =>
              radio('perWeek', n, Number(draft.perWeek) === n, String(n), n === best ? `<span class="rounded-full bg-amber px-1.5 text-[11px] font-bold">${esc(t('pl_suggested'))}</span>` : ''),
            ).join('')}</div>`,
          )}
          ${group(t('pl_length'), `<div class="flex flex-wrap gap-2">${SESSION_MINUTES.map((m) => radio('sessionMin', m, Number(draft.sessionMin) === m, t('pr_min').replace('{n}', m))).join('')}</div>`)}
        </div>
        ${group(
          t('pl_cv'),
          `<div class="flex flex-wrap items-center gap-3">
            <label class="btn btn-secondary btn-sm cursor-pointer">${icon('file-up', 'h-4 w-4')}<span>${esc(t('pl_cvPick'))}</span>
              <input type="file" id="f-cv" accept="application/pdf" class="sr-only" /></label>
            ${draft.cvName ? `<span class="inline-flex items-center gap-2 rounded-full border-2 border-outline bg-selection px-3 py-1 text-meta font-semibold">${icon('file-text', 'h-4 w-4')}${esc(draft.cvName)}</span>
              <button type="button" id="btn-cv-remove" class="link-back text-meta">${esc(t('pl_cvRemove'))}</button>` : ''}
          </div>`,
          { optional: true, help: t('pl_cvHelp') },
        )}
      </div>

      <div class="sticky bottom-20 z-10 mt-6 flex items-center justify-between gap-3 rounded-[18px] border-line border-outline bg-amber p-3 shadow-hard sm:p-4 lg:bottom-4">
        <p class="flex min-w-0 items-center gap-2 text-meta font-bold sm:text-base" id="preview" aria-live="polite">${icon('route', 'hidden h-5 w-5 shrink-0 sm:block')}<span>${esc(previewText())}</span></p>
        <div class="flex items-center gap-3">
          ${getPlan() && !setup ? `<a href="plan.html" class="link-back hidden sm:inline-flex">${esc(t('pl_cancel'))}</a>` : ''}
          <button type="submit" class="btn btn-primary shrink-0 whitespace-nowrap">${icon('check', 'h-5 w-5')}${esc(t(getPlan() && !setup ? 'pl_saveEdit' : 'pl_save'))}</button>
        </div>
      </div>
    </form>`;
}

function readForm() {
  const f = $('plan-form');
  const val = (name) => f.querySelector(`input[name="${name}"]:checked`)?.value;
  draft.noDate = Boolean(val('noDate'));
  draft.date = draft.noDate ? null : $('f-date').value || null;
  draft.company = $('f-company').value;
  draft.role = $('f-role').value;
  draft.field = val('field') || draft.field;
  draft.formats = [...f.querySelectorAll('input[name="formats"]:checked')].map((x) => x.value);
  draft.personality = val('personality') || draft.personality;
  draft.perWeek = Number(val('perWeek')) || draft.perWeek;
  draft.sessionMin = Number(val('sessionMin')) || draft.sessionMin;
}

function validate() {
  errors = {};
  if (!draft.noDate && (!draft.date || draft.date < today)) errors.date = t('pl_dateErr');
  if (!draft.formats.length) errors.formats = t('pl_formatErr');
  return !Object.keys(errors).length;
}

async function submit() {
  readForm();
  if (!validate()) {
    render();
    document.querySelector('[role="alert"]')?.closest('fieldset')?.scrollIntoView({ block: 'center' });
    return;
  }
  let old = getPlan();
  // A finished plan is kept for the profile, and the new one starts a fresh path.
  if (old && buildPath(old, getHistory()).every((n) => n.status === 'done')) {
    addPastPlan(old);
    old = null;
  }
  // Editing keeps the start of the path, so finished sessions stay finished.
  const plan = { ...makePlan({ ...draft, createdAt: old?.createdAt, detailed: true }), prepDone: old?.prepDone || [] };
  savePlan(plan);
  if (cvFile) await saveCv(cvFile);
  else if (!plan.cvName) await saveCv(null);
  saveProfile({ ...(getProfile() || {}), answers: { ...(getProfile()?.answers || {}), field: plan.field } });
  markOnboarded();
  log('plan_saved', { setup, sessions: buildPath(plan).length, formats: plan.formats.join('+'), perWeek: plan.perWeek, hasDate: Boolean(plan.date), cv: Boolean(plan.cvName) });
  location.href = setup ? 'practice.html?welcome=1' : 'plan.html';
}

/* ---------- overview ---------- */
function stat(iconName, label, value, tint = 'bg-selection') {
  return `
    <div class="flex items-start gap-3 rounded-corner border-detail border-outline bg-panel p-3.5">
      <span class="tile-icon h-9 w-9 ${tint}">${icon(iconName, 'h-4 w-4')}</span>
      <div class="min-w-0"><p class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(label)}</p><p class="mt-0.5 font-semibold">${esc(value)}</p></div>
    </div>`;
}

function renderOverview() {
  const plan = getPlan();
  const history = getHistory();
  const path = buildPath(plan, history);
  const done = path.filter((n) => n.status === 'done').length;
  const d = daysLeft(plan);
  const when = plan.date ? `${fmtDate(plan.date)}${d != null && d >= 0 ? ` · ${d === 0 ? t('pr_today') : (d === 1 ? t('pr_dayLeft') : t('pr_daysLeft')).replace('{n}', d)}` : ''}` : t('pr_noDate');
  const target = [plan.role, plan.company].filter(Boolean).join(' · ') || t(`iv_field_${plan.field}`);
  const interviews = history.filter((h) => h.metrics);
  const first = interviews.at(-1);
  const kept = [...interviews.slice(0, 3), ...(first && !interviews.slice(0, 3).includes(first) ? [first] : [])];
  const tag = (h) =>
    h === first ? ['bg-amber', t('pl_firstTag')] : h.planned ? ['bg-selection', t('pl_planned')] : ['bg-ground', t('pl_freeTag')];
  const prepDone = new Set(plan.prepDone || []);
  const aha = compareFirstLatest(history);
  const eve = d != null && d >= 0 && d <= 1;

  return `
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="app-h1">${esc(t('pl_title'))}</h1>
        <p class="mt-1 text-ink/75">${esc(target)}</p>
      </div>
      <a href="plan.html?edit=1" class="btn btn-secondary btn-sm">${icon('pencil', 'h-4 w-4')}${esc(t('pl_edit'))}</a>
    </div>

    <div class="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div class="space-y-5">
        <section class="app-card" aria-labelledby="sum-title">
          <h2 id="sum-title" class="subheading">${esc(t('pl_summary'))}</h2>
          <div class="mt-4 grid gap-3 sm:grid-cols-2">
            ${stat('calendar', t('pl_date'), when, 'bg-amber')}
            ${stat('users', t('pl_formatsShort'), plan.formats.map((f) => t(`fmt_${f}`)).join(getLang() === 'en' ? ', ' : '、'))}
            ${stat('smile', t('pl_personaShort'), t(`pl_persona_${plan.personality}`))}
            ${stat('repeat', t('pl_rhythm'), t('pl_rhythmValue').replace('{n}', plan.perWeek).replace('{min}', plan.sessionMin))}
          </div>
          <div class="mt-5">
            <div class="flex items-baseline justify-between gap-2"><p class="text-label font-bold">${esc(t('pl_progress'))}</p><p class="text-meta font-semibold tabular-nums text-ink/75">${esc(t('pl_progressValue').replace('{done}', done).replace('{total}', path.length))}</p></div>
            <div class="meter mt-2"><span class="bg-accent" style="width:${path.length ? (done / path.length) * 100 : 0}%"></span></div>
          </div>
        </section>

        <section class="app-card" aria-labelledby="rec-title">
          <h2 id="rec-title" class="subheading">${esc(t('pl_sessions'))}</h2>
          <p class="mt-1 text-meta text-ink/70">${esc(t('pl_sessionsLead'))}</p>
          ${
            kept.length
              ? `<ul class="mt-4 space-y-2.5">${kept
                  .map((h) => {
                    const [tint, label] = tag(h);
                    const m = h.metrics || {};
                    const date = new Date(h.at).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'zh-TW', { month: 'short', day: 'numeric' });
                    return `<li><a href="review.html?id=${esc(h.id)}" class="flex items-center gap-3 rounded-corner border-detail border-outline bg-panel p-3 hover:bg-selection">
                      <span class="tile-icon h-10 w-10 ${tint}">${icon(h.hasRecording ? 'video' : 'file-text', 'h-4 w-4')}</span>
                      <span class="min-w-0 flex-1">
                        <span class="flex flex-wrap items-center gap-1.5"><span class="font-semibold">${esc(date)}</span><span class="rounded-full border-2 border-outline ${tint} px-1.5 text-[11px] font-bold">${esc(label)}</span>
                          <span class="text-meta text-ink/65">${esc(t(`fmt_${m.format || 'oneOnOne'}`))}</span></span>
                        <span class="mt-0.5 block text-meta tabular-nums text-ink/75">${esc(t('rs_total'))} ${m.questions ? scoreSession(m).total : '–'} · ${esc(t('pl_gesture'))} ${m.gesturePct ?? '–'}% · ${esc(t('pl_eye'))} ${m.eyePct ?? '–'}%</span>
                      </span>
                      ${icon('chevron-right', 'h-5 w-5')}
                    </a></li>`;
                  })
                  .join('')}</ul>`
              : `<p class="mt-4 rounded-corner border-2 border-dashed border-rule p-4 text-center text-meta text-ink/70">${esc(t('pl_sessionsEmpty'))}</p>`
          }
        </section>
        ${renderTrend(history)}
      </div>

      <div class="space-y-5">
        <section class="app-card ${eve && aha ? '!bg-amber/30' : ''}" aria-labelledby="aha-title">
          <div class="flex items-center gap-3"><span class="tile-icon h-10 w-10 bg-pink">${icon('sparkles', 'h-5 w-5')}</span><h2 id="aha-title" class="subheading">${esc(t('pl_aha'))}</h2></div>
          <p class="mt-2 text-meta leading-relaxed text-ink/80">${esc(t(aha ? (eve ? 'pl_ahaEve' : 'pl_ahaReady') : 'pl_ahaBody'))}</p>
          ${
            aha
              ? `<div class="mt-4 grid grid-cols-2 gap-2 text-center">
                  <div class="rounded-corner border-detail border-outline bg-field p-3"><p class="text-[12px] font-bold text-ink/65">${esc(t('ah_first'))}</p><p class="font-display text-2xl font-extrabold tabular-nums">${aha.before.total}</p></div>
                  <div class="rounded-corner border-detail border-outline bg-mint/50 p-3"><p class="text-[12px] font-bold text-ink/65">${esc(t('ah_latest'))}</p><p class="font-display text-2xl font-extrabold tabular-nums">${aha.after.total}</p></div>
                </div>
                <a href="aha.html" class="btn btn-primary btn-sm mt-4">${icon('arrow-right', 'h-4 w-4')}${esc(t('rs_ahaGo'))}</a>`
              : `<div class="mt-4 grid grid-cols-2 gap-2" aria-hidden="true">
                  <div class="flex aspect-video items-center justify-center rounded-corner border-detail border-outline bg-field">${icon('video', 'h-5 w-5 text-ink/40')}</div>
                  <div class="flex aspect-video items-center justify-center rounded-corner border-detail border-outline bg-ground">${icon('lock', 'h-5 w-5 text-ink/40')}</div>
                </div>
                <p class="mt-3 inline-flex items-center gap-1.5 rounded-full border-2 border-outline bg-ground px-2.5 py-0.5 text-[12px] font-bold">${icon('lock', 'h-3.5 w-3.5')}${esc(t('pl_ahaLocked'))}</p>`
          }
        </section>

        <section class="app-card" aria-labelledby="prep-title">
          <h2 id="prep-title" class="subheading">${esc(t('pl_prep'))}</h2>
          <div class="mt-3 space-y-2">
            ${['pl_prep1', 'pl_prep2', 'pl_prep3', 'pl_prep4'].map((k) => check('prep', k, prepDone.has(k), t(k))).join('')}
          </div>
        </section>
      </div>
    </div>`;
}

/* Score changes: one line of total scores over time (single series: no legend, last point labelled),
   each point with a tooltip, and the same numbers as a list for screen readers. */
function renderTrend(history) {
  const pts = scoreTrend(history);
  if (pts.length < 2) return '';
  const W = 560;
  const H = 180;
  const pad = { l: 34, r: 40, t: 16, b: 26 };
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (pts.length - 1);
  const y = (v) => pad.t + ((100 - v) * (H - pad.t - pad.b)) / 100;
  const date = (at) => new Date(at).toLocaleDateString(getLang() === 'en' ? 'en-US' : 'zh-TW', { month: 'numeric', day: 'numeric' });
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(p.total).toFixed(1)}`).join(' ');
  const last = pts.at(-1);
  return `
    <section class="app-card" aria-labelledby="trend-title">
      <h2 id="trend-title" class="subheading">${esc(t('pl_trend'))}</h2>
      <p class="mt-1 text-meta text-ink/70">${esc(t('pl_trendLead'))}</p>
      <svg viewBox="0 0 ${W} ${H}" class="mt-4 w-full" role="img" aria-label="${esc(t('pl_trend'))}">
        ${[0, 50, 100].map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" stroke="currentColor" class="text-rule" stroke-width="1"/><text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end" font-size="11" class="fill-ink/60">${v}</text>`).join('')}
        <path d="${line}" fill="none" stroke="currentColor" class="text-accent" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
        ${pts
          .map(
            (p, i) => `<g><title>${esc(date(p.at))} · ${esc(t('rs_total'))} ${p.total} (${esc(t('rs_gesture'))} ${p.gesture} · ${esc(t('rs_eye'))} ${p.eye})</title>
              <circle cx="${x(i)}" cy="${y(p.total)}" r="12" fill="transparent"/>
              <circle cx="${x(i)}" cy="${y(p.total)}" r="4.5" fill="currentColor" class="text-accent" stroke="#fff" stroke-width="2"/></g>`,
          )
          .join('')}
        <text x="${x(pts.length - 1) + 10}" y="${y(last.total) + 4}" font-size="12" font-weight="700" class="fill-ink">${last.total}</text>
        <text x="${pad.l}" y="${H - 6}" font-size="11" class="fill-ink/60">${esc(date(pts[0].at))}</text>
        <text x="${W - pad.r}" y="${H - 6}" font-size="11" text-anchor="end" class="fill-ink/60">${esc(date(last.at))}</text>
      </svg>
      <ol class="sr-only">${pts.map((p) => `<li>${esc(date(p.at))}: ${p.total}</li>`).join('')}</ol>
    </section>`;
}

function renderEmpty() {
  return `
    <div class="app-card mx-auto max-w-md text-center">
      <span class="tile-icon mx-auto h-12 w-12 bg-amber">${icon('map', 'h-6 w-6')}</span>
      <h1 class="subheading mt-3">${esc(t('pl_none'))}</h1>
      <p class="mt-1 text-ink/75">${esc(t('pl_noneBody'))}</p>
      <a href="plan.html?edit=1" class="btn btn-primary mt-5">${esc(t('pr_noPlanCta'))}</a>
    </div>`;
}

function render() {
  $('view').innerHTML = editing ? renderForm() : getPlan() ? renderOverview() : renderEmpty();
  refreshIcons();
}

/* ---------- events ---------- */
$('view').addEventListener('change', (e) => {
  if (!editing) {
    if (e.target.name === 'prep') {
      const plan = getPlan();
      const set = new Set(plan.prepDone || []);
      e.target.checked ? set.add(e.target.value) : set.delete(e.target.value);
      savePlan({ ...plan, prepDone: [...set] });
    }
    return;
  }
  if (e.target.id === 'f-cv') {
    const file = e.target.files?.[0];
    if (file && file.type === 'application/pdf') {
      cvFile = file;
      draft.cvName = file.name;
    }
  }
  readForm();
  if (e.target.name === 'noDate' || e.target.id === 'f-cv' || e.target.name === 'formats' || e.target.id === 'f-date') {
    errors = {};
    const y = scrollY;
    render();
    scrollTo(0, y);
  } else $('preview').querySelector('span').textContent = previewText();
});
$('view').addEventListener('click', (e) => {
  if (e.target.closest('#btn-cv-remove')) {
    readForm();
    cvFile = null;
    draft.cvName = '';
    render();
  }
});
$('view').addEventListener('submit', (e) => {
  e.preventDefault();
  submit();
});

bootPage(() => {
  if (editing && $('plan-form')) readForm(); // keep what was typed across a language switch
  render();
});
