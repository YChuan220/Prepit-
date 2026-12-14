// Profile: a grid of who you are and how much you have practised, then Settings
// (language, camera and mic, dark mode coming soon, delete all data).
import { t, getLang, setLang } from './i18n.js';
import { getProfile, saveProfile, getHistory, getCheckins, getPlan, clearMedia } from './store.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';
import { streak } from './plan-core.js';

const $ = (id) => document.getElementById(id);

function tile(label, value, ic, tint) {
  return `
    <div class="app-card !p-4">
      <span class="tile-icon h-9 w-9 ${tint}">${icon(ic, 'h-4 w-4')}</span>
      <p class="mt-3 font-display text-2xl font-extrabold tabular-nums leading-none">${esc(value)}</p>
      <p class="mt-1 text-meta font-semibold text-ink/70">${esc(label)}</p>
    </div>`;
}

function row(title, help, control, ic) {
  return `
    <li class="flex flex-wrap items-center gap-4 border-t-2 border-dashed border-rule py-4 first:border-t-0 first:pt-0">
      <span class="tile-icon h-10 w-10 bg-selection">${icon(ic, 'h-5 w-5')}</span>
      <div class="min-w-0 flex-1"><p class="font-semibold">${esc(title)}</p><p class="text-meta text-ink/70">${esc(help)}</p></div>
      ${control}
    </li>`;
}

function render() {
  const p = getProfile() || {};
  const name = p.name || p.answers?.name || '';
  const history = getHistory();
  const plan = getPlan();
  const field = plan?.field || p.answers?.field || 'marketing';
  const lang = getLang();
  $('view').innerHTML = `
    <h1 class="app-h1">${esc(t('pf_title'))}</h1>
    <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <form id="name-form" class="app-card !p-4 sm:col-span-2" novalidate>
        <div class="flex items-center gap-4">
          <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-line border-outline bg-accent font-display text-2xl font-extrabold text-white shadow-hard-sm" aria-hidden="true">${esc((name || '?').slice(0, 1).toUpperCase())}</span>
          <div class="min-w-0 flex-1">
            <label for="f-name" class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(t('pf_name'))}</label>
            <div class="mt-1 flex gap-2">
              <input id="f-name" class="field !py-2" maxlength="24" value="${esc(name)}" />
              <button type="submit" class="btn btn-secondary btn-sm shrink-0 whitespace-nowrap" id="btn-name">${esc(t('pf_save'))}</button>
            </div>
          </div>
        </div>
      </form>
      ${tile(t('pf_sessions'), history.length, 'mic', 'bg-amber')}
      ${tile(t('pf_streak'), streak(getCheckins(), history), 'flame', 'bg-pink')}
    </div>
    <div class="mt-4 grid gap-4 sm:grid-cols-2">
      ${tile(t('pf_field'), t(`iv_field_${field}`), 'briefcase', 'bg-mint')}
      <div class="app-card flex items-center gap-3 !p-4">
        <span class="tile-icon h-9 w-9 bg-mint">${icon('shield-check', 'h-4 w-4')}</span>
        <p class="text-meta font-semibold text-ink/80">${esc(t('pf_privacy'))}</p>
      </div>
    </div>

    <section id="settings" class="app-card mt-8" aria-labelledby="set-title">
      <h2 id="set-title" class="subheading flex items-center gap-2">${icon('settings', 'h-5 w-5')}${esc(t('pf_settings'))}</h2>
      <ul class="mt-5">
        ${row(
          t('pf_language'),
          t('pf_languageHelp'),
          `<div class="flex gap-2" role="group" aria-label="${esc(t('pf_language'))}">
            ${[['en', 'English'], ['zh', '中文']].map(([v, l]) => `<button type="button" class="btn btn-sm ${lang === v ? 'btn-primary' : 'btn-secondary'}" data-lang="${v}" aria-pressed="${lang === v}">${l}</button>`).join('')}
          </div>`,
          'languages',
        )}
        ${row(t('pf_camera'), t('pf_cameraHelp'), '', 'video')}
        ${row(t('pf_dark'), t('pf_darkHelp'), `<span class="rounded-full border-2 border-outline bg-ground px-2.5 py-0.5 text-[12px] font-bold">${esc(t('pf_soon'))}</span>`, 'moon')}
        ${row(t('pf_delete'), t('pf_deleteHelp'), `<button type="button" id="btn-delete" class="btn btn-pink btn-sm">${icon('trash-2', 'h-4 w-4')}${esc(t('pf_deleteGo'))}</button>`, 'trash-2')}
      </ul>
    </section>`;
  refreshIcons();
}

$('view').addEventListener('click', (e) => {
  const l = e.target.closest('[data-lang]');
  if (l && l.dataset.lang !== getLang()) setLang(l.dataset.lang);
  if (e.target.closest('#btn-delete')) $('delete-dialog').showModal();
});
$('view').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('f-name').value.trim().slice(0, 24);
  const p = getProfile() || {};
  saveProfile({ ...p, name: v, answers: { ...(p.answers || {}), name: v } });
  render();
  $('btn-name').textContent = t('pf_saved');
});
$('btn-del-cancel').addEventListener('click', () => $('delete-dialog').close());
$('btn-del-go').addEventListener('click', async () => {
  const keep = new Set(['prep:lang', 'prep:testMode']);
  for (const store of [localStorage, sessionStorage]) {
    Object.keys(store)
      .filter((k) => k.startsWith('prep:') && !keep.has(k))
      .forEach((k) => store.removeItem(k));
  }
  await clearMedia();
  location.href = 'onboarding.html';
});

bootPage(render);
