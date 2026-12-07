// Goals: what the user is preparing for (an interview round or a talk, a date, reps per week).
// Pure functions only (no DOM, no storage), so they run under `node --test`.
// A goal is { id, situation, customLabel, language, customLanguage, date: 'YYYY-MM-DD' | null,
//             weeklyTarget, createdAt, archived }.
// A history entry (one rep) carries goalId so progress can be counted per goal.

const DAY = 864e5;

/** Local midnight for a 'YYYY-MM-DD' string (avoids the UTC shift of `new Date('YYYY-MM-DD')`). */
export function parseDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}

const midnight = (ms) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};

/** Whole days from today until the goal date (0 = today, negative = past, null = no date). */
export function daysUntil(iso, now = Date.now()) {
  const t = parseDate(iso);
  return t == null ? null : Math.round((t - midnight(now)) / DAY);
}

/** Bucket used to suggest a rhythm: this week, within a month, later, or no date. */
export function whenBucket(iso, now = Date.now()) {
  const d = daysUntil(iso, now);
  if (d == null || d < 0) return 'unknown';
  if (d <= 7) return 'week';
  if (d <= 31) return 'month';
  return 'later';
}

/** Suggested reps per week for a date: closer dates ask for more. */
export function suggestedWeekly(iso, now = Date.now()) {
  return { week: 5, month: 3, later: 2, unknown: 2 }[whenBucket(iso, now)];
}

/** Monday 00:00 of the week that contains `now`. */
export function weekStart(now = Date.now()) {
  const d = new Date(midnight(now));
  const back = (d.getDay() + 6) % 7; // Monday = 0
  return d.getTime() - back * DAY;
}

/** Reps for a goal (or all goals when goalId is null) since Monday. */
export function repsThisWeek(history, goalId, now = Date.now()) {
  const from = weekStart(now);
  return history.filter((h) => h.at >= from && h.at <= now && (goalId == null || h.goalId === goalId)).length;
}

export const repsFor = (history, goalId) => history.filter((h) => h.goalId === goalId);

/** Active goals, soonest date first; goals without a date go last, newest first. */
export function sortGoals(goals, now = Date.now()) {
  const key = (g) => {
    const d = daysUntil(g.date, now);
    return d == null || d < 0 ? Infinity : d;
  };
  return goals.filter((g) => !g.archived).sort((a, b) => key(a) - key(b) || b.createdAt - a.createdAt);
}

/** The goal Today shows: the one the user picked, else the soonest active one. */
export function primaryGoal(goals, primaryId, now = Date.now()) {
  const active = sortGoals(goals, now);
  return active.find((g) => g.id === primaryId) || active[0] || null;
}

export function makeGoal({ situation = null, customLabel = '', language = 'en', customLanguage = '', date = null, weeklyTarget, now = Date.now() } = {}) {
  return {
    id: `g${now.toString(36)}`,
    situation,
    customLabel,
    language,
    customLanguage,
    date: parseDate(date) == null ? null : date,
    weeklyTarget: Math.min(7, Math.max(1, Math.round(weeklyTarget ?? suggestedWeekly(date, now)))),
    createdAt: now,
    archived: false,
  };
}

/** The most recent rep for a goal (history is newest first). */
export const lastRep = (history, goalId) => history.find((h) => h.goalId === goalId) || null;

/* ---------- prediction vs. what was measured ---------- */
// What the user guessed before the warm-up, and which measured fixes count as "you were right".
export const PREDICTION_MATCHES = {
  notes: ['reading', 'eye'],
  ramble: ['warning', 'ended', 'confused'],
  blank: ['silence'],
  room: ['left', 'coverage'],
  nervous: [], // voice steadiness is not measured yet
  unsure: [],
};

/** 'match' | 'miss' | 'unmeasured' (we cannot measure that yet) | 'open' (no guess). */
export function comparePrediction(prediction, fixType) {
  if (!prediction || prediction === 'unsure') return 'open';
  const matches = PREDICTION_MATCHES[prediction];
  if (!matches || !matches.length) return 'unmeasured';
  return matches.includes(fixType) ? 'match' : 'miss';
}
