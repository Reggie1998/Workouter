import { describe, expect, it } from 'vitest';
import { activeRest, closeRests, restRemainingSec, sessionElapsedSec, totalRestSec } from './timer';
import { formatDuration } from './time';

describe('timer (derived from timestamps)', () => {
  it('computes elapsed time from startedAt, frozen at endedAt', () => {
    expect(sessionElapsedSec({ startedAt: 0 }, 65_400)).toBe(65);
    expect(sessionElapsedSec({ startedAt: 0, endedAt: 10_000 }, 999_999)).toBe(10);
  });

  it('tracks rest countdown, overtime and totals', () => {
    const rests = [
      { startedAt: 0, plannedEndAt: 60_000, endedAt: 70_000 },
      { startedAt: 100_000, plannedEndAt: 190_000 },
    ];
    const s = { rests };
    expect(activeRest(s)).toBe(rests[1]);
    expect(restRemainingSec(rests[1], 130_000)).toBe(60);
    expect(restRemainingSec(rests[1], 200_000)).toBe(-10);
    expect(totalRestSec(rests, 130_000)).toBe(70 + 30);
    const closed = closeRests(rests, 150_000);
    expect(activeRest({ rests: closed })).toBeUndefined();
    expect(totalRestSec(closed, 999_999)).toBe(70 + 50);
  });

  it('formats durations', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(75)).toBe('1:15');
    expect(formatDuration(3725)).toBe('1:02:05');
    expect(formatDuration(-5)).toBe('-0:05');
  });
});
