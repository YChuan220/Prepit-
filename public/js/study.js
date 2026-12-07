// Onboarding-length study: records what happens during a moderated session, on this computer only.
// Keys use the `prepstudy:` prefix, so test mode (which clears `prep:*`) never wipes study data.
// Nothing is sent anywhere; the researcher exports CSV/JSON from /study.

import { clearMedia } from './store.js';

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

/** Start a session for one participant and clear this browser's Prep! data (recordings too) so they begin fresh. */
export async function startSession({ pid, group }) {
  endSession();
  Object.keys(localStorage)
    .filter((k) => k.startsWith('prep:') && k !== 'prep:lang' && k !== 'prep:testMode')
    .forEach((k) => localStorage.removeItem(k));
  Object.keys(sessionStorage)
    .filter((k) => k.startsWith('prep:'))
    .forEach((k) => sessionStorage.removeItem(k));
  await clearMedia();
  write(ACTIVE_KEY, { pid, group, startedAt: Date.now(), events: [] });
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
