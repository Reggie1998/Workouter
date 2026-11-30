import type { MuscleId } from './muscles';

/** Fields every persisted record carries, so it can be synced later. */
export interface BaseRecord {
  id: string;
  createdAt: number;
  updatedAt: number;
  deletedAt?: number;
}

export interface Exercise extends BaseRecord {
  name: string;
  primaryMuscles: MuscleId[];
  secondaryMuscles: MuscleId[];
  defaultRestSec: number;
  notes?: string;
}

export interface TemplateItem {
  /** Default exercise (first option). */
  exerciseId: string;
  /**
   * Other exercises for this slot. With `rotate`, the slot cycles through
   * [exerciseId, ...alternatives] each time the workout is done; otherwise
   * they're swap options during the workout ("Dips or machine press").
   */
  alternatives?: string[];
  rotate?: boolean;
  /** Working sets pre-filled in the workout (= max sets). */
  sets: number;
  /** If lower than `sets`, the sets above it are optional ("1–3 sets"). */
  setsMin?: number;
  /** Warm-up sets before the working sets. They don't count in stats. */
  warmupSets?: number;
  repsMin: number;
  repsMax: number;
  /** "Max reps" / "till failure" instead of a rep range. */
  toFailure?: boolean;
  targetWeight?: number;
  restSec: number;
}

export interface WorkoutTemplate extends BaseRecord {
  name: string;
  items: TemplateItem[];
}

export interface Cycle extends BaseRecord {
  name: string;
  templateIds: string[];
  active: boolean;
  /** Manually chosen "up next" position; applies until a workout is finished after `nextSetAt`. */
  nextIndex?: number;
  nextSetAt?: number;
}

export interface SetLog {
  reps: number;
  weight: number;
  done: boolean;
  completedAt?: number;
  /** Warm-up sets are logged but excluded from stats, PRs and volume. */
  warmup?: boolean;
  /** Passed over during the workout: not done, not logged, no longer "up next". */
  skipped?: boolean;
}

/** A completed set that counts toward stats (not a warm-up). */
export const isWorkingSet = (s: SetLog) => s.done && !s.warmup;

/** A set that needs no more attention in the live workout: done or skipped. */
export const isClosedSet = (s: SetLog) => s.done || !!s.skipped;

export interface SessionExercise {
  exerciseId: string;
  /** All exercises this slot may be swapped between (from the template). */
  options?: string[];
  restSec: number;
  repsMin?: number;
  repsMax?: number;
  toFailure?: boolean;
  setsMin?: number;
  sets: SetLog[];
}

export interface RestPeriod {
  startedAt: number;
  /** Planned end of the countdown. */
  plannedEndAt: number;
  /** Actual end (skipped / next set started). Missing while running. */
  endedAt?: number;
}

export type SessionStatus = 'active' | 'done' | 'discarded';

export interface Session extends BaseRecord {
  name: string;
  templateId?: string;
  cycleId?: string;
  /** Position in the cycle this session filled (cycles may repeat a template). */
  cycleIndex?: number;
  startedAt: number;
  endedAt?: number;
  durationSec?: number;
  totalRestSec: number;
  status: SessionStatus;
  exercises: SessionExercise[];
  rests: RestPeriod[];
  notes?: string;
}

export type WeekStart = 'monday' | 'sunday';
export type WeightUnit = 'kg' | 'lb';

export interface Settings extends BaseRecord {
  primaryWeight: number;
  secondaryWeight: number;
  weeklyTargetDefault: number;
  perMuscleTarget: Partial<Record<MuscleId, number>>;
  weekStart: WeekStart;
  weightUnit: WeightUnit;
}

export const DEFAULT_SETTINGS: Omit<Settings, keyof BaseRecord> = {
  primaryWeight: 1,
  secondaryWeight: 0.5,
  weeklyTargetDefault: 2,
  perMuscleTarget: {},
  weekStart: 'monday',
  weightUnit: 'kg',
};
