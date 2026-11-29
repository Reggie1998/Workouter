import { describe, expect, it } from 'vitest';
import { e1rm, exerciseHistory, lastPerformance, sessionPrs, sessionVolume, weeklySessionSeries } from './progress';
import { session, sets } from './testUtils';
import { weekRange } from './time';

describe('e1rm', () => {
  it('uses Epley and handles edge cases', () => {
    expect(e1rm(100, 1)).toBe(100);
    expect(e1rm(100, 10)).toBeCloseTo(133.33, 1);
    expect(e1rm(0, 10)).toBe(0);
    expect(e1rm(100, 0)).toBe(0);
  });
});

describe('exerciseHistory', () => {
  const s1 = session(1000, [{ exerciseId: 'bench', sets: sets([60, 10], [60, 8]) }]);
  const s2 = session(2000, [{ exerciseId: 'bench', sets: sets([65, 8]) }]);
  const s3 = session(3000, [{ exerciseId: 'bench', sets: sets([62.5, 8]) }]);
  const other = session(1500, [{ exerciseId: 'squat', sets: sets([100, 5]) }]);

  it('creates one point per session in date order with PR flags', () => {
    const h = exerciseHistory('bench', [s3, other, s1, s2]);
    expect(h.map((p) => p.sessionId)).toEqual([s1.id, s2.id, s3.id]);
    expect(h[0]).toMatchObject({ topWeight: 60, topWeightReps: 10, volume: 1080, sets: 2, isWeightPr: false });
    expect(h[1]).toMatchObject({ topWeight: 65, isWeightPr: true });
    expect(h[2]).toMatchObject({ isWeightPr: false, isE1rmPr: false });
  });

  it('ignores undone sets', () => {
    const s = session(1000, [{ exerciseId: 'bench', sets: [{ weight: 200, reps: 5, done: false }, ...sets([50, 5])] }]);
    expect(exerciseHistory('bench', [s])[0].topWeight).toBe(50);
  });
});

describe('sessionPrs', () => {
  it('detects weight and e1rm PRs relative to earlier sessions only', () => {
    const s1 = session(1000, [{ exerciseId: 'bench', sets: sets([60, 5]) }]);
    const s2 = session(2000, [{ exerciseId: 'bench', sets: sets([60, 8]) }]); // same weight, more reps
    const s3 = session(3000, [{ exerciseId: 'bench', sets: sets([70, 3]) }]);
    const all = [s1, s2, s3];
    expect(sessionPrs(s1, all)).toEqual([]); // first time isn't a PR
    expect(sessionPrs(s2, all)).toMatchObject([{ kind: 'e1rm' }]);
    expect(sessionPrs(s3, all)).toMatchObject([{ kind: 'weight', value: 70, previous: 60 }]);
  });
});

describe('sessionVolume / lastPerformance', () => {
  it('sums done sets', () => {
    const s = session(1, [{ exerciseId: 'a', sets: [...sets([10, 10], [20, 5]), { weight: 99, reps: 99, done: false }] }]);
    expect(sessionVolume(s)).toEqual({ sets: 2, reps: 15, volume: 200 });
  });
  it('returns the most recent completed sets for an exercise', () => {
    const a = session(1000, [{ exerciseId: 'a', sets: sets([10, 10]) }]);
    const b = session(2000, [{ exerciseId: 'a', sets: sets([12, 8]) }]);
    expect(lastPerformance('a', [a, b])?.sets[0].weight).toBe(12);
    expect(lastPerformance('a', [a, b], b.id)?.sets[0].weight).toBe(10);
    expect(lastPerformance('zzz', [a, b])).toBeUndefined();
  });
});

describe('weeklySessionSeries', () => {
  it('buckets sessions by week', () => {
    const now = new Date(2026, 10, 25, 12).getTime();
    const thisWeek = weekRange(now, 'monday');
    const s1 = session(thisWeek.start + 1000, []);
    const s2 = session(thisWeek.start - 1000, [], { durationSec: 1800 });
    const series = weeklySessionSeries([s1, s2], 'monday', 3, now);
    expect(series.map((w) => w.sessions)).toEqual([0, 1, 1]);
    expect(series[1].totalSec).toBe(1800);
  });
});
