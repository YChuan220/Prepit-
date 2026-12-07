import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextPid, summarizeSession, toCSV } from '../public/js/study-core.js';

test('nextPid continues after the highest id used', () => {
  assert.equal(nextPid([]), 'P01');
  assert.equal(nextPid([{ pid: 'P01' }, { pid: 'P07' }, { pid: 'P03' }]), 'P08');
  assert.equal(nextPid([{ pid: 'P09' }]), 'P10');
});

const session = (events) => ({ pid: 'P01', group: 'interview', startedAt: Date.UTC(2026, 11, 10, 6), events });

// The practice-first flow, as the product logs it.
const fullRun = [
  { t: 1000, type: 'ob_screen', screen: 'q:moment' },
  { t: 4000, type: 'ob_answer', step: 'moment', value: 'interview' },
  { t: 4300, type: 'ob_screen', screen: 'q:room' },
  { t: 7000, type: 'ob_back', from: 'q:room' },
  { t: 7300, type: 'ob_screen', screen: 'q:moment' },
  { t: 9000, type: 'ob_screen', screen: 'q:room' },
  { t: 12000, type: 'ob_screen', screen: 'q:language' },
  { t: 15000, type: 'ob_screen', screen: 'q:predict' },
  { t: 19000, type: 'ob_answer', step: 'predict', value: 'notes' },
  { t: 21000, type: 'ob_screen', screen: 'device' },
  { t: 30000, type: 'ob_device', status: 'ok' },
  { t: 131000, type: 'rep_result', repId: 1, origin: 'onboarding', seconds: 60, eyePct: 40, notesPct: 35, fix: 'reading', simulated: false },
  { t: 161000, type: 'ob_screen', screen: 'q:when' },
  { t: 171000, type: 'ob_screen', screen: 'q:weekly' },
  { t: 175000, type: 'ob_screen', screen: 'building' },
  { t: 177000, type: 'ob_screen', screen: 'plan' },
  { t: 187000, type: 'ob_done' },
  { t: 200000, type: 'hub_start', planned: false, situation: 'classroom', origin: 'hub' },
  { t: 205000, type: 'hub_start', planned: true, situation: 'panel', origin: 'today' },
  { t: 340000, type: 'rep_result', repId: 2, origin: 'today', seconds: 120, eyePct: 58, notesPct: 20, fix: 'silence', simulated: false },
];

test('summarizeSession times each part of task 1', () => {
  const r = summarizeSession(session(fullRun));
  assert.equal(r.t1_questions_sec, 20);
  assert.equal(r.t1_device_to_review_sec, 110);
  assert.equal(r.t1_review_to_plan_sec, 30);
  assert.equal(r.t1_plan_questions_sec, 16);
  assert.equal(r.t1_plan_to_commit_sec, 10);
  assert.equal(r.t1_total_sec, 186);
  assert.equal(r.t1_backs, 1);
  assert.equal(r.t1_camera, 'ok');
  assert.equal(r.t1_completed, true);
  assert.equal(r.started_at, '2026-12-10T06:00:00.000Z');
});

test('summarizeSession sets the guess against the warm-up result', () => {
  const r = summarizeSession(session(fullRun));
  assert.equal(r.guess, 'notes');
  assert.equal(r.warmup_fix, 'reading');
  assert.equal(r.guess_match, 'match');
  assert.equal(r.warmup_reps, 1);
});

test('summarizeSession takes task 2 from the rep and the start that led to it', () => {
  const r = summarizeSession(session(fullRun));
  assert.equal(r.t2_time_to_start_sec, 13);
  assert.equal(r.t2_from, 'today');
  assert.equal(r.t2_used_plan, true);
  assert.equal(r.t2_eye_pct, 58);
  assert.equal(r.delta_eye_pct, 18);
  assert.equal(r.delta_notes_pct, -15);
});

test('summarizeSession leaves unknowns empty when a participant stops early', () => {
  const r = summarizeSession(session(fullRun.slice(0, 9)));
  assert.equal(r.t1_questions_sec, null);
  assert.equal(r.t1_completed, false);
  assert.equal(r.guess, 'notes');
  assert.equal(r.guess_match, null);
  assert.equal(r.t2_used_plan, null);
  assert.equal(r.delta_eye_pct, null);
});

test('toCSV quotes commas and quotes, and starts with a BOM', () => {
  const csv = toCSV([{ pid: 'P01', note: 'said "hi", left' }, { pid: 'P02', note: null }]);
  assert.ok(csv.startsWith('﻿pid,note\r\n'));
  assert.ok(csv.includes('P01,"said ""hi"", left"'));
  assert.ok(csv.includes('P02,\r\n'));
});
