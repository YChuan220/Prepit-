// Onboarding-length study: records what happens during a moderated session, on this computer only.
// Keys use the `prepstudy:` prefix, so test mode (which clears `prep:*`) never wipes study data.
// Nothing is sent anywhere; the researcher exports CSV/JSON from /study.

const ACTIVE_KEY = 'prepstudy:active';
const DONE_KEY = 'prepstudy:sessions';

const read = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    if (value == null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full or blocked: the session goes unrecorded, the product still works */
  }
};

export const activeSession = () => read(ACTIVE_KEY, null);
export const finishedSessions = () => read(DONE_KEY, []);

/** Start a session for one participant and clear this browser's Prep! data so they begin fresh. */
export function startSession({ pid, segment, variant }) {
  endSession();
  Object.keys(localStorage)
    .filter((k) => k.startsWith('prep:') && k !== 'prep:lang' && k !== 'prep:testMode')
    .forEach((k) => localStorage.removeItem(k));
  Object.keys(sessionStorage)
    .filter((k) => k.startsWith('prep:'))
    .forEach((k) => sessionStorage.removeItem(k));
  write(ACTIVE_KEY, { pid, segment, variant, startedAt: Date.now(), events: [] });
}

/** Move the active session into the finished list. */
export function endSession() {
  const s = activeSession();
  if (!s) return null;
  write(DONE_KEY, [...finishedSessions(), { ...s, endedAt: Date.now() }]);
  write(ACTIVE_KEY, null);
  return s;
}

export function clearAll() {
  write(ACTIVE_KEY, null);
  write(DONE_KEY, null);
}

/** Append one event to the active session (no-op outside a study session). */
export function log(type, data = {}) {
  const s = activeSession();
  if (!s) return;
  s.events.push({ t: Date.now() - s.startedAt, type, ...data });
  write(ACTIVE_KEY, s);
}

/**
 * Which onboarding the participant sees: the study session decides; outside a session
 * `?v=short` / `?v=long` lets the team preview either one. Long is the default.
 */
export function onboardingVariant() {
  const s = activeSession();
  if (s) return s.variant;
  const v = new URLSearchParams(location.search).get('v');
  if (v === 'short' || v === 'long') {
    try {
      sessionStorage.setItem('prepstudy:preview', v);
    } catch {
      /* ignore */
    }
    return v;
  }
  try {
    return sessionStorage.getItem('prepstudy:preview') || 'long';
  } catch {
    return 'long';
  }
}
