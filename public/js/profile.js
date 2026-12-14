// Profile: a grid of who you are and how much you have practised. The gear opens Settings.
import { t, getLang } from './i18n.js';
import { getProfile, saveProfile, getHistory, getCheckins, getPlan, getPastPlans } from './store.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';
import { streak, profileStats } from './plan-core.js';

const $ = (id) => document.getElementById(id);

function tile(label, value, ic, tint, unit = '') {
  return `
    <div class="flex flex-col rounded-[22px] border-line border-outline bg-panel p-4">
      <span class="tile-icon h-9 w-9 ${tint}">${icon(ic, 'h-4 w-4')}</span>
      <p class="mt-auto pt-4 font-display text-[28px] font-extrabold tabular-nums leading-none">${esc(value)}${unit ? `<span class="ml-1 text-base font-bold text-ink/65">${esc(unit)}</span>` : ''}</p>
      <p class="mt-1.5 text-meta font-semibold text-ink/70">${esc(label)}</p>
    </div>`;
}

function render() {
  const p = getProfile() || {};
  const name = p.name || p.answers?.name || '';
  const history = getHistory();
  const plan = getPlan();
  const field = plan?.field || p.answers?.field || 'marketing';
  const stats = profileStats(plan, history, getPastPlans());
  const zh = getLang() === 'zh';
  $('view').innerHTML = `
    <div class="flex items-center justify-between gap-3">
      <h1 class="app-h1">${esc(t('pf_title'))}</h1>
      <a href="settings.html" class="btn btn-secondary btn-sm" aria-label="${esc(t('pf_settings'))}">${icon('settings', 'h-4 w-4')}<span class="hidden sm:inline">${esc(t('pf_settings'))}</span></a>
    </div>
    <div class="mt-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
      <form id="name-form" class="app-card col-span-2 !p-4" novalidate>
        <div class="flex items-center gap-4">
          <span class="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-line border-outline bg-accent font-display text-2xl font-extrabold text-white" aria-hidden="true">${esc((name || '?').slice(0, 1).toUpperCase())}</span>
          <div class="min-w-0 flex-1">
            <label for="f-name" class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(t('pf_name'))}</label>
            <div class="mt-1 flex gap-2">
              <input id="f-name" class="field min-w-0 !py-2" maxlength="24" value="${esc(name)}" />
              <button type="submit" class="btn btn-secondary btn-sm shrink-0 whitespace-nowrap" id="btn-name">${esc(t('pf_save'))}</button>
            </div>
          </div>
        </div>
      </form>
      <div class="app-card col-span-2 flex items-center gap-4 !p-4">
        <span class="tile-icon h-12 w-12 bg-mint">${icon('briefcase', 'h-5 w-5')}</span>
        <div class="min-w-0 flex-1">
          <p class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(t('pf_field'))}</p>
          <p class="mt-0.5 truncate font-display text-xl font-extrabold">${esc(t(`iv_field_${field}`))}</p>
        </div>
        <a href="plan.html?edit=1" class="btn btn-secondary btn-sm shrink-0">${esc(t('pf_change'))}</a>
      </div>
      ${tile(t('pf_plansDone'), stats.completedPlans, 'flag', 'bg-amber')}
      ${tile(t('pf_minutes'), stats.minutes, 'timer', 'bg-selection', zh ? '分鐘' : 'min')}
      ${tile(t('pf_sessions'), stats.sessions, 'mic', 'bg-pink')}
      ${tile(t('pf_streak'), streak(getCheckins(), history), 'flame', 'bg-amber', zh ? '天' : '')}
    </div>
    <p class="mt-6 flex items-center gap-2 text-meta font-semibold text-ink/70">${icon('shield-check', 'h-4 w-4 text-accent')}${esc(t('pf_privacy'))}</p>`;
  refreshIcons();
}

$('view').addEventListener('submit', (e) => {
  e.preventDefault();
  const v = $('f-name').value.trim().slice(0, 24);
  const p = getProfile() || {};
  saveProfile({ ...p, name: v, answers: { ...(p.answers || {}), name: v } });
  render();
  $('btn-name').textContent = t('pf_saved');
});

bootPage(render);
