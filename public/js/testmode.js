// Test mode: every page reload wipes this browser's Prep! data (including recordings) and restarts onboarding.
// On by default on localhost. Turn it off with ?test=0 (or on elsewhere with ?test=1); the choice is remembered.
import { clearMedia } from './store.js';
import { RESET_CODES, keyChar, pushTyped, endsWithCode } from './reset-core.js';

const KEY = 'prep:testMode';
/** Typing this code on any page (no field needed) restarts from onboarding at once. */
export const RESET_CODE = RESET_CODES[0];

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
  await wipeAll();
  location.replace('onboarding.html');
}


if (testMode && reloaded) {
  await wipeAll();
  const onOnboarding = /\/onboarding(\.html)?$/.test(location.pathname);
  if (!onOnboarding || location.hash) location.replace('onboarding.html');
}

// Typing the code on any page restarts, test mode or not (so it also works on the deployed site),
// even while a field has focus or a Chinese input method is on. Capture phase: nothing on the page can swallow it.
{
  let typed = '';
  let resetting = false;
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.repeat || resetting) return;
      typed = pushTyped(typed, keyChar(e));
      if (endsWithCode(typed)) {
        resetting = true;
        resetToStart();
      }
    },
    true,
  );
}
