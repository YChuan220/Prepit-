// The practice plan: from today to the interview, a path of sessions that gets harder step by step.
// Pure functions (no DOM, no storage) so they run under `node --test`.
//
// plan = { createdAt, date: 'YYYY-MM-DD' | null, company, role, field, formats: ['oneOnOne'|'panel'|'group'],
//          personality: 'warm'|'strict'|'mixed', perWeek, sessionMin, cvName, purpose }
// history entry = { id, at, origin, planned, metrics: { format, personality, ... } }

const DAY = 864e5;

export const FORMATS = ['oneOnOne', 'panel', 'group'];
export const SESSION_MINUTES = [3, 5, 10];
export const PER_WEEK = [2, 3, 4, 5, 7];
/** Formats the room can run (group interviews since P2). */
export const PLAYABLE_FORMATS = ['oneOnOne', 'panel', 'group'];

export function parseDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).getTime();
}
export const midnight = (ms) => {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
};
export const isoDay = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Whole days until the interview (0 = today, negative = past, null = no date). */
export function daysLeft(plan, now = Date.now()) {
  const t = parseDate(plan?.date);
  return t == null ? null : Math.round((t - midnight(now)) / DAY);
}

/** Sessions a week suggested for a date: closer dates ask for more. */
export function suggestedPerWeek(date, now = Date.now()) {
  const d = daysLeft({ date }, now);
  if (d == null || d < 0) return 3;
  if (d <= 7) return 5;
  if (d <= 21) return 4;
  return 3;
}

export function makePlan(input = {}, now = Date.now()) {
  const formats = (input.formats || []).filter((f) => FORMATS.includes(f));
  return {
    createdAt: input.createdAt || now,
    date: parseDate(input.date) != null ? input.date : null,
    company: String(input.company || '').trim().slice(0, 60),
    role: String(input.role || '').trim().slice(0, 60),
    field: ['finance', 'startup', 'marketing'].includes(input.field) ? input.field : 'marketing',
    formats: formats.length ? formats : ['oneOnOne'],
    personality: ['warm', 'strict', 'mixed'].includes(input.personality) ? input.personality : 'mixed',
    perWeek: PER_WEEK.includes(Number(input.perWeek)) ? Number(input.perWeek) : suggestedPerWeek(input.date, now),
    sessionMin: SESSION_MINUTES.includes(Number(input.sessionMin)) ? Number(input.sessionMin) : 5,
    cvName: input.cvName ? String(input.cvName).slice(0, 120) : '',
    purpose: input.purpose || 'interview',
    detailed: Boolean(input.detailed),
  };
}

/**
 * The path: one node per planned session from the day the plan was made to the day before the interview
 * (four weeks when there is no date). It climbs in three stages:
 *   1. warm-up: one-on-one with a warm interviewer, short
 *   2. build-up: the formats the user expects, a warm interviewer, full length
 *   3. pressure: the expected formats with a strict interviewer (or the user's choice), full length
 * Every fourth node is a checkpoint; the node on the last day is the final mock that feeds the aha report.
 */
export function buildPath(plan, history = [], now = Date.now()) {
  if (!plan) return [];
  const start = midnight(plan.createdAt || now);
  const left = daysLeft(plan, plan.createdAt || now);
  const spanDays = left == null || left < 1 ? 28 : left; // sessions happen before the day itself
  const gap = 7 / Math.max(1, plan.perWeek || 3);
  const count = Math.max(2, Math.min(40, Math.floor(spanDays / gap)));
  const expected = plan.formats.filter((f) => PLAYABLE_FORMATS.includes(f));
  const formats = expected.length ? expected : ['oneOnOne'];
  const sec = (plan.sessionMin || 5) * 60;

  const nodes = [];
  for (let i = 0; i < count; i++) {
    const last = i === count - 1;
    const stage = last ? 3 : i < Math.ceil(count * 0.3) ? 1 : i < Math.ceil(count * 0.7) ? 2 : 3;
    const format = stage === 1 ? 'oneOnOne' : formats[i % formats.length];
    const personality =
      stage === 1 ? 'warm' : stage === 2 ? (plan.personality === 'strict' ? 'strict' : 'warm') : plan.personality === 'warm' ? 'warm' : 'strict';
    const day = Math.min(spanDays - 1, Math.round(i * gap));
    nodes.push({
      index: i,
      date: isoDay(start + day * DAY),
      stage,
      kind: last ? 'final' : (i + 1) % 4 === 0 ? 'checkpoint' : 'session',
      format,
      playFormat: PLAYABLE_FORMATS.includes(format) ? format : 'panel',
      personality,
      sec: stage === 1 && !last ? Math.min(sec, 180) : sec,
    });
  }

  // Planned sessions completed so far fill the path in order.
  const done = history.filter((h) => h.planned && (h.at || 0) >= start).length;
  const today = isoDay(midnight(now));
  return nodes.map((n, i) => ({
    ...n,
    status: i < done ? 'done' : i === done ? 'current' : 'locked',
    due: n.date <= today,
  }));
}

