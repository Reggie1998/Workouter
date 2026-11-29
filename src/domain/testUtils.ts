import type { Cycle, Exercise, Session, SessionExercise } from './types';
import type { MuscleId } from './muscles';

let n = 0;
export const id = () => `id-${++n}`;

export function ex(name: string, primary: MuscleId[], secondary: MuscleId[] = []): Exercise {
  return { id: name, name, primaryMuscles: primary, secondaryMuscles: secondary, defaultRestSec: 90, createdAt: 0, updatedAt: 0 };
}

export function sets(...pairs: [weight: number, reps: number][]): SessionExercise['sets'] {
  return pairs.map(([weight, reps]) => ({ weight, reps, done: true }));
}

export function session(startedAt: number, exercises: { exerciseId: string; sets: SessionExercise['sets'] }[], extra: Partial<Session> = {}): Session {
  return {
    id: id(),
    name: 'S',
    startedAt,
    endedAt: startedAt + 3600_000,
    durationSec: 3600,
    totalRestSec: 0,
    status: 'done',
    exercises: exercises.map((e) => ({ restSec: 90, ...e })),
    rests: [],
    createdAt: startedAt,
    updatedAt: startedAt,
    ...extra,
  };
}

export function cycle(templateIds: string[]): Cycle {
  return { id: 'cycle', name: 'c', templateIds, active: true, createdAt: 0, updatedAt: 0 };
}
