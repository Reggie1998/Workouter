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
  exerciseId: string;
  sets: number;
  repsMin: number;
  repsMax: number;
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
}

export interface SetLog {
  reps: number;
  weight: number;
  done: boolean;
  completedAt?: number;
}

export interface SessionExercise {
  exerciseId: string;
  restSec: number;
  repsMin?: number;
  repsMax?: number;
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
