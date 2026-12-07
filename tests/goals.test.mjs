import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseDate, daysUntil, whenBucket, suggestedWeekly, weekStart, repsThisWeek,
  sortGoals, primaryGoal, makeGoal, lastRep, comparePrediction,
} from '../public/js/goals.js';

// Wednesday 2026-12-09, 15:00 local time
const NOW = new Date(2026, 11, 9, 15, 0).getTime();

test('parseDate reads local dates and rejects anything else', () => {
  assert.equal(parseDate('2026-12-09'), new Date(2026, 11, 9).getTime());
  assert.equal(parseDate('12/09/2026'), null);
  assert.equal(parseDate(null), null);
});

test('daysUntil counts whole days from today', () => {
  assert.equal(daysUntil('2026-12-09', NOW), 0);
  assert.equal(daysUntil('2026-12-14', NOW), 5);
  assert.equal(daysUntil('2026-12-01', NOW), -8);
  assert.equal(daysUntil(null, NOW), null);
});

test('whenBucket and suggestedWeekly ask for more reps as the date gets closer', () => {
  assert.equal(whenBucket('2026-12-12', NOW), 'week');
  assert.equal(whenBucket('2026-12-30', NOW), 'month');
  assert.equal(whenBucket('2027-03-01', NOW), 'later');
  assert.equal(whenBucket(null, NOW), 'unknown');
  assert.equal(whenBucket('2026-12-01', NOW), 'unknown');
  assert.equal(suggestedWeekly('2026-12-12', NOW), 5);
  assert.equal(suggestedWeekly(null, NOW), 2);
});

test('weekStart is Monday midnight', () => {
  assert.equal(weekStart(NOW), new Date(2026, 11, 7).getTime());
  assert.equal(weekStart(new Date(2026, 11, 13, 23).getTime()), new Date(2026, 11, 7).getTime()); // Sunday
  assert.equal(weekStart(new Date(2026, 11, 14, 1).getTime()), new Date(2026, 11, 14).getTime()); // Monday
});

test('repsThisWeek counts only this week and only the given goal', () => {
  const history = [
    { at: new Date(2026, 11, 9, 10).getTime(), goalId: 'a' },
    { at: new Date(2026, 11, 8, 10).getTime(), goalId: 'b' },
    { at: new Date(2026, 11, 7, 0, 30).getTime(), goalId: 'a' },
    { at: new Date(2026, 11, 6, 22).getTime(), goalId: 'a' }, // last Sunday
  ];
  assert.equal(repsThisWeek(history, 'a', NOW), 2);
  assert.equal(repsThisWeek(history, null, NOW), 3);
});

test('sortGoals puts the soonest first, undated and past goals last, and drops archived ones', () => {
  const g = (id, date, createdAt = 0, archived = false) => ({ id, date, createdAt, archived });
  const order = sortGoals([g('none', null, 5), g('far', '2027-01-20'), g('soon', '2026-12-11'), g('old', '2026-11-01', 9), g('gone', '2026-12-10', 0, true)], NOW).map((x) => x.id);
  assert.deepEqual(order, ['soon', 'far', 'old', 'none']);
});

test('primaryGoal prefers the chosen goal, else the soonest', () => {
  const goals = [{ id: 'a', date: '2027-01-20', createdAt: 1 }, { id: 'b', date: '2026-12-11', createdAt: 2 }];
  assert.equal(primaryGoal(goals, 'a', NOW).id, 'a');
  assert.equal(primaryGoal(goals, 'missing', NOW).id, 'b');
  assert.equal(primaryGoal([], null, NOW), null);
});

test('makeGoal clamps reps per week and drops invalid dates', () => {
  const g = makeGoal({ situation: 'panel', date: '2026-12-12', now: NOW });
  assert.equal(g.weeklyTarget, 5);
  assert.equal(g.date, '2026-12-12');
  assert.equal(makeGoal({ date: 'soon', weeklyTarget: 12, now: NOW }).weeklyTarget, 7);
  assert.equal(makeGoal({ date: 'soon', now: NOW }).date, null);
});

test('lastRep finds the newest rep of a goal', () => {
  const history = [{ id: 3, goalId: 'b' }, { id: 2, goalId: 'a' }, { id: 1, goalId: 'a' }];
  assert.equal(lastRep(history, 'a').id, 2);
  assert.equal(lastRep(history, 'c'), null);
});

test('comparePrediction says whether the guess matched what was measured', () => {
  assert.equal(comparePrediction('notes', 'reading'), 'match');
  assert.equal(comparePrediction('notes', 'silence'), 'miss');
  assert.equal(comparePrediction('nervous', 'reading'), 'unmeasured');
  assert.equal(comparePrediction('unsure', 'reading'), 'open');
  assert.equal(comparePrediction(null, 'reading'), 'open');
});
