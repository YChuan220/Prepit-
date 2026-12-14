// Settings: interface language, a camera and microphone check, dark mode (coming soon),
// and delete all data. The camera check runs only in this page and is stopped when you leave it.
import { t, getLang, setLang } from './i18n.js';
import { clearMedia } from './store.js';
import { bootPage, esc, icon, refreshIcons } from './ui.js';

const $ = (id) => document.getElementById(id);
let check = null; // { stream, raf, ctx }
let perm = { camera: 'prompt', microphone: 'prompt' };
const running = () => Boolean(check && !check.error);

function row(title, help, control, ic, id = '') {
  return `
    <li ${id ? `id="${id}"` : ''} class="border-t-2 border-dashed border-rule py-5 first:border-t-0 first:pt-0">
      <div class="flex flex-wrap items-center gap-4">
        <span class="tile-icon h-10 w-10 bg-selection">${icon(ic, 'h-5 w-5')}</span>
        <div class="min-w-0 flex-1"><p class="font-semibold">${esc(title)}</p><p class="text-meta text-ink/70">${esc(help)}</p></div>
        ${control}
      </div>
    </li>`;
}

const PERM_TINT = { granted: 'bg-mint', denied: 'bg-pink', prompt: 'bg-ground' };
const permChip = (kind) =>
  `<span class="inline-flex items-center gap-1.5 rounded-full border-2 border-outline ${PERM_TINT[perm[kind]] || 'bg-ground'} px-2.5 py-0.5 text-[12px] font-bold">${icon(kind === 'camera' ? 'video' : 'mic', 'h-3.5 w-3.5')}${esc(t(`st_perm_${perm[kind] || 'prompt'}`))}</span>`;

function render() {
  const lang = getLang();
  $('view').innerHTML = `
    <a href="profile.html" class="link-back">${icon('arrow-left', 'h-4 w-4')}${esc(t('st_back'))}</a>
    <h1 class="app-h1 mt-3">${esc(t('pf_settings'))}</h1>
    <section class="app-card mt-6" aria-label="${esc(t('pf_settings'))}">
      <ul>
        ${row(
          t('pf_language'),
          t('pf_languageHelp'),
          `<div class="flex gap-2" role="group" aria-label="${esc(t('pf_language'))}">
            ${[['en', 'English'], ['zh', '中文']].map(([v, l]) => `<button type="button" class="btn btn-sm ${lang === v ? 'btn-primary' : 'btn-secondary'}" data-lang="${v}" aria-pressed="${lang === v}">${l}</button>`).join('')}
          </div>`,
          'languages',
        )}
        ${row(
          t('pf_camera'),
          t('st_cameraHelp'),
          `<button type="button" id="btn-check" class="btn btn-secondary btn-sm">${icon(running() ? 'square' : check ? 'rotate-ccw' : 'play', 'h-4 w-4')}${esc(t(running() ? 'st_checkStop' : check ? 'st_checkRetry' : 'st_check'))}</button>`,
          'video',
          'cam-row',
        )}
        ${row(t('pf_dark'), t('pf_darkHelp'), `<span class="rounded-full border-2 border-outline bg-ground px-2.5 py-0.5 text-[12px] font-bold">${esc(t('pf_soon'))}</span>`, 'moon')}
        ${row(t('pf_delete'), t('pf_deleteHelp'), `<button type="button" id="btn-delete" class="btn btn-pink btn-sm">${icon('trash-2', 'h-4 w-4')}${esc(t('pf_deleteGo'))}</button>`, 'trash-2')}
      </ul>
    </section>
    <p class="mt-5 flex items-center gap-2 text-meta font-semibold text-ink/70">${icon('shield-check', 'h-4 w-4 text-accent')}${esc(t('pf_privacy'))}</p>`;
  renderCheck();
  refreshIcons();
}

/* The camera/mic check: permission chips, then a live preview and a mic level while it runs. */
function renderCheck() {
  const host = $('cam-row');
  if (!host) return;
  host.querySelector('.cam-check')?.remove();
  const box = document.createElement('div');
  box.className = 'cam-check mt-4 sm:pl-14';
  box.innerHTML = `
    <div class="flex flex-wrap gap-2">${permChip('camera')}${permChip('microphone')}</div>
    ${
      check?.error
        ? `<p class="mt-3 rounded-corner border-detail border-outline bg-pink/30 p-3 text-meta font-semibold" role="alert">${esc(t('st_checkFailed'))}</p>`
        : check
          ? `<div class="mt-3 flex flex-wrap items-end gap-4">
              <video id="cam-preview" class="aspect-video w-full max-w-[280px] -scale-x-100 rounded-corner border-line border-outline bg-ink object-cover" autoplay muted playsinline></video>
              <div class="min-w-[160px] flex-1">
                <p class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/65">${esc(t('st_micLevel'))}</p>
                <div class="mt-1.5 h-4 overflow-hidden rounded-full border-2 border-outline bg-field"><div id="mic-bar" class="h-full w-0 bg-mint"></div></div>
                <p class="mt-2 text-meta text-ink/70">${esc(t('st_micHint'))}</p>
              </div>
            </div>`
          : ''
    }`;
  host.appendChild(box);
  refreshIcons();
  if (check?.stream) {
    const v = $('cam-preview');
    v.srcObject = check.stream;
  }
}

async function readPermissions() {
  for (const name of ['camera', 'microphone']) {
    try {
      const s = await navigator.permissions.query({ name });
      perm[name] = s.state;
      s.onchange = () => {
        perm[name] = s.state;
        renderCheck();
      };
    } catch {
      /* not supported (e.g. some Safari versions): stays "prompt" */
    }
  }
  renderCheck();
}

async function startCheck() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360 }, audio: true });
    perm = { camera: 'granted', microphone: 'granted' };
    const ctx = new AudioContext();
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 512;
    ctx.createMediaStreamSource(stream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);
    check = { stream, ctx };
    const loop = () => {
      analyser.getByteTimeDomainData(data);
      let peak = 0;
      for (const x of data) peak = Math.max(peak, Math.abs(x - 128));
      const bar = $('mic-bar');
      if (bar) bar.style.width = `${Math.min(100, Math.round((peak / 64) * 100))}%`;
      check.raf = requestAnimationFrame(loop);
    };
    render();
    loop();
  } catch {
    check = { error: true };
    readPermissions();
    render();
  }
}

function stopCheck() {
  if (!check) return;
  cancelAnimationFrame(check.raf);
  check.stream?.getTracks().forEach((tr) => tr.stop());
  check.ctx?.close();
  check = null;
}

$('view').addEventListener('click', (e) => {
  const l = e.target.closest('[data-lang]');
  if (l && l.dataset.lang !== getLang()) setLang(l.dataset.lang);
  if (e.target.closest('#btn-check')) {
    if (check && !check.error) {
      stopCheck();
      render();
    } else {
      check = null;
      startCheck();
    }
  }
  if (e.target.closest('#btn-delete')) $('delete-dialog').showModal();
});
window.addEventListener('pagehide', stopCheck);

$('btn-del-cancel').addEventListener('click', () => $('delete-dialog').close());
$('btn-del-go').addEventListener('click', async () => {
  stopCheck();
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
readPermissions();
