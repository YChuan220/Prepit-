// Shared UI helpers: header, language toggle, icons, formatting.
import { testMode } from './testmode.js'; // first: may reset data before the page reads it
import { getLang, setLang, t } from './i18n.js';

export const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const icon = (name, cls = 'h-5 w-5') => `<i data-lucide="${name}" class="${cls}" aria-hidden="true"></i>`;

export function refreshIcons() {
  if (window.lucide) window.lucide.createIcons({ attrs: { 'stroke-width': 2.25, 'aria-hidden': 'true' } });
}

export function fmtTime(s) {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

export function minutesLabel(seconds, lang = getLang()) {
  const m = seconds / 60;
  return lang === 'en' ? `${m} ${t('common_min', lang)}` : `${m} ${t('common_min', lang)}`;
}

/** Fill every [data-i18n] / [data-i18n-attr] element on the page. */
export function applyStaticCopy(root = document) {
  const lang = getLang();
  root.querySelectorAll('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n, lang);
  });
  root.querySelectorAll('[data-i18n-attr]').forEach((el) => {
    // format: "placeholder:key;aria-label:key"
    el.dataset.i18nAttr.split(';').forEach((pair) => {
      const [attr, key] = pair.split(':');
      if (attr && key) el.setAttribute(attr.trim(), t(key.trim(), lang));
    });
  });
}

function renderHeader() {
  const el = document.getElementById('site-header');
  if (!el) return;
  const lang = getLang();
  const container = el.hasAttribute('data-wide') ? 'mx-auto w-full max-w-[1480px] px-4 md:px-6 lg:px-8' : 'page';
  el.innerHTML = `
    <a href="#main" class="sr-only-focusable fixed left-4 top-3 z-[60] rounded-full border-detail border-outline bg-amber px-4 py-2 text-label font-bold">${esc(t('skip'))}</a>
    <div class="${container} flex h-20 items-center justify-between gap-4">
      <a href="index.html" class="group flex items-center gap-3 rounded-corner" aria-label="Prep! ${esc(t('nav_home'))}">
        <span class="flex h-11 w-11 items-center justify-center rounded-[13px] border-line border-outline bg-accent font-display text-xl font-extrabold text-white shadow-hard-sm" aria-hidden="true">P</span>
        <span class="flex flex-col leading-none">
          <span class="font-display text-xl font-extrabold tracking-tight">Prep!</span>
          <span class="mt-1 hidden text-meta text-ink/70 xs:block">${esc(t('tagline'))}</span>
        </span>
      </a>
      <button type="button" id="lang-toggle" class="btn btn-secondary btn-sm" aria-label="${esc(t('nav_lang'))}">
        ${icon('languages', 'h-4 w-4')}
        <span>${lang === 'en' ? '中文' : 'EN'}</span>
      </button>
    </div>`;
  el.querySelector('#lang-toggle').addEventListener('click', () => {
    setLang(getLang() === 'en' ? 'zh' : 'en');
  });
}

/* App shell for the product pages: a sidebar on wide screens, a top bar and bottom tabs on phones. */
const APP_TABS = [
  { id: 'today', href: 'today.html', icon: 'sun', key: 'nav_today' },
  { id: 'practice', href: 'practice.html', icon: 'layout-grid', key: 'nav_practice' },
  { id: 'progress', href: 'progress.html', icon: 'trending-up', key: 'nav_progress' },
];

function renderAppNav() {
  const el = document.getElementById('app-nav');
  if (!el) return;
  const active = el.dataset.active;
  const lang = getLang();
  const cur = (tab) => (tab.id === active ? 'aria-current="page"' : '');
  const logo = (size) => `
    <a href="today.html" class="flex items-center gap-2.5 rounded-corner" aria-label="Prep! ${esc(t('nav_today'))}">
      <span class="flex ${size} items-center justify-center rounded-[11px] border-line border-outline bg-accent font-display text-lg font-extrabold text-white shadow-hard-sm" aria-hidden="true">P</span>
      <span class="font-display text-lg font-extrabold tracking-tight">Prep!</span>
    </a>`;
  const langBtn = `<button type="button" data-lang-toggle class="btn btn-secondary btn-sm" aria-label="${esc(t('nav_lang'))}">${icon('languages', 'h-4 w-4')}<span>${lang === 'en' ? '中文' : 'EN'}</span></button>`;
  el.innerHTML = `
    <a href="#main" class="sr-only-focusable fixed left-4 top-3 z-[60] rounded-full border-detail border-outline bg-amber px-4 py-2 text-label font-bold">${esc(t('skip'))}</a>
    <div class="app-sidebar">
      ${logo('h-10 w-10')}
      <ul class="mt-8 space-y-1.5">
        ${APP_TABS.map((tab) => `<li><a href="${tab.href}" class="app-link" ${cur(tab)}>${icon(tab.icon, 'h-5 w-5')}<span>${esc(t(tab.key))}</span></a></li>`).join('')}
      </ul>
      <div class="mt-auto">${langBtn}</div>
    </div>
    <div class="app-topbar">${logo('h-9 w-9')}${langBtn}</div>
    <ul class="app-tabbar">
      ${APP_TABS.map((tab) => `<li class="flex-1"><a href="${tab.href}" class="app-tab" ${cur(tab)}>${icon(tab.icon, 'h-5 w-5')}<span>${esc(t(tab.key))}</span></a></li>`).join('')}
    </ul>`;
  el.querySelectorAll('[data-lang-toggle]').forEach((b) => b.addEventListener('click', () => setLang(getLang() === 'en' ? 'zh' : 'en')));
}

/**
 * Boot a page: header (or the app shell), static copy, icons, and a re-render hook on language change.
 * @param {() => void} render page-specific render for dynamic parts
 */
function renderTestBadge() {
  if (!testMode) return;
  let el = document.getElementById('test-badge');
  if (!el) {
    el = document.createElement('p');
    el.id = 'test-badge';
    el.className = (document.getElementById('app-nav') ? 'bottom-20 lg:bottom-3 ' : 'bottom-3 ') + 'fixed left-3 z-[70] flex items-center gap-2 rounded-full border-detail border-outline bg-amber px-3 py-1.5 text-[12px] font-bold shadow-hard-sm';
    document.body.appendChild(el);
  }
  el.innerHTML = `${icon('flask-conical', 'h-3.5 w-3.5')}<span>${esc(t('test_badge'))}</span><a href="?test=0" class="underline">${esc(t('test_off'))}</a>`;
}

export function bootPage(render = () => {}) {
  document.documentElement.lang = getLang() === 'zh' ? 'zh-Hant' : 'en';
  const paint = () => {
    renderHeader();
    renderAppNav();
    applyStaticCopy();
    render();
    renderTestBadge();
    refreshIcons();
  };
  window.addEventListener('prep:langchange', () => {
    const toggleHadFocus = document.activeElement?.id === 'lang-toggle' || document.activeElement?.hasAttribute?.('data-lang-toggle');
    paint();
    if (toggleHadFocus) document.getElementById('lang-toggle')?.focus();
  });
  paint();
}
