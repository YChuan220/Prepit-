import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextVariant, summarizeSession, toCSV } from '../public/js/study-core.js';

const s = (segment, variant) => ({ segment, variant });

test('nextVariant starts with short and runs short, long, long, short within a segment', () => {
  const order = [];
  const sessions = [];
  for (let i = 0; i < 6; i += 1) {
    const v = nextVariant(sessions, 'group');
    order.push(v);
    sessions.push(s('group', v));
  }
  assert.deepEqual(order, ['short', 'long', 'long', 'short', 'short', 'long']);
});

test('nextVariant balances each segment on its own', () => {
  const sessions = [s('group', 'short'), s('group', 'short'), s('solo', 'long')];
  assert.equal(nextVariant(sessions, 'group'), 'long');
  assert.equal(nextVariant(sessions, 'solo'), 'short');
});

const session = (events) => ({ pid: 'G01', segment: 'group', variant: 'short', startedAt: Date.UTC(2026, 11, 10, 6), events });

const fullRun = [
  { t: 1000, type: 'ob_screen', screen: 'form:1' },
  { t: 21000, type: 'ob_screen', screen: 'form:2' },
  { t: 26000, type: 'ob_back' },
  { t: 27000, type: 'ob_screen', screen: 'form:1' },
  { t: 30000, type: 'ob_screen', screen: 'form:2' },
  { t: 45000, type: 'ob_screen', screen: 'building' },
  { t: 47000, type: 'ob_screen', screen: 'plan' },
  { t: 60000, type: 'ob_screen', screen: 'device' },
  { t: 70000, type: 'ob_device', status: 'ok' },
  { t: 160000, type: 'rep_result', origin: 'onboarding', seconds: 60, eyePct: 40, notesPct: 35, fix: 'reading', simulated: false },
  { t: 190000, type: 'ob_done' },
  { t: 200000, type: 'hub_start', planned: false, situation: 'panel' },
  { t: 205000, type: 'hub_start', planned: true, situation: 'hiring' },
  { t: 340000, type: 'rep_result', origin: 'hub', seconds: 120, eyePct: 58, notesPct: 20, fix: 'eye', simulated: false },
];

test('summarizeSession measures task 1 from the first onboarding screen', () => {
  const r = summarizeSession(session(fullRun));
  assert.equal(r.t1_questions_sec, 44);
  assert.equal(r.t1_to_plan_sec, 46);
  assert.equal(r.t1_plan_to_device_sec, 13);
  assert.equal(r.t1_question_screens, 4);
  assert.equal(r.t1_backs, 1);
  assert.equal(r.t1_device, 'ok');
  assert.equal(r.t1_completed, true);
  assert.equal(r.warmup_eye_pct, 40);
  assert.equal(r.started_at, '2026-12-10T06:00:00.000Z');
});

test('summarizeSession takes task 2 from the hub rep and the start that led to it', () => {
  const r = summarizeSession(session(fullRun));
  assert.equal(r.t2_time_to_start_sec, 10);
  assert.equal(r.t2_used_plan, true);
  assert.equal(r.t2_eye_pct, 58);
  assert.equal(r.delta_eye_pct, 18);
  assert.equal(r.delta_notes_pct, -15);
});

test('summarizeSession leaves unknowns empty when a participant stops early', () => {
  const r = summarizeSession(session(fullRun.slice(0, 3)));
  assert.equal(r.t1_questions_sec, null);
  assert.equal(r.t1_completed, false);
  assert.equal(r.warmup_eye_pct, null);
  assert.equal(r.t2_used_plan, null);
  assert.equal(r.delta_eye_pct, null);
});

test('toCSV quotes commas and quotes, and starts with a BOM', () => {
  const csv = toCSV([{ pid: 'G01', note: 'said "hi", left' }, { pid: 'G02', note: null }]);
  assert.ok(csv.startsWith('﻿pid,note\r\n'));
  assert.ok(csv.includes('G01,"said ""hi"", left"'));
  assert.ok(csv.includes('G02,\r\n'));
});
