// Test mode: every page reload wipes this browser's Prep! data and restarts onboarding.
// On by default on localhost. Turn it off with ?test=0 (or on elsewhere with ?test=1); the choice is remembered.
const KEY = 'prep:testMode';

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

if (testMode && reloaded) {
  // Keep the language and the test-mode switch; forget everything else.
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
  const onOnboarding = /\/onboarding(\.html)?$/.test(location.pathname);
  if (!onOnboarding || location.hash) location.replace('onboarding.html');
}
