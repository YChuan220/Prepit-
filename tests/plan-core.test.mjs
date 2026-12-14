import { test } from 'node:test';
import assert from 'node:assert/strict';
import { makePlan, buildPath, unitsOf, currentNode, daysLeft, streak, dailyTasks, suggestedPerWeek, isoDay, parseDate, weekStrip, profileStats } from '../public/js/plan-core.js';

const NOW = new Date(2026, 11, 14, 10, 0).getTime(); // Mon 14 Dec 2026, 10:00
const DAY = 864e5;
const plan = (extra = {}) => makePlan({ date: '2026-12-28', formats: ['oneOnOne', 'panel'], perWeek: 4, sessionMin: 5, field: 'marketing', ...extra }, NOW);

test('makePlan fills safe defaults and rejects junk', () => {
  const p = makePlan({ date: 'soon', formats: ['dance'], perWeek: 99, sessionMin: 2, field: 'x' }, NOW);
  assert.equal(p.date, null);
  assert.deepEqual(p.formats, ['oneOnOne']);
  assert.equal(p.perWeek, 3);
  assert.equal(p.sessionMin, 5);
  assert.equal(p.field, 'marketing');
  assert.equal(p.personality, 'mixed');
});

test('daysLeft and the suggested rhythm', () => {
  assert.equal(daysLeft(plan(), NOW), 14);
  assert.equal(daysLeft({ date: null }, NOW), null);
  assert.equal(suggestedPerWeek('2026-12-18', NOW), 5);
  assert.equal(suggestedPerWeek('2027-02-01', NOW), 3);
});

test('the path fits before the interview, climbs in difficulty and ends with the final mock', () => {
  const path = buildPath(plan(), [], NOW);
  assert.equal(path.length, 8); // 14 days at 4 a week
  assert.ok(path.every((n) => parseDate(n.date) < parseDate('2026-12-28')));
  assert.equal(path[0].format, 'oneOnOne');
  assert.equal(path[0].personality, 'warm');
  assert.ok(path[0].sec <= 180);
  assert.equal(path.at(-1).kind, 'final');
  assert.equal(path.at(-1).personality, 'strict');
  assert.ok(path.some((n) => n.format === 'panel'));
  assert.equal(path[3].kind, 'checkpoint');
  for (let i = 1; i < path.length; i++) assert.ok(path[i].stage >= path[i - 1].stage);
});

test('a warm-only plan stays warm; group plans practise group interviews after the warm-up', () => {
  const path = buildPath(plan({ personality: 'warm', formats: ['group'] }), [], NOW);
  assert.ok(path.every((n) => n.personality === 'warm'));
  assert.equal(path[0].playFormat, 'oneOnOne');
  assert.ok(path.slice(3).every((n) => n.playFormat === 'group'));
});

test('no date gives four weeks of sessions', () => {
  const path = buildPath(plan({ date: null, perWeek: 3 }), [], NOW);
  assert.equal(path.length, 12);
});

test('planned sessions fill the path in order', () => {
  const p = plan();
  const history = [{ planned: true, at: NOW + 1000 }, { planned: false, at: NOW + 2000 }, { planned: true, at: NOW + 3000 }];
  const path = buildPath(p, history, NOW + DAY);
  assert.deepEqual(path.slice(0, 4).map((n) => n.status), ['done', 'done', 'current', 'locked']);
  assert.equal(currentNode(path).index, 2);
  assert.equal(unitsOf(path, p)[0].nodes.length, 4);
});

test('streak counts days in a row, alive until the end of today', () => {
  const day = (n) => isoDay(NOW - n * DAY);
  assert.equal(streak([day(1), day(2), day(3)], [], NOW), 3);
  assert.equal(streak([day(0), day(1)], [], NOW), 2);
  assert.equal(streak([day(2)], [], NOW), 0);
  assert.equal(streak([], [{ at: NOW }], NOW), 1);
});

test('daily tasks: check in, the planned session, a drill on the weaker signal', () => {
  const history = [{ at: NOW - DAY, metrics: { eyePct: 70, gesturePct: 20 } }];
  const tasks = dailyTasks(plan(), history, [isoDay(NOW)], NOW);
  assert.deepEqual(tasks.map((x) => x.id), ['checkin', 'session', 'drill']);
  assert.equal(tasks[0].done, true);
  assert.equal(tasks[1].done, false);
  assert.equal(tasks[2].focus, 'gesture');
});

test('the week strip runs Monday to Sunday and marks practice days', () => {
  const wed = new Date(2026, 11, 16, 9).getTime();
  const week = weekStrip(['2026-12-14'], [{ at: new Date(2026, 11, 15, 20).getTime() }], wed);
  assert.equal(week.length, 7);
  assert.equal(week[0].iso, '2026-12-14');
  assert.equal(week[6].iso, '2026-12-20');
  assert.deepEqual(week.map((d) => d.done), [true, true, false, false, false, false, false]);
  assert.equal(week[2].today, true);
  assert.deepEqual(week.map((d) => d.future), [false, false, false, true, true, true, true]);
  // A Sunday belongs to the week that started on Monday before it.
  assert.equal(weekStrip([], [], new Date(2026, 11, 20, 12).getTime())[0].iso, '2026-12-14');
});

test('profile stats count sessions, minutes and completed plans', () => {
  const p = plan({ date: '2026-12-20', perWeek: 2 });
  const path = buildPath(p, [], NOW);
  const history = path.map((_, i) => ({ at: NOW + i * 1000, planned: true, seconds: 300 }));
  const done = profileStats(p, history, [], NOW);
  assert.equal(done.sessions, path.length);
  assert.equal(done.minutes, path.length * 5);
  assert.equal(done.completedPlans, 1);
  assert.equal(profileStats(p, history.slice(1), [{}], NOW).completedPlans, 1);
  assert.deepEqual(profileStats(null, [], [], NOW), { sessions: 0, minutes: 0, completedPlans: 0 });
});
