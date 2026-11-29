import { describe, expect, it } from 'vitest';
import { muscleStats, statusFor } from './weeklyStats';
import { weekRange } from './time';
import { DEFAULT_SETTINGS } from './types';
import { ex, session, sets } from './testUtils';

const bench = ex('bench', ['chest'], ['triceps', 'frontDelts']);
const fly = ex('fly', ['chest']);
const pushdown = ex('pushdown', ['triceps']);
const squat = ex('squat', ['quads', 'glutes'], ['hamstrings']);
const exercises = [bench, fly, pushdown, squat];

// Wednesday 2026-11-25 12:00 local
const WED = new Date(2026, 10, 25, 12).getTime();
const DAY = 86_400_000;
const week = weekRange(WED, 'monday');
const stat = (stats: ReturnType<typeof muscleStats>, m: string) => stats.find((s) => s.muscle === m)!;

describe('muscleStats', () => {
  it('counts a muscle once per session (max contribution), not per exercise', () => {
    const s = session(WED, [
      { exerciseId: 'bench', sets: sets([60, 10], [60, 10]) },
      { exerciseId: 'fly', sets: sets([20, 12]) },
    ]);
    const stats = muscleStats([s], exercises, DEFAULT_SETTINGS, week);
    expect(stat(stats, 'chest').score).toBe(1);
    expect(stat(stats, 'chest').sets).toBe(3);
  });

  it('weights secondary muscles at 0.5 and primary wins over secondary in the same session', () => {
    const benchOnly = session(WED, [{ exerciseId: 'bench', sets: sets([60, 10], [60, 10]) }]);
    let stats = muscleStats([benchOnly], exercises, DEFAULT_SETTINGS, week);
    expect(stat(stats, 'triceps').score).toBe(0.5);
    expect(stat(stats, 'triceps').sets).toBe(1); // 2 sets × 0.5

    const withPushdown = session(WED + DAY, [
      { exerciseId: 'bench', sets: sets([60, 10]) },
      { exerciseId: 'pushdown', sets: sets([30, 12]) },
    ]);
    stats = muscleStats([withPushdown], exercises, DEFAULT_SETTINGS, week);
    expect(stat(stats, 'triceps').score).toBe(1);
  });

  it('sums across sessions in the week and assigns red / yellow / green', () => {
    const a = session(WED - DAY, [{ exerciseId: 'bench', sets: sets([60, 10]) }]);
    const b = session(WED, [{ exerciseId: 'bench', sets: sets([60, 10]) }]);
    const stats = muscleStats([a, b], exercises, DEFAULT_SETTINGS, week);
    expect(stat(stats, 'chest')).toMatchObject({ score: 2, status: 'green' });
    expect(stat(stats, 'triceps')).toMatchObject({ score: 1, status: 'yellow' });
    expect(stat(stats, 'quads')).toMatchObject({ score: 0, status: 'red' });
  });

  it('ignores sessions outside the week, unfinished sessions, deleted sessions and undone sets', () => {
    const lastWeek = session(week.start - 1, [{ exerciseId: 'squat', sets: sets([100, 5]) }]);
    const nextWeek = session(week.end, [{ exerciseId: 'squat', sets: sets([100, 5]) }]);
    const active = session(WED, [{ exerciseId: 'squat', sets: sets([100, 5]) }], { status: 'active' });
    const deleted = session(WED, [{ exerciseId: 'squat', sets: sets([100, 5]) }], { deletedAt: WED });
    const undone = session(WED, [{ exerciseId: 'squat', sets: [{ weight: 100, reps: 5, done: false }] }]);
    const stats = muscleStats([lastWeek, nextWeek, active, deleted, undone], exercises, DEFAULT_SETTINGS, week);
    expect(stat(stats, 'quads').score).toBe(0);
  });

  it('respects per-muscle targets and custom weights', () => {
    const s = session(WED, [{ exerciseId: 'squat', sets: sets([100, 5]) }]);
    const settings = { ...DEFAULT_SETTINGS, secondaryWeight: 0.25, perMuscleTarget: { quads: 1 } };
    const stats = muscleStats([s], exercises, settings, week);
    expect(stat(stats, 'quads')).toMatchObject({ target: 1, status: 'green' });
    expect(stat(stats, 'hamstrings').score).toBe(0.25);
  });
});

describe('statusFor', () => {
  it('maps score to colour', () => {
    expect(statusFor(0, 2)).toBe('red');
    expect(statusFor(0.5, 2)).toBe('yellow');
    expect(statusFor(1.5, 2)).toBe('yellow');
    expect(statusFor(2, 2)).toBe('green');
    expect(statusFor(3, 2)).toBe('green');
  });
});

describe('weekRange', () => {
  it('starts on Monday 00:00 local and spans 7 days', () => {
    const r = weekRange(WED, 'monday');
    const start = new Date(r.start);
    expect(start.getDay()).toBe(1);
    expect(start.getHours()).toBe(0);
    expect(new Date(r.end).getDay()).toBe(1);
    expect(r.start).toBeLessThanOrEqual(WED);
    expect(r.end).toBeGreaterThan(WED);
  });
  it('supports sunday starts and offsets', () => {
    const r = weekRange(WED, 'sunday', -1);
    expect(new Date(r.start).getDay()).toBe(0);
    expect(r.end).toBeLessThanOrEqual(WED);
  });
  it('treats Sunday as the end of a Monday-start week', () => {
    const sunday = new Date(2026, 10, 29, 20).getTime();
    expect(weekRange(sunday, 'monday').start).toBe(weekRange(WED, 'monday').start);
  });
});
