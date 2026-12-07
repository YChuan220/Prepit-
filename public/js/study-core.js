// Interview study: pure helpers (no DOM, no storage), so they run under `node --test`.
// A session is { pid, group, startedAt, endedAt?, events: [{ t, type, ...data }] },
// where t is milliseconds since startedAt. Events come from study.js log() calls in the product:
//   ob_screen { screen }   q:moment, q:room, q:language, q:predict, device, q:when, q:weekly, building, plan
//   ob_answer { step, value }, ob_back { from }, ob_device { status }, ob_restart, ob_done
//   rep_result { repId, origin, seconds, eyePct, notesPct, fix, simulated }   origin: onboarding | today | hub
//   hub_start { planned, situation, seconds, origin }
import { comparePrediction } from './goals.js';

export const GROUPS = ['interview', 'presentation']; // A: interview, B: presentation (user-interview-script.md)

/** Next participant id: P01, P02, … after the highest one used so far. */
export function nextPid(sessions) {
  const nums = sessions.map((s) => Number(String(s.pid).replace(/\D/g, ''))).filter(Number.isFinite);
  return `P${String((nums.length ? Math.max(...nums) : 0) + 1).padStart(2, '0')}`;
}

const first = (events, pred) => events.find(pred) || null;
const last = (events, pred) => [...events].reverse().find(pred) || null;
const sec = (ms) => (ms == null ? null : Math.round(ms / 100) / 10);
const diff = (a, b) => (a == null || b == null ? null : a - b);

/**
 * One row per participant. Task 1 is onboarding (questions, device check, warm-up, plan);
 * task 2 is the first rep started from the product (Today or Practice) after onboarding.
 */
export function summarizeSession(s) {
  const ev = s.events || [];
  const screen = (id) => first(ev, (e) => e.type === 'ob_screen' && e.screen === id);
  const start = first(ev, (e) => e.type === 'ob_screen');
  const device = screen('device');
  const when = screen('q:when');
  const plan = screen('plan');
  const done = first(ev, (e) => e.type === 'ob_done');
  const warmups = ev.filter((e) => e.type === 'rep_result' && e.origin === 'onboarding');
  const warmup = warmups[0] || null;
  const guess = last(ev, (e) => e.type === 'ob_answer' && e.step === 'predict')?.value ?? null;
  const hubStart = done ? first(ev, (e) => e.type === 'hub_start' && e.t >= done.t) : null;
  const task2 = hubStart ? first(ev, (e) => e.type === 'rep_result' && e.origin !== 'onboarding' && e.t >= hubStart.t) : null;
  const task2Start = task2 ? last(ev, (e) => e.type === 'hub_start' && e.t <= task2.t) : null;

  return {
    pid: s.pid,
    group: s.group,
    started_at: new Date(s.startedAt).toISOString(),
    // Task 1: onboarding
    t1_questions_sec: sec(diff(device?.t, start?.t)),
    t1_device_to_review_sec: sec(diff(warmup?.t, device?.t)),
    t1_review_to_plan_sec: sec(diff(when?.t, warmup?.t)),
    t1_plan_questions_sec: sec(diff(plan?.t, when?.t)),
    t1_plan_to_commit_sec: sec(diff(done?.t, plan?.t)),
    t1_total_sec: sec(diff(done?.t, start?.t)),
    t1_backs: ev.filter((e) => e.type === 'ob_back').length,
    t1_restarts: ev.filter((e) => e.type === 'ob_restart').length,
    t1_camera: last(ev, (e) => e.type === 'ob_device')?.status ?? null,
    t1_completed: Boolean(done),
    guess,
    warmup_reps: warmups.length,
    warmup_fix: warmup?.fix ?? null,
    guess_match: warmup ? comparePrediction(guess, warmup.fix) : null,
    warmup_eye_pct: warmup?.eyePct ?? null,
    warmup_notes_pct: warmup?.notesPct ?? null,
    warmup_simulated: warmup ? Boolean(warmup.simulated) : null,
    // Task 2: the next rep from the product
    t2_time_to_start_sec: sec(diff(hubStart?.t, done?.t)),
    t2_from: (task2Start || hubStart)?.origin ?? null,
    t2_used_plan: task2Start ? Boolean(task2Start.planned) : hubStart ? Boolean(hubStart.planned) : null,
    t2_eye_pct: task2?.eyePct ?? null,
    t2_notes_pct: task2?.notesPct ?? null,
    t2_fix: task2?.fix ?? null,
    t2_simulated: task2 ? Boolean(task2.simulated) : null,
    // Change from the warm-up to that rep (positive eye / negative notes = better)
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
