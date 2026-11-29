import { db } from './schema';
import { create, ensureCycle, save } from './repo';
import { seedId } from './seed';
import type { TemplateItem, WorkoutTemplate } from '../domain/types';

/** A plan item written with exercise names (resolved to library ids). */
type PlanItem = Omit<TemplateItem, 'exerciseId' | 'alternatives'> & { exercise: string; alternatives?: string[] };

export interface StarterPlan {
  name: string;
  description: string;
  templates: { name: string; items: PlanItem[] }[];
}

export const PUSH_PULL_LOWER: StarterPlan = {
  name: 'Push / Pull / Lower body',
  description: '3-day rotation. Heavy 3–8 rep compounds, isolation work after.',
  templates: [
    {
      name: 'Push',
      items: [
        { exercise: 'Bench Press', warmupSets: 1, sets: 3, repsMin: 3, repsMax: 8, restSec: 180 },
        { exercise: 'Incline Dumbbell Press', sets: 3, repsMin: 3, repsMax: 8, restSec: 150 },
        // "Dips or machine press": pick during the workout
        { exercise: 'Dips', alternatives: ['Machine Chest Press'], sets: 2, repsMin: 3, repsMax: 8, restSec: 120 },
        // Alternates every Push day: pushdown → DB overhead extension → pushdown …
        {
          exercise: 'Triceps Pushdown',
          alternatives: ['Dumbbell Overhead Triceps Extension'],
          rotate: true,
          sets: 3,
          repsMin: 3,
          repsMax: 10,
          restSec: 90,
        },
        { exercise: 'Cable Lateral Raise', sets: 3, repsMin: 10, repsMax: 15, restSec: 60 },
      ],
    },
    {
      name: 'Pull',
      items: [
        { exercise: 'Pull-up', sets: 3, repsMin: 3, repsMax: 10, toFailure: true, restSec: 150 },
        { exercise: 'Machine Pulldown', sets: 2, repsMin: 3, repsMax: 8, restSec: 120 },
        { exercise: 'Seated Cable Row', sets: 3, repsMin: 3, repsMax: 8, restSec: 120 },
        { exercise: 'Dumbbell Curl', sets: 3, repsMin: 6, repsMax: 12, restSec: 90 },
        { exercise: 'Wrist Curl', setsMin: 1, sets: 3, repsMin: 10, repsMax: 15, restSec: 60 },
      ],
    },
    {
      name: 'Lower body',
      items: [
        { exercise: 'Deadlift', sets: 3, repsMin: 3, repsMax: 8, restSec: 180 },
        { exercise: 'Back Squat', sets: 3, repsMin: 3, repsMax: 8, restSec: 180 },
        { exercise: 'Leg Extension', sets: 3, repsMin: 3, repsMax: 8, restSec: 90 },
        { exercise: 'Leg Curl', sets: 2, repsMin: 3, repsMax: 8, restSec: 90 },
        { exercise: 'Standing Calf Raise', sets: 2, repsMin: 8, repsMax: 15, toFailure: true, restSec: 60 },
      ],
    },
  ],
};

export function resolvePlanItems(items: PlanItem[]): TemplateItem[] {
  return items.map(({ exercise, alternatives, ...rest }) => ({
    ...rest,
    exerciseId: seedId(exercise),
    ...(alternatives?.length ? { alternatives: alternatives.map(seedId) } : {}),
  }));
}

/**
 * Create the plan's workouts. If the cycle is empty (or `replaceCycle`), the cycle
 * becomes these workouts in order.
 */
export async function addPlan(plan: StarterPlan, opts: { replaceCycle?: boolean } = {}): Promise<WorkoutTemplate[]> {
  const created: WorkoutTemplate[] = [];
  for (const t of plan.templates) created.push(await create<WorkoutTemplate>('templates', { name: t.name, items: resolvePlanItems(t.items) }));
  const cycle = await ensureCycle();
  if (opts.replaceCycle || cycle.templateIds.length === 0) await save('cycles', { ...cycle, templateIds: created.map((t) => t.id) });
  return created;
}

/** First launch: install the default plan, unless the user already has workouts. Runs once per device. */
export async function ensureDefaultPlan(): Promise<void> {
  if (await db.meta.get('defaultPlan')) return;
  if ((await db.templates.count()) === 0) await addPlan(PUSH_PULL_LOWER);
  await db.meta.put({ key: 'defaultPlan', value: Date.now() });
}