/** The path split into units of one week each, for the unit banners on the home page. */
export function unitsOf(path, plan) {
  const per = Math.max(1, plan?.perWeek || 3);
  const units = [];
  for (let i = 0; i < path.length; i += per) units.push({ week: units.length + 1, nodes: path.slice(i, i + per) });
  return units;
}

export const currentNode = (path) => path.find((n) => n.status === 'current') || null;

/** Days in a row (ending today or yesterday) with a check-in or a session. */
export function streak(checkins = [], history = [], now = Date.now()) {
  const days = new Set([...checkins, ...history.map((h) => isoDay(h.at || 0))]);
  let d = midnight(now);
  if (!days.has(isoDay(d))) d -= DAY; // today not done yet: the streak is still alive from yesterday
  let n = 0;
  while (days.has(isoDay(d))) {
    n += 1;
    d -= DAY;
  }
  return n;
}

/**
 * Today's tasks: check in, the planned session, and a one-minute focus drill on whatever was
 * weakest last time (eye contact or gestures). Each has done: true|false.
 */
export function dailyTasks(plan, history = [], checkins = [], now = Date.now()) {
  const today = isoDay(midnight(now));
  const todays = history.filter((h) => isoDay(h.at || 0) === today);
  const last = history.find((h) => h.metrics);
  const m = last?.metrics;
  const focus = m && (m.gesturePct ?? 100) < (m.eyePct ?? 100) ? 'gesture' : 'eye';
  const path = buildPath(plan, history, now);
  const node = currentNode(path);
  const tasks = [{ id: 'checkin', done: checkins.includes(today) }];
  if (node) tasks.push({ id: 'session', node, done: todays.some((h) => h.planned) });
  tasks.push({ id: 'drill', focus, done: todays.some((h) => h.drill) });
  return tasks;
}

/**
 * This week, Monday to Sunday: which days you practised or checked in.
 * Each day: { iso, dow (0 = Monday), done, today, future }.
 */
export function weekStrip(checkins = [], history = [], now = Date.now()) {
  const days = new Set([...checkins, ...history.map((h) => isoDay(h.at || 0))]);
  const today = midnight(now);
  const dow = (new Date(today).getDay() + 6) % 7;
  const monday = today - dow * DAY;
  return Array.from({ length: 7 }, (_, i) => {
    // Step by calendar day (not 24 h) so daylight-saving weeks stay aligned.
    const d = new Date(monday);
    d.setDate(d.getDate() + i);
    const at = midnight(d.getTime());
    const iso = isoDay(at);
    return { iso, dow: i, done: days.has(iso), today: at === today, future: at > today };
  });
}

/**
 * Profile numbers: sessions, minutes practised, plans completed.
 * A plan counts as completed when every session on its path is done; earlier completed plans
 * are kept in `pastPlans`.
 */
export function profileStats(plan, history = [], pastPlans = [], now = Date.now()) {
  const seconds = history.reduce((s, h) => s + (Number(h.seconds) || Number(h.metrics?.durationSec) || 0), 0);
  let completed = pastPlans.length;
  if (plan) {
    const path = buildPath(plan, history, now);
    if (path.length && path.every((n) => n.status === 'done')) completed += 1;
  }
  return { sessions: history.length, minutes: Math.round(seconds / 60), completedPlans: completed };
}
