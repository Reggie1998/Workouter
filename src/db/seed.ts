import { db } from './schema';
import type { Exercise } from '../domain/types';
import type { MuscleId } from '../domain/muscles';

type Seed = [name: string, primary: MuscleId[], secondary: MuscleId[], restSec: number];

// Stable ids (seed-*) so the library doesn't duplicate when syncing devices later.
const SEEDS: Seed[] = [
  // Chest
  ['Bench Press', ['chest'], ['frontDelts', 'triceps'], 150],
  ['Incline Bench Press', ['chest', 'frontDelts'], ['triceps'], 150],
  ['Incline Dumbbell Press', ['chest', 'frontDelts'], ['triceps'], 120],
  ['Dumbbell Bench Press', ['chest'], ['frontDelts', 'triceps'], 120],
  ['Chest Fly (Cable/Machine)', ['chest'], ['frontDelts'], 90],
  ['Push-up', ['chest'], ['frontDelts', 'triceps', 'abs'], 90],
  ['Dips', ['chest', 'triceps'], ['frontDelts'], 120],
  ['Machine Chest Press', ['chest'], ['frontDelts', 'triceps'], 120],
  // Shoulders
  ['Overhead Press', ['frontDelts'], ['sideDelts', 'triceps', 'upperBack'], 150],
  ['Dumbbell Shoulder Press', ['frontDelts'], ['sideDelts', 'triceps'], 120],
  ['Lateral Raise', ['sideDelts'], ['traps'], 60],
  ['Cable Lateral Raise', ['sideDelts'], ['traps'], 60],
  ['Rear Delt Fly', ['rearDelts'], ['upperBack'], 60],
  ['Face Pull', ['rearDelts', 'upperBack'], ['traps'], 60],
  // Back
  ['Pull-up', ['lats'], ['biceps', 'upperBack', 'forearms'], 120],
  ['Chin-up', ['lats', 'biceps'], ['upperBack', 'forearms'], 120],
  ['Lat Pulldown', ['lats'], ['biceps', 'upperBack'], 90],
  ['Machine Pulldown', ['lats'], ['biceps', 'upperBack'], 120],
  ['Barbell Row', ['upperBack', 'lats'], ['biceps', 'rearDelts', 'lowerBack'], 120],
  ['Dumbbell Row', ['lats', 'upperBack'], ['biceps', 'rearDelts'], 90],
  ['Seated Cable Row', ['upperBack', 'lats'], ['biceps', 'rearDelts'], 90],
  ['Chest-Supported Row', ['upperBack', 'lats'], ['rearDelts', 'biceps'], 90],
  ['Shrug', ['traps'], ['forearms'], 60],
  ['Back Extension', ['lowerBack'], ['glutes', 'hamstrings'], 90],
  // Arms
  ['Barbell Curl', ['biceps'], ['forearms'], 60],
  ['Dumbbell Curl', ['biceps'], ['forearms'], 60],
  ['Hammer Curl', ['biceps', 'forearms'], [], 60],
  ['Wrist Curl', ['forearms'], [], 60],
  ['Reverse Wrist Curl', ['forearms'], [], 60],
  ['Triceps Pushdown', ['triceps'], [], 60],
  ['Overhead Triceps Extension', ['triceps'], [], 60],
  ['Dumbbell Overhead Triceps Extension', ['triceps'], [], 90],
  ['Skull Crusher', ['triceps'], [], 60],
  // Legs
  ['Back Squat', ['quads', 'glutes'], ['adductors', 'lowerBack', 'hamstrings'], 180],
  ['Front Squat', ['quads'], ['glutes', 'abs', 'upperBack'], 180],
  ['Leg Press', ['quads', 'glutes'], ['adductors'], 120],
  ['Bulgarian Split Squat', ['quads', 'glutes'], ['adductors', 'hamstrings'], 90],
  ['Lunge', ['quads', 'glutes'], ['hamstrings', 'adductors'], 90],
  ['Leg Extension', ['quads'], [], 60],
  ['Deadlift', ['hamstrings', 'glutes', 'lowerBack'], ['quads', 'traps', 'forearms', 'upperBack'], 180],
  ['Romanian Deadlift', ['hamstrings', 'glutes'], ['lowerBack', 'forearms'], 120],
  ['Leg Curl', ['hamstrings'], ['calves'], 60],
  ['Hip Thrust', ['glutes'], ['hamstrings'], 90],
  ['Adductor Machine', ['adductors'], [], 60],
  ['Standing Calf Raise', ['calves'], [], 60],
  ['Seated Calf Raise', ['calves'], [], 60],
  // Core
  ['Plank', ['abs'], ['obliques'], 60],
  ['Hanging Leg Raise', ['abs'], ['obliques', 'forearms'], 60],
  ['Cable Crunch', ['abs'], ['obliques'], 60],
  ['Russian Twist', ['obliques'], ['abs'], 60],
];

export function seedId(name: string): string {
  return 'seed-' + name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
}

export function seedExercises(): Exercise[] {
  return SEEDS.map(([name, primaryMuscles, secondaryMuscles, defaultRestSec]) => ({
    id: seedId(name),
    name,
    primaryMuscles,
    secondaryMuscles,
    defaultRestSec,
    createdAt: 0,
    updatedAt: 0,
  }));
}

/** Bump when SEEDS gains exercises, so existing installs receive them too. */
export const SEED_VERSION = 2;

/**
 * Add any library exercises this device doesn't have yet. Never overwrites or
 * resurrects existing ones (edited or soft-deleted seeds stay as the user left them).
 */
export async function ensureSeeded(): Promise<void> {
  const v = (await db.meta.get('seedVersion'))?.value as number | undefined;
  if (v !== undefined && v >= SEED_VERSION) return;
  await db.transaction('rw', db.exercises, db.meta, async () => {
    // updatedAt 0 => never overrides user edits during merge/sync.
    for (const ex of seedExercises()) if (!(await db.exercises.get(ex.id))) await db.exercises.put(ex);
    await db.meta.put({ key: 'seedVersion', value: SEED_VERSION });
  });
}
