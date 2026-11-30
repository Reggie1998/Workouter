import { describe, expect, it } from 'vitest';
import { buildSessionExercise, nextOpenSet, pickExerciseForItem, prefillSets, setWeight, swapExercise } from './sessionBuilder';
import { muscleStats } from './weeklyStats';
import { sessionVolume } from './progress';
import { DEFAULT_SETTINGS, type TemplateItem } from './types';
import { ex, session, sets } from './testUtils';
import { prescription } from './format';

const triceps: TemplateItem = {
  exerciseId: 'pushdown',
  alternatives: ['overhead'],
  rotate: true,
  sets: 3,
  repsMin: 3,
  repsMax: 10,
  restSec: 90,
};

describe('rotation', () => {
  it('alternates per completed session of the same workout', () => {
    expect(pickExerciseForItem(triceps, 'push', [])).toBe('pushdown');
    const s1 = session(1000, [{ exerciseId: 'pushdown', sets: sets([30, 10]) }], { templateId: 'push' });
    expect(pickExerciseForItem(triceps, 'push', [s1])).toBe('overhead');
    const s2 = session(2000, [{ exerciseId: 'overhead', sets: sets([20, 10]) }], { templateId: 'push' });
    expect(pickExerciseForItem(triceps, 'push', [s1, s2])).toBe('pushdown');
  });

  it('ignores other workouts, active/deleted sessions; non-rotating slots use the default', () => {
    const otherWorkout = session(3000, [{ exerciseId: 'pushdown', sets: sets([30, 10]) }], { templateId: 'arms' });
    const active = session(4000, [{ exerciseId: 'pushdown', sets: sets([30, 10]) }], { templateId: 'push', status: 'active' });
    expect(pickExerciseForItem(triceps, 'push', [otherWorkout, active])).toBe('pushdown');
    expect(pickExerciseForItem({ ...triceps, rotate: false }, 'push', [session(1, [{ exerciseId: 'pushdown', sets: sets([1, 1]) }], { templateId: 'push' })])).toBe('pushdown');
  });

  it('continues after a manual swap', () => {
    const swapped = session(1000, [{ exerciseId: 'overhead', sets: sets([20, 10]) }], { templateId: 'push' });
    expect(pickExerciseForItem(triceps, 'push', [swapped])).toBe('pushdown');
  });
});

describe('warm-ups', () => {
  it('pre-fills warm-ups at a fraction of the working weight, before working sets', () => {
    const last = session(1000, [{ exerciseId: 'bench', sets: sets([80, 6], [80, 5], [77.5, 5]) }]);
    const s = prefillSets('bench', { sets: 3, warmupSets: 1, repsMax: 8 }, [last]);
    expect(s.map((x) => [x.warmup ?? false, x.weight, x.reps])).toEqual([
      [true, 40, 8],
      [false, 80, 6],
      [false, 80, 5],
      [false, 77.5, 5],
    ]);
  });

  it('reuses last warm-up weights and does not use warm-ups for working pre-fill', () => {
    const last = session(1000, [
      { exerciseId: 'bench', sets: [{ weight: 60, reps: 5, done: true, warmup: true }, ...sets([90, 5])] },
    ]);
    const s = prefillSets('bench', { sets: 1, warmupSets: 1, repsMax: 8 }, [last]);
    expect(s).toMatchObject([
      { warmup: true, weight: 60, reps: 5 },
      { weight: 90, reps: 5 },
    ]);
  });

  it('excludes warm-ups from weekly muscle stats and volume', () => {
    const bench = ex('bench', ['chest']);
    const onlyWarmup = session(Date.now(), [{ exerciseId: 'bench', sets: [{ weight: 40, reps: 8, done: true, warmup: true }] }]);
    const stats = muscleStats([onlyWarmup], [bench], DEFAULT_SETTINGS, { start: 0, end: Infinity });
    expect(stats.find((s) => s.muscle === 'chest')!.score).toBe(0);
    expect(sessionVolume(onlyWarmup).sets).toBe(0);
  });
});

