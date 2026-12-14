// Shared state between pages.
// Config + session meta live in sessionStorage; the recording Blob lives in IndexedDB
// so it survives the page change from the room to the review.
import { defaultConfig } from './data.js';
import { keepRecordings, trimHistory } from './result-core.js';

const CONFIG_KEY = 'prep:config';
const SESSION_KEY = 'prep:session';

function readJSON(storage, key, fallback) {
  try {
    const raw = storage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJSON(storage, key, value) {
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    /* prototype keeps working without storage */
  }
}

export function getConfig() {
  return { ...defaultConfig, ...readJSON(sessionStorage, CONFIG_KEY, {}) };
}

export function saveConfig(config) {
  writeJSON(sessionStorage, CONFIG_KEY, config);
}

export function getSession() {
  return readJSON(sessionStorage, SESSION_KEY, { durationSec: 0, hasRecording: false });
}

export function saveSession(session) {
  writeJSON(sessionStorage, SESSION_KEY, session);
}

/* Onboarding answers. localStorage, so a returning visitor lands on their plan. */
const PROFILE_KEY = 'prep:profile';
export function getProfile() {
  return readJSON(localStorage, PROFILE_KEY, null);
}
export function saveProfile(profile) {
  writeJSON(localStorage, PROFILE_KEY, profile);
}
export function clearProfile() {
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    /* ignore */
  }
}

/* Finished onboarding: the home page then opens the practice hub. */
export function isOnboarded() {
  return Boolean(getProfile()?.onboarded);
}
export function markOnboarded() {
  const p = getProfile() || {};
  saveProfile({ ...p, onboarded: true, onboardedAt: p.onboardedAt || Date.now() });
}

/* Past sessions, newest first: the summary, the measured metrics (so the review can reopen) and the goal it counts for. */
const HISTORY_KEY = 'prep:history';
export function getHistory() {
  return readJSON(localStorage, HISTORY_KEY, []);
}
export function addHistory(entry) {
  const list = getHistory().filter((e) => e.id !== entry.id);
  writeJSON(localStorage, HISTORY_KEY, trimHistory([entry, ...list], 30));
}
export function updateHistory(fn) {
  writeJSON(localStorage, HISTORY_KEY, getHistory().map(fn));
}
export const historyEntry = (id) => getHistory().find((e) => String(e.id) === String(id)) || null;

/* Goals: what the user is preparing for. The primary one is what Today shows. */
const GOALS_KEY = 'prep:goals';
const PRIMARY_KEY = 'prep:primaryGoal';
export function getGoals() {
  return readJSON(localStorage, GOALS_KEY, []);
}
export function saveGoals(goals) {
  writeJSON(localStorage, GOALS_KEY, goals);
}
export function upsertGoal(goal) {
  saveGoals([...getGoals().filter((g) => g.id !== goal.id), goal]);
}
export function getPrimaryGoalId() {
  return readJSON(localStorage, PRIMARY_KEY, null);
}
export function setPrimaryGoalId(id) {
  writeJSON(localStorage, PRIMARY_KEY, id);
}

/* The interview plan (one at a time) and daily check-ins. See plan-core.js for the shape. */
const PLAN_KEY = 'prep:plan';
const CHECKIN_KEY = 'prep:checkins';
export function getPlan() {
  return readJSON(localStorage, PLAN_KEY, null);
}
export function savePlan(plan) {
  writeJSON(localStorage, PLAN_KEY, plan);
}
/* Plans you finished before starting a new one (for the profile's "plans completed"). */
const PAST_PLANS_KEY = 'prep:pastPlans';
export function getPastPlans() {
  return readJSON(localStorage, PAST_PLANS_KEY, []);
}
export function addPastPlan(plan) {
  writeJSON(localStorage, PAST_PLANS_KEY, [...getPastPlans(), { ...plan, finishedAt: Date.now() }].slice(-20));
}
export function getCheckins() {
  return readJSON(localStorage, CHECKIN_KEY, []);
}
export function addCheckin(iso) {
  const list = getCheckins();
  if (!list.includes(iso)) writeJSON(localStorage, CHECKIN_KEY, [...list, iso].slice(-120));
}

/* Entry intent from Home (?scenario= / ?drill=). Also kept in sessionStorage
   because some hosts drop query strings when the page navigates. */
const INTENT_KEY = 'prep:intent';
export function setIntent(intent) {
  writeJSON(sessionStorage, INTENT_KEY, intent);
}
export function takeIntent() {
  const intent = readJSON(sessionStorage, INTENT_KEY, null);
  try {
    sessionStorage.removeItem(INTENT_KEY);
  } catch {
    /* ignore */
  }
  return intent;
}

/* ---------- IndexedDB for the recording ---------- */
const DB_NAME = 'prep';
const STORE = 'recordings';

function openDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB unavailable'));
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function tx(mode, fn) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const t = db.transaction(STORE, mode);
    const result = fn(t.objectStore(STORE));
    t.oncomplete = () => {
      db.close();
      resolve(result && 'result' in result ? result.result : undefined);
    };
    t.onerror = () => {
      db.close();
      reject(t.error);
    };
  });
}

/* Recordings: the first one and the latest three are kept (the aha report compares first and latest), keyed by session id. */
export const KEEP_RECORDINGS = 3;
const recKey = (id) => `rec:${id}`;

export async function saveRecording(blob, id) {
  try {
    if (!blob) return false;
    await tx('readwrite', (s) => s.put(blob, recKey(id)));
    const keys = (await tx('readonly', (s) => s.getAllKeys())) || [];
    const ids = keys.filter((k) => typeof k === 'string' && k.startsWith('rec:')).map((k) => Number(k.slice(4)));
    const old = keepRecordings(ids, KEEP_RECORDINGS).drop.map(recKey);
    if (old.length || keys.includes('last')) await tx('readwrite', (s) => [...old, 'last'].forEach((k) => s.delete(k)));
    return true;
  } catch {
    return false;
  }
}

export async function loadRecording(id) {
  try {
    return (await tx('readonly', (s) => s.get(recKey(id)))) || null;
  } catch {
    return null;
  }
}

/** Delete every recording and the uploaded deck from this browser (test mode, study sessions). */
export async function clearMedia() {
  try {
    await tx('readwrite', (st) => st.clear());
    return true;
  } catch {
    return false;
  }
}

/* Uploaded slide deck (PDF Blob). Stays in this browser only. */
export async function saveDeck(blob) {
  try {
    if (blob) await tx('readwrite', (s) => s.put(blob, 'deck'));
    else await tx('readwrite', (s) => s.delete('deck'));
    return true;
  } catch {
    return false;
  }
}

export async function loadDeck() {
  try {
    return (await tx('readonly', (s) => s.get('deck'))) || null;
  } catch {
    return null;
  }
}

/* The user's CV (PDF Blob), for tailoring questions later. Stays in this browser only. */
export async function saveCv(blob) {
  try {
    if (blob) await tx('readwrite', (s) => s.put(blob, 'cv'));
    else await tx('readwrite', (s) => s.delete('cv'));
    return true;
  } catch {
    return false;
  }
}

/* Room -> Setup: reopen setup on a given step without resetting the config. */
const RETURN_KEY = 'prep:returnStep';
export function setReturnStep(step) {
  try {
    sessionStorage.setItem(RETURN_KEY, String(step));
  } catch {
    /* ignore */
  }
}
export function takeReturnStep() {
  try {
    const v = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}
