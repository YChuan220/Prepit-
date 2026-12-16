// Spotlight tour: dims the page, cuts a hole around one element at a time and floats a card next to it.
// steps: [{ target: '#css-selector' | null (card in the middle), title, body }]
// Keyboard: Enter / → next, ← back, Esc skips. Focus stays in the card.
// Phones (narrower than SHEET_MAX): the card is a full-width sheet docked at the bottom, or at the top
// when the target sits in the lower half, so it never covers what it points at and stays in thumb reach.
import { t } from './i18n.js';
import { esc, icon, refreshIcons } from './ui.js';
import { sheetDock, sheetClearance } from './view-core.js';

const PAD = 8;
const SHEET_MAX = 640;
export const isPhoneTour = () => innerWidth < SHEET_MAX;

export function runTour(steps, { onDone = () => {}, doneLabel = null } = {}) {
  let i = 0;
  const prevFocus = document.activeElement;
  const root = document.createElement('div');
  root.className = 'spot-root';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.innerHTML = `<svg class="spot-dim" aria-hidden="true"><path fill-rule="evenodd"></path></svg><div class="spot-hole" aria-hidden="true"></div><div class="spot-card pop-in" tabindex="-1"></div>`;
  document.body.appendChild(root);
  const hole = root.querySelector('.spot-hole');
  const dim = root.querySelector('.spot-dim path');
  // The dimmed screen with a rounded cut-out: an even-odd path (a huge box-shadow does not paint everywhere).
  function cut(x, y, w, h) {
    const vw = innerWidth;
    const vh = innerHeight;
    const r = Math.min(16, w / 2, h / 2);
    const inner = w > 0 && h > 0
      ? `M${x + r} ${y}H${x + w - r}A${r} ${r} 0 0 1 ${x + w} ${y + r}V${y + h - r}A${r} ${r} 0 0 1 ${x + w - r} ${y + h}H${x + r}A${r} ${r} 0 0 1 ${x} ${y + h - r}V${y + r}A${r} ${r} 0 0 1 ${x + r} ${y}Z`
      : '';
    dim.setAttribute('d', `M0 0H${vw}V${vh}H0Z${inner}`);
  }
  const card = root.querySelector('.spot-card');

  const targetOf = (s) => (s.target ? document.querySelector(s.target) : null);

  function place() {
    const s = steps[i];
    const el = targetOf(s);
    const vw = innerWidth;
    const vh = innerHeight;
    const sheet = vw < SHEET_MAX;
    const cw = sheet ? vw - 24 : Math.min(340, vw - 24);
    card.style.width = `${cw}px`;
    card.style.bottom = '';
    // Dock the sheet; at the top only when the target is in the lower half of the screen.
    const dock = (r) => {
      card.style.left = '12px';
      card.dataset.side = 'sheet';
      if (sheetDock(r, vh) === 'top') {
        card.style.top = 'calc(12px + env(safe-area-inset-top))';
      } else {
        card.style.top = 'auto';
        card.style.bottom = 'calc(12px + env(safe-area-inset-bottom))';
      }
    };
    if (!el || el.hidden || !el.getClientRects().length) {
      // Nothing to point at: a dim screen with the card in the middle.
      // A zero-size box paints no shadow, so the hole stays 2px and hides its outline.
      root.dataset.center = '1';
      Object.assign(hole.style, { left: `${vw / 2}px`, top: `${vh / 2}px`, width: '2px', height: '2px' });
      cut(0, 0, 0, 0);
      if (sheet) return dock(null);
      card.style.left = `${(vw - cw) / 2}px`;
      card.style.top = `${Math.max(12, (vh - card.offsetHeight) / 2)}px`;
      card.dataset.side = 'center';
      return;
    }
    root.dataset.center = '0';
    const r = el.getBoundingClientRect();
    Object.assign(hole.style, {
      left: `${r.left - PAD}px`,
      top: `${r.top - PAD}px`,
      width: `${r.width + PAD * 2}px`,
      height: `${r.height + PAD * 2}px`,
    });
    cut(r.left - PAD, r.top - PAD, r.width + PAD * 2, r.height + PAD * 2);
    if (sheet) return dock(r);
    const ch = card.offsetHeight;
    // Below the target if it fits, else above, else beside it.
    let top;
    let side;
    if (r.bottom + PAD + 14 + ch < vh - 8) {
      top = r.bottom + PAD + 14;
      side = 'below';
    } else if (r.top - PAD - 14 - ch > 8) {
      top = r.top - PAD - 14 - ch;
      side = 'above';
    } else {
      top = Math.min(vh - ch - 12, Math.max(12, r.top));
      side = 'beside';
    }
    let left = r.left + r.width / 2 - cw / 2;
    if (side === 'beside') left = r.right + PAD + 14 + cw < vw ? r.right + PAD + 14 : r.left - PAD - 14 - cw;
    card.style.left = `${Math.min(vw - cw - 12, Math.max(12, left))}px`;
    card.style.top = `${top}px`;
    card.dataset.side = side;
    // Arrow points at the middle of the target.
    card.style.setProperty('--arrow-x', `${Math.min(cw - 24, Math.max(24, r.left + r.width / 2 - parseFloat(card.style.left)))}px`);
  }

  function render() {
    const s = steps[i];
    const last = i === steps.length - 1;
    card.innerHTML = `
      <p class="text-[12px] font-bold uppercase tracking-[0.08em] text-ink/60 tabular-nums">${i + 1} / ${steps.length}</p>
      <h2 class="mt-1 font-display text-lg font-extrabold leading-snug" id="spot-title">${esc(s.title)}</h2>
      <p class="mt-1.5 text-meta leading-relaxed text-ink/85">${esc(s.body)}</p>
      <div class="mt-5 flex items-center justify-between gap-4">
        ${last ? '<span></span>' : `<button type="button" data-spot="skip" class="link-back !min-h-[40px] text-meta">${esc(t('tour_skip'))}</button>`}
        <div class="flex items-center gap-2.5">
          ${i > 0 ? `<button type="button" data-spot="back" class="spot-arrow btn btn-secondary btn-sm" aria-label="${esc(t('tour_back'))}" title="${esc(t('tour_back'))}">${icon('arrow-left', 'h-5 w-5')}</button>` : ''}
          ${
            last
              ? `<button type="button" data-spot="next" class="btn btn-primary btn-sm">${icon('check', 'h-4 w-4')}${esc(doneLabel || t('tour_done'))}</button>`
              : `<button type="button" data-spot="next" class="spot-arrow btn btn-primary btn-sm" aria-label="${esc(t('tour_next'))}" title="${esc(t('tour_next'))}">${icon('arrow-right', 'h-5 w-5')}</button>`
          }
        </div>
      </div>`;
    root.setAttribute('aria-labelledby', 'spot-title');
    refreshIcons();
    const el = targetOf(s);
    el?.scrollIntoView?.({ block: 'center', behavior: 'instant' });
    place();
    // Phones: if the sheet still covers part of the target (a tall card), move the page clear of it.
    if (el && innerWidth < SHEET_MAX && el.getClientRects().length) {
      const r = el.getBoundingClientRect();
      const bar = document.querySelector('.app-topbar');
      const dy = sheetClearance(
        { top: r.top - PAD, bottom: r.bottom + PAD },
        { viewportHeight: innerHeight, sheetHeight: card.offsetHeight, dock: sheetDock(r, innerHeight), topInset: bar?.offsetHeight || 0 },
      );
      if (dy) scrollBy({ top: dy, behavior: 'instant' });
    }
    requestAnimationFrame(place);
    place();
    card.focus({ preventScroll: true });
  }

  function end() {
    removeEventListener('resize', place);
    removeEventListener('scroll', place, true);
    document.removeEventListener('keydown', onKey, true);
    root.remove();
    prevFocus?.focus?.({ preventScroll: true });
    onDone();
  }
  const go = (d) => {
    const n = i + d;
    if (n >= steps.length) return end();
    if (n < 0) return;
    i = n;
    render();
  };
  function onKey(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      end();
    } else if (e.key === 'Enter' && document.activeElement === card) {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      go(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      go(-1);
    } else if (e.key === 'Tab') {
      // Keep focus inside the card.
      const f = [...card.querySelectorAll('button')];
      if (!f.length) return;
      const idx = f.indexOf(document.activeElement);
      e.preventDefault();
      f[(idx + (e.shiftKey ? -1 : 1) + f.length) % f.length]?.focus();
    }
  }
  card.addEventListener('click', (e) => {
    const b = e.target.closest('[data-spot]');
    if (!b) return;
    if (b.dataset.spot === 'skip') end();
    else go(b.dataset.spot === 'next' ? 1 : -1);
  });
  addEventListener('resize', place);
  addEventListener('scroll', place, true);
  document.addEventListener('keydown', onKey, true);
  render();
  return { end };
}
