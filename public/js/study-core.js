// Onboarding-length study: pure helpers (no DOM, no storage), so they run under `node --test`.
// A session is { pid, segment, variant, startedAt, endedAt?, events: [{ t, type, ...data }] },
// where t is milliseconds since startedAt.

export const VARIANTS = ['short', 'long'];
export const SEGMENTS = ['group', 'solo']; // study group member | individual with a presentation need

/**
 * Pick the variant for the next participant so each segment stays balanced.
 * The fewer-used variant goes next; on a tie the order runs short, long, long, short, short, long…
 * so neither version always comes first in a pair.
 */
export function nextVariant(sessions, segment) {
  const mine = sessions.filter((s) => s.segment === segment);
  const count = (v) => mine.filter((s) => s.variant === v).length;
  if (count('short') !== count('long')) return count('short') < count('long') ? 'short' : 'long';
  return (mine.length / 2) % 2 === 0 ? 'short' : 'long';
}

const first = (events, pred) => events.find(pred) || null;
const lastBefore = (events, t, pred) => [...events].reverse().find((e) => e.t <= t && pred(e)) || null;
const sec = (ms) => (ms == null ? null : Math.round(ms / 100) / 10);
const diff = (a, b) => (a == null || b == null ? null : a - b);

/**
 * One row per participant: what the onboarding cost (task 1) and what the practice after it showed (task 2).
 * Task 1 runs from the first onboarding screen to the plan; the warm-up rep happens inside it.
 * Task 2 is the first rep started from the practice hub after onboarding.
 */
export function summarizeSession(s) {
  const ev = s.events || [];
  const screens = ev.filter((e) => e.type === 'ob_screen');
  const obStart = screens[0]?.t ?? null;
  const building = first(screens, (e) => e.screen === 'building');
  const plan = first(screens, (e) => e.screen === 'plan');
  const device = first(screens, (e) => e.screen === 'device');
  const done = first(ev, (e) => e.type === 'ob_done');
  const questionScreens = screens.filter((e) => e.screen.startsWith('q:') || e.screen.startsWith('form:'));
  const warmup = first(ev, (e) => e.type === 'rep_result' && e.origin === 'onboarding');
  const hubStart = first(ev, (e) => e.type === 'hub_start' && (done ? e.t >= done.t : true));
  const task2 = hubStart ? first(ev, (e) => e.type === 'rep_result' && (e.origin === 'hub' || e.origin === 'today') && e.t >= hubStart.t) : null;
  const task2Start = task2 ? lastBefore(ev, task2.t, (e) => e.type === 'hub_start') : null;
  const deviceStatus = lastBefore(ev, Infinity, (e) => e.type === 'ob_device');

  return {
    pid: s.pid,
    segment: s.segment,
    variant: s.variant,
    started_at: new Date(s.startedAt).toISOString(),
    // Task 1: onboarding
    t1_questions_sec: sec(diff(building?.t, obStart)),
    t1_to_plan_sec: sec(diff(plan?.t, obStart)),
    t1_plan_to_device_sec: sec(diff(device?.t, plan?.t)),
    t1_question_screens: questionScreens.length,
    t1_backs: ev.filter((e) => e.type === 'ob_back').length,
    t1_device: deviceStatus?.status ?? null,
    t1_completed: Boolean(done),
    warmup_sec: warmup?.seconds ?? null,
    warmup_eye_pct: warmup?.eyePct ?? null,
    warmup_notes_pct: warmup?.notesPct ?? null,
    warmup_fix: warmup?.fix ?? null,
    warmup_simulated: warmup ? Boolean(warmup.simulated) : null,
    // Task 2: practice from the plan
    t2_time_to_start_sec: sec(diff(hubStart?.t, done?.t)),
    t2_used_plan: task2Start ? Boolean(task2Start.planned) : hubStart ? Boolean(hubStart.planned) : null,
    t2_sec: task2?.seconds ?? null,
    t2_eye_pct: task2?.eyePct ?? null,
    t2_notes_pct: task2?.notesPct ?? null,
    t2_fix: task2?.fix ?? null,
    t2_simulated: task2 ? Boolean(task2.simulated) : null,
    // Change from the warm-up to the planned rep (positive eye / negative notes = better)
    delta_eye_pct: diff(task2?.eyePct, warmup?.eyePct),
    delta_notes_pct: diff(task2?.notesPct, warmup?.notesPct),
  };
}

const cell = (v) => {
  if (v == null) return '';
  const s = String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

/** CSV with a BOM so Excel opens Chinese text correctly. */
export function toCSV(rows) {
  if (!rows.length) return '﻿';
  const cols = Object.keys(rows[0]);
  return `﻿${[cols.join(','), ...rows.map((r) => cols.map((c) => cell(r[c])).join(','))].join('\r\n')}\r\n`;
}
