// The aha report: your first interview next to your latest one. Scores side by side, the biggest
// change as the headline, and both recordings (when kept) to play together.
import { t, getLang } from './i18n.js';
import { getHistory, getPlan, loadRecording } from './store.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';
import { compareFirstLatest } from './result-core.js';
import { daysLeft } from './plan-core.js';

const $ = (id) => document.getElementById(id);
const fmt = (at) => new Date(at).toLocaleDateString(getLang() === 'zh' ? 'zh-TW' : 'en-US', { month: 'short', day: 'numeric' });
const urls = {};

function deltaChip(d) {
  const tint = d > 0 ? 'bg-mint' : d < 0 ? 'bg-pink' : 'bg-ground';
  return `<span class="rounded-full border-2 border-outline ${tint} px-2 py-0.5 text-[12px] font-bold tabular-nums">${d > 0 ? '+' : ''}${d}</span>`;
}

function video(slot, entry, label) {
  return `
    <figure class="min-w-0">
      <div class="relative aspect-video overflow-hidden rounded-[20px] border-line border-outline bg-slate">
        <video id="v-${slot}" class="hidden h-full w-full -scale-x-100 object-cover" playsinline muted preload="metadata"></video>
        <div id="nv-${slot}" class="absolute inset-0 flex flex-col items-center justify-center gap-1 px-4 text-center text-ground">
          ${icon('video-off', 'h-7 w-7')}<p class="text-meta font-semibold">${esc(t('ah_noVideo'))}</p>
        </div>
      </div>
      <figcaption class="mt-2 flex items-center justify-between gap-2 text-[13px] font-semibold">
        <span>${esc(label)}</span><span class="text-ink/65">${esc(fmt(entry.at))}</span>
      </figcaption>
    </figure>`;
}