describe('buildSessionExercise / swap / format', () => {
  it('copies options, failure flag and set range', () => {
    const se = buildSessionExercise({ exerciseId: 'curl', sets: 3, setsMin: 1, repsMin: 10, repsMax: 15, toFailure: true, alternatives: ['hammer'], restSec: 60 }, 't', []);
    expect(se).toMatchObject({ exerciseId: 'curl', options: ['curl', 'hammer'], setsMin: 1, toFailure: true });
    expect(se.sets).toHaveLength(3);
  });

  it('swap keeps done sets and re-fills the rest from the new exercise', () => {
    const hist = session(1000, [{ exerciseId: 'machine', sets: sets([100, 8], [100, 7]) }]);
    const se = buildSessionExercise({ exerciseId: 'dips', alternatives: ['machine'], sets: 2, repsMin: 3, repsMax: 8, restSec: 120 }, 't', []);
    se.sets[0] = { ...se.sets[0], weight: 10, reps: 8, done: true };
    const swapped = swapExercise(se, 'machine', [hist]);
    expect(swapped.exerciseId).toBe('machine');
    expect(swapped.sets).toMatchObject([{ weight: 10, done: true }, { weight: 100, reps: 8, done: false }]);
  });

  it('formats prescriptions', () => {
    expect(prescription({ sets: 3, warmupSets: 1, repsMin: 3, repsMax: 8 })).toBe('1W + 3×3–8');
    expect(prescription({ sets: 3, repsMin: 3, repsMax: 10, toFailure: true })).toBe('3×max');
    expect(prescription({ sets: 3, setsMin: 1, repsMin: 10, repsMax: 15 })).toBe('1–3×10–15');
  });
});

describe('setWeight (carry forward)', () => {
  const se = {
    exerciseId: 'bench',
    restSec: 120,
    sets: [
      { weight: 40, reps: 8, done: true, warmup: true },
      { weight: 80, reps: 6, done: true },
      { weight: 80, reps: 6, done: false },
      { weight: 77.5, reps: 6, done: false },
    ],
  };

  it('later unfinished working sets follow; done sets and warm-ups do not', () => {
    const fresh = { ...se, sets: se.sets.map((s, i) => (i === 1 ? { ...s, done: false } : s)) };
    expect(setWeight(fresh, 1, 82.5).sets.map((s) => s.weight)).toEqual([40, 82.5, 82.5, 82.5]);
    // Editing a later set only affects sets after it
    expect(setWeight(se, 2, 75).sets.map((s) => s.weight)).toEqual([40, 80, 75, 75]);
    // Changing a warm-up never touches working sets
    expect(setWeight(se, 0, 50).sets.map((s) => s.weight)).toEqual([50, 80, 80, 77.5]);
    // Each set stays individually adjustable afterwards
    expect(setWeight(setWeight(fresh, 1, 82.5), 3, 80).sets.map((s) => s.weight)).toEqual([40, 82.5, 82.5, 80]);
  });

  it('nextOpenSet finds the first unfinished set', () => {
    expect(nextOpenSet(se)).toBe(2);
    expect(nextOpenSet({ ...se, sets: se.sets.map((s) => ({ ...s, done: true })) })).toBe(-1);
  });

  it('skipped sets are passed over and never follow weight changes', () => {
    const skipped = { ...se, sets: se.sets.map((s, i) => (i === 2 ? { ...s, skipped: true } : s)) };
    expect(nextOpenSet(skipped)).toBe(3);
    expect(nextOpenSet({ ...skipped, sets: skipped.sets.map((s, i) => (i === 3 ? { ...s, skipped: true } : s)) })).toBe(-1);
    expect(setWeight({ ...skipped, sets: skipped.sets.map((s, i) => (i === 1 ? { ...s, done: false } : s)) }, 1, 85).sets.map((s) => s.weight)).toEqual([40, 85, 80, 85]);
  });
});
