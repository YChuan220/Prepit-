// Test mode: every page reload wipes this browser's Prep! data (including recordings) and restarts onboarding.
// On by default on localhost. Turn it off with ?test=0 (or on elsewhere with ?test=1); the choice is remembered.
import { clearMedia } from './store.js';

const KEY = 'prep:testMode';
/** Typing this code (in the test badge, or anywhere outside a text field) restarts from onboarding at once. */
export const RESET_CODE = 'prepreset';

const params = new URLSearchParams(location.search);
try {
  if (params.has('test')) localStorage.setItem(KEY, params.get('test') === '0' ? 'off' : 'on');
} catch {
  /* storage unavailable */
}

let pref = null;
try {
  pref = localStorage.getItem(KEY);
} catch {
  /* ignore */
}
const isLocal = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
export const testMode = pref ? pref === 'on' : isLocal;

const nav = performance.getEntriesByType?.('navigation')?.[0];
const reloaded = nav ? nav.type === 'reload' : performance.navigation?.type === 1;

/** Forget this browser's Prep! data (keeps the language and the test-mode switch) and delete recordings. */
async function wipeAll() {
  const keep = new Set(['prep:lang', KEY]);
  const wipe = (store) => {
    try {
      Object.keys(store)
        .filter((k) => k.startsWith('prep:') && !keep.has(k))
        .forEach((k) => store.removeItem(k));
    } catch {
      /* ignore */
    }
  };
  wipe(localStorage);
  wipe(sessionStorage);
  // Recordings and the deck live in IndexedDB: delete them too, so the next person never sees the last one's face.
  // Top-level await: pages that import this module wait until the wipe is done (capped, in case IndexedDB hangs).
  await Promise.race([clearMedia(), new Promise((r) => setTimeout(r, 1500))]);
}

/** Restart from the very first onboarding screen, as if a new person sat down. */
export async function resetToStart() {
  // Pages that guard leaving (the interview room) let this one through.
  window.__prepResetting = true;
  try {
    window.speechSynthesis?.cancel();
  } catch {
    /* ignore */
  }
  await wipeAll();
  location.replace('onboarding.html');
}

/** True when the last characters typed spell the code (case-insensitive). */
export function endsWithCode(typed, code = RESET_CODE) {
  return typed.toLowerCase().endsWith(code.toLowerCase());
}

if (testMode && reloaded) {
  await wipeAll();
  const onOnboarding = /\/onboarding(\.html)?$/.test(location.pathname);
  if (!onOnboarding || location.hash) location.replace('onboarding.html');
}

// Typing the code anywhere outside a text field also restarts (for whoever runs the test session).
if (testMode) {
  let typed = '';
  window.addEventListener('keydown', (e) => {
    const el = e.target;
    if (el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
    if (e.key.length !== 1 || e.ctrlKey || e.metaKey || e.altKey) return;
    typed = (typed + e.key).slice(-32);
    if (endsWithCode(typed)) resetToStart();
  });
}