function render() {
  const c = compareFirstLatest(getHistory());
  const plan = getPlan();
  const back = `<a href="plan.html" class="link-back">${icon('arrow-left', 'h-4 w-4')}${esc(t('review_toProgress'))}</a>`;
  if (!c) {
    $('view').innerHTML = `
      ${back}
      <div class="app-card mx-auto mt-8 max-w-lg text-center">
        <span class="tile-icon mx-auto h-12 w-12 bg-pink">${icon('lock', 'h-6 w-6')}</span>
        <h1 class="subheading mt-4">${esc(t('ah_lockedTitle'))}</h1>
        <p class="mt-2 text-ink/75">${esc(t('rs_ahaLocked'))}</p>
        <a href="practice.html" class="btn btn-primary mt-6">${esc(t('review_toToday'))}</a>
      </div>`;
    refreshIcons();
    return;
  }
  const left = plan ? daysLeft(plan) : null;
  const eve = left !== null && left <= 1 && left >= 0;
  const skill = getLang() === 'en' ? t(`rs_${c.best}`).toLowerCase() : t(`rs_${c.best}`);
  const rows = [
    ['total', 'rs_total', false],
    ['content', 'rs_content', true],
    ['gesture', 'rs_gesture', false],
    ['eye', 'rs_eye', false],
  ];
  $('view').innerHTML = `
    ${back}
    ${eve ? `<p class="mt-4 inline-flex items-center gap-2 rounded-full border-2 border-outline bg-amber px-3 py-1 text-[13px] font-bold">${icon('calendar-heart', 'h-4 w-4')}${esc(t(left === 0 ? 'ah_today' : 'ah_tomorrow'))}</p>` : ''}
    <h1 class="app-h1 mt-3">${esc(t('ah_title'))}</h1>
    <p class="mt-2 text-ink/75">${esc(t('ah_lead').replace('{first}', fmt(c.first.at)).replace('{latest}', fmt(c.latest.at)).replace('{n}', c.sessions))}</p>

    <section class="app-card mt-6 flex flex-wrap items-center gap-6" aria-labelledby="ah-head">
      <span class="tile-icon h-14 w-14 bg-pink">${icon(c.best === 'gesture' ? 'hand' : 'eye', 'h-7 w-7')}</span>
      <div class="min-w-0 flex-1">
        <h2 id="ah-head" class="font-display text-2xl font-extrabold leading-tight">${esc(t(c.delta[c.best] > 0 ? 'ah_headUp' : 'ah_headSame').replace('{skill}', skill))}</h2>
        <p class="mt-1 text-ink/75">${esc(t('ah_headSub'))}</p>
      </div>
      <p class="flex items-center gap-3 font-display font-extrabold tabular-nums">
        <span class="text-3xl text-ink/55">${c.before[c.best]}%</span>${icon('arrow-right', 'h-6 w-6')}<span class="text-5xl">${c.after[c.best]}%</span>
      </p>
    </section>

    <section class="mt-8" aria-labelledby="ah-vid">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <h2 id="ah-vid" class="subheading">${esc(t('ah_videos'))}</h2>
        <button type="button" id="btn-both" class="btn btn-secondary btn-sm" hidden>${icon('play', 'h-4 w-4')}${esc(t('ah_playBoth'))}</button>
      </div>
      <div class="mt-4 grid gap-4 md:grid-cols-2">
        ${video('first', c.first, t('ah_first'))}
        ${video('latest', c.latest, t('ah_latest'))}
      </div>
    </section>

    <section class="app-card mt-8" aria-labelledby="ah-sc">
      <h2 id="ah-sc" class="subheading">${esc(t('ah_scores'))}</h2>
      <table class="mt-4 w-full text-left text-[14px]">
        <thead class="text-[12px] uppercase tracking-[0.08em] text-ink/65">
          <tr><th class="py-2 font-bold">${esc(t('ah_skill'))}</th><th class="py-2 text-right font-bold">${esc(t('ah_first'))}</th><th class="py-2 text-right font-bold">${esc(t('ah_latest'))}</th><th class="py-2 text-right font-bold">${esc(t('ah_change'))}</th></tr>
        </thead>
        <tbody>
          ${rows
            .map(
              ([k, label, ill]) => `<tr class="border-t-2 border-dashed border-rule">
                <th scope="row" class="py-3 font-semibold">${esc(t(label))}${ill ? ` <span class="ml-1 rounded-full border-2 border-outline bg-pink/40 px-1.5 text-[11px] font-bold">${esc(t('rs_illustrative'))}</span>` : ''}</th>
                <td class="py-3 text-right tabular-nums text-ink/70">${c.before[k]}</td>
                <td class="py-3 text-right font-bold tabular-nums">${c.after[k]}</td>
                <td class="py-3 text-right">${deltaChip(c.delta[k])}</td>
              </tr>`,
            )
            .join('')}
        </tbody>
      </table>
    </section>
    <p class="mt-4 text-[12px] text-ink/65">${esc(t('ah_note'))}</p>`;
  refreshIcons();
  loadVideos(c);
}

async function loadVideos(c) {
  let any = 0;
  for (const [slot, entry] of [['first', c.first], ['latest', c.latest]]) {
    if (!entry.hasRecording) continue;
    if (!urls[slot]) {
      const blob = await loadRecording(entry.id);
      if (blob) urls[slot] = URL.createObjectURL(blob);
    }
    if (!urls[slot]) continue;
    const v = $(`v-${slot}`);
    v.src = urls[slot];
    v.controls = true;
    v.classList.remove('hidden');
    $(`nv-${slot}`).hidden = true;
    any += 1;
  }
  if (any === 2) $('btn-both').hidden = false;
}

document.addEventListener('click', (e) => {
  if (!e.target.closest('#btn-both')) return;
  for (const slot of ['first', 'latest']) {
    const v = $(`v-${slot}`);
    v.currentTime = 0;
    v.play().catch(() => {});
  }
});

bootPage(render);
