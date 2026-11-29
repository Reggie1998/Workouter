import { MUSCLE_IDS, type MuscleId } from './muscles';
import { inRange, type Range } from './time';
import { isWorkingSet, type Exercise, type Session, type Settings } from './types';

export type MuscleStatus = 'red' | 'yellow' | 'green';

export interface MuscleStat {
  muscle: MuscleId;
  /** Weighted "times trained" in the period (primary = 1, secondary = 0.5 by default). */
  score: number;
  /** Weighted number of completed working sets. */
  sets: number;
  target: number;
  status: MuscleStatus;
}

export type WeightSettings = Pick<
  Settings,
  'primaryWeight' | 'secondaryWeight' | 'weeklyTargetDefault' | 'perMuscleTarget'
>;

export function statusFor(score: number, target: number): MuscleStatus {
  if (score <= 0) return 'red';
  if (score < target) return 'yellow';
  return 'green';
}

export function targetFor(muscle: MuscleId, settings: WeightSettings): number {
  return settings.perMuscleTarget[muscle] ?? settings.weeklyTargetDefault;
}

/**
 * Per-session contribution of each muscle: the maximum weight among the
 * exercises that hit it — doing 3 chest exercises still counts as one chest session.
 * Only exercises with at least one completed working (non-warm-up) set count.
 */
export function sessionMuscleContribution(
  session: Session,
  exercises: Map<string, Exercise>,
  settings: WeightSettings,
): { score: Map<MuscleId, number>; sets: Map<MuscleId, number> } {
  const score = new Map<MuscleId, number>();
  const sets = new Map<MuscleId, number>();
  for (const se of session.exercises) {
    const ex = exercises.get(se.exerciseId);
    if (!ex) continue;
    const doneSets = se.sets.filter(isWorkingSet).length;
    if (doneSets === 0) continue;
    const apply = (muscles: MuscleId[], w: number) => {
      for (const m of muscles) {
        score.set(m, Math.max(score.get(m) ?? 0, w));
        sets.set(m, (sets.get(m) ?? 0) + doneSets * w);
      }
    };
    // A muscle listed as both primary & secondary only counts as primary.
    apply(
      ex.secondaryMuscles.filter((m) => !ex.primaryMuscles.includes(m)),
      settings.secondaryWeight,
    );
    apply(ex.primaryMuscles, settings.primaryWeight);
  }
  return { score, sets };
}

export function muscleStats(
  sessions: Session[],
  exercises: Exercise[] | Map<string, Exercise>,
  settings: WeightSettings,
  range: Range,
): MuscleStat[] {
  const exMap = exercises instanceof Map ? exercises : new Map(exercises.map((e) => [e.id, e]));
  const score = new Map<MuscleId, number>();
  const sets = new Map<MuscleId, number>();
  for (const s of sessions) {
    if (s.status !== 'done' || s.deletedAt || !inRange(s.startedAt, range)) continue;
    const c = sessionMuscleContribution(s, exMap, settings);
    for (const [m, v] of c.score) score.set(m, (score.get(m) ?? 0) + v);
    for (const [m, v] of c.sets) sets.set(m, (sets.get(m) ?? 0) + v);
  }
  return MUSCLE_IDS.map((muscle) => {
    const sc = score.get(muscle) ?? 0;
    const target = targetFor(muscle, settings);
    return { muscle, score: sc, sets: sets.get(muscle) ?? 0, target, status: statusFor(sc, target) };
  });
}
