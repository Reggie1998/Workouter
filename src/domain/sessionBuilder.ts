import { lastPerformance } from './progress';
import { isClosedSet, type Session, type SessionExercise, type SetLog, type TemplateItem } from './types';

/** All exercises a template slot can use: default first, then alternatives (deduped). */
export function slotOptions(item: Pick<TemplateItem, 'exerciseId' | 'alternatives'>): string[] {
  return [...new Set([item.exerciseId, ...(item.alternatives ?? [])])];
}

/**
 * Exercise to use for a slot this time.
 * Rotating slots advance past whatever option was used the last time this workout was done
 * (so "Pushdown, then overhead extension next Push day" works even after manual swaps).
 */
export function pickExerciseForItem(item: TemplateItem, templateId: string | undefined, sessions: Session[]): string {
  const options = slotOptions(item);
  if (!item.rotate || options.length < 2 || !templateId) return item.exerciseId;
  const last = sessions
    .filter((s) => s.status === 'done' && !s.deletedAt && s.templateId === templateId)
    .sort((a, b) => b.startedAt - a.startedAt)
    .find((s) => s.exercises.some((e) => options.includes(e.exerciseId)));
  if (!last) return options[0];
  const used = last.exercises.find((e) => options.includes(e.exerciseId))!.exerciseId;
  return options[(options.indexOf(used) + 1) % options.length];
}

export function lastWarmups(exerciseId: string, sessions: Session[]): SetLog[] | undefined {
  const s = sessions
    .filter((x) => x.status === 'done' && !x.deletedAt)
    .sort((a, b) => b.startedAt - a.startedAt)
    .find((x) => x.exercises.some((e) => e.exerciseId === exerciseId && e.sets.some((st) => st.done && st.warmup)));
  return s?.exercises.find((e) => e.exerciseId === exerciseId)?.sets.filter((st) => st.done && st.warmup);
}

const roundTo = (v: number, step: number) => Math.round(v / step) * step;

type Prescription = Pick<TemplateItem, 'sets' | 'warmupSets' | 'repsMax' | 'toFailure' | 'targetWeight'>;

/** Sets for an exercise, pre-filled from its last performance (or the template targets). */
export function prefillSets(exerciseId: string, p: Prescription, sessions: Session[], weightStep = 2.5): SetLog[] {
  const last = lastPerformance(exerciseId, sessions);
  const working: SetLog[] = Array.from({ length: p.sets }, (_, i) => {
    const prev = last?.sets[Math.min(i, last.sets.length - 1)];
    return {
      reps: prev?.reps ?? (p.toFailure ? 10 : p.repsMax),
      weight: prev?.weight ?? p.targetWeight ?? 0,
      done: false,
    };
  });
  const n = p.warmupSets ?? 0;
  const top = working[0]?.weight ?? 0;
  const prevWarm = lastWarmups(exerciseId, sessions);
  // Warm-ups ramp up evenly: 1 → 50%, 2 → 33% / 67%, …
  const warmups: SetLog[] = Array.from({ length: n }, (_, i) => ({
    reps: prevWarm?.[i]?.reps ?? Math.min(8, p.toFailure ? 8 : p.repsMax),
    weight: prevWarm?.[i]?.weight ?? roundTo((top * (i + 1)) / (n + 1), weightStep),
    done: false,
    warmup: true,
  }));
  return [...warmups, ...working];
}

export function buildSessionExercise(
  item: TemplateItem,
  templateId: string | undefined,
  sessions: Session[],
  weightStep = 2.5,
): SessionExercise {
  const options = slotOptions(item);
  const exerciseId = pickExerciseForItem(item, templateId, sessions);
  return {
    exerciseId,
    options: options.length > 1 ? options : undefined,
    restSec: item.restSec,
    repsMin: item.repsMin,
    repsMax: item.repsMax,
    toFailure: item.toFailure || undefined,
    setsMin: item.setsMin !== undefined && item.setsMin < item.sets ? item.setsMin : undefined,
    sets: prefillSets(exerciseId, item, sessions, weightStep),
  };
}

/**
 * Swap a slot to another exercise mid-workout. Completed sets are kept;
 * the rest are re-filled from the new exercise's history.
 */
export function swapExercise(se: SessionExercise, exerciseId: string, sessions: Session[], weightStep = 2.5): SessionExercise {
  if (exerciseId === se.exerciseId) return se;
  const done = se.sets.filter((s) => s.done);
  const pending = se.sets.filter((s) => !s.done);
  const fresh = prefillSets(
    exerciseId,
    {
      sets: pending.filter((s) => !s.warmup).length,
      warmupSets: pending.filter((s) => s.warmup).length,
      repsMax: se.repsMax ?? 10,
      toFailure: se.toFailure,
    },
    sessions,
    weightStep,
  );
  return { ...se, exerciseId, sets: [...done, ...fresh] };
}

/**
 * Change one set's weight. Later, unfinished working sets follow it (they can still be
 * adjusted individually afterwards). Warm-ups never drive or follow working sets.
 */
export function setWeight(se: SessionExercise, index: number, weight: number): SessionExercise {
  const target = se.sets[index];
  if (!target) return se;
  return {
    ...se,
    sets: se.sets.map((s, k) =>
      k === index ? { ...s, weight } : k > index && !target.warmup && !s.warmup && !isClosedSet(s) ? { ...s, weight } : s,
    ),
  };
}

/** Index of the next set to do, or -1 when every set is done or skipped. */
export function nextOpenSet(se: SessionExercise): number {
  return se.sets.findIndex((s) => !isClosedSet(s));
}
