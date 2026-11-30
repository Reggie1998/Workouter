import { useState } from 'react';
import { isClosedSet, type Exercise, type SessionExercise, type SetLog } from '../../domain/types';
import { repsLabel } from '../../domain/format';
import { round1 } from '../../domain/progress';
import { setWeight } from '../../domain/sessionBuilder';
import { Card, MuscleChip, Sheet, Stepper, cx } from '../../ui';

/**
 * The live-workout view: one exercise, one set at a time.
 */
export function FocusedExercise({
  se,
  exercise,
  exMap,
  setIndex,
  onSelectSet,
  lastWorking,
  lastWarmup,
  unit,
  weightStep,
  onChange,
  onComplete,
  onSkip,
  onSwap,
  onNextExercise,
  hasNextExercise,
}: {
  se: SessionExercise;
  exercise: Exercise | undefined;
  exMap?: Map<string, Exercise>;
  /** Selected set, or -1 when every set of this exercise is done. */
  setIndex: number;
  onSelectSet: (i: number | null) => void;
  /** Working sets from the last time this exercise was done. */
  lastWorking?: SetLog[];
  lastWarmup?: SetLog[];
  unit: string;
  weightStep: number;
  onChange: (se: SessionExercise) => void;
  onComplete: (setIndex: number) => void;
  /** Pass over a set without logging it. */
  onSkip: (setIndex: number) => void;
  onSwap?: (exerciseId: string) => void;
  /** Leave this exercise (dropping its unfinished sets) and go to the next. */
  onNextExercise: (dropRemaining: boolean) => void;
  hasNextExercise: boolean;
}) {
  const [swapping, setSwapping] = useState(false);
  const working = se.sets.filter((s) => !s.warmup);
  const doneWorking = working.filter((s) => s.done).length;
  const allDone = se.sets.length > 0 && se.sets.every(isClosedSet);
  const idx = setIndex >= 0 ? setIndex : allDone ? -1 : 0;
  const set = idx >= 0 ? se.sets[idx] : undefined;

  // Position of the selected set among warm-ups / working sets.
  const workingPos = set && !set.warmup ? se.sets.slice(0, idx + 1).filter((s) => !s.warmup).length : 0;
  const warmPos = set?.warmup ? se.sets.slice(0, idx + 1).filter((s) => s.warmup).length : 0;
  const prev = set ? (set.warmup ? lastWarmup?.[warmPos - 1] : lastWorking?.[workingPos - 1]) : undefined;
  const optional = !!set && !set.warmup && se.setsMin !== undefined && workingPos > se.setsMin;
  const canEndEarly = !allDone && se.setsMin !== undefined && doneWorking >= se.setsMin;

  const patchSet = (patch: Partial<SetLog>) => onChange({ ...se, sets: se.sets.map((s, k) => (k === idx ? { ...s, ...patch } : s)) });

  const addSet = (warmup: boolean) => {
    const sets = [...se.sets];
    if (warmup) {
      const firstWorking = sets.find((s) => !s.warmup);
      const at = sets.findIndex((s) => !s.warmup);
      sets.splice(at < 0 ? sets.length : at, 0, {
        reps: 8,
        weight: Math.round(((firstWorking?.weight ?? 0) * 0.5) / weightStep) * weightStep,
        done: false,
        warmup: true,
      });
    } else {
      const last = [...sets].reverse().find((s) => !s.warmup);
      sets.push({ reps: last?.reps ?? se.repsMax ?? 10, weight: last?.weight ?? 0, done: false });
    }
    onChange({ ...se, sets });
    onSelectSet(null);
  };

  const target = se.toFailure ? 'max reps' : `${repsLabel(se)} reps`;
  const delta = set && prev ? round1(set.weight - prev.weight) : 0;
  let wNo = 0;

  return (
    <Card className="space-y-4">
      {/* Exercise header */}
      <div>
        <div className="flex items-start justify-between gap-2">
          <div className="text-xl font-bold leading-tight">{exercise?.name ?? 'Unknown exercise'}</div>
          {(se.options?.length ?? 0) > 1 && onSwap && (
            <button onClick={() => setSwapping(true)} className="shrink-0 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-sky-300">
              ⇄ Swap
            </button>
          )}
        </div>
        <div className="mt-1 flex flex-wrap gap-1">
          {exercise?.primaryMuscles.map((m) => <MuscleChip key={m} muscle={m} />)}
          {exercise?.secondaryMuscles.map((m) => <MuscleChip key={m} muscle={m} kind="secondary" />)}
        </div>
      </div>

      {/* Set dots: progress + jump to a set to correct it */}
      <div className="flex flex-wrap items-center gap-1.5">
        {se.sets.map((s, i) => {
          const label = s.warmup ? 'W' : String(++wNo);
          return (
            <button
              key={i}
              onClick={() => onSelectSet(i)}
              aria-label={`${s.warmup ? 'Warm-up set' : `Set ${label}`}${s.done ? ', done' : s.skipped ? ', skipped' : ''}`}
              className={cx(
                'h-9 min-w-9 rounded-full px-2 text-sm font-semibold ring-2 transition',
                s.done
                  ? s.warmup
                    ? 'bg-amber-400 text-slate-950'
                    : 'bg-emerald-500 text-slate-950'
                  : s.skipped
                    ? 'bg-slate-900 text-slate-600 line-through'
                    : 'bg-slate-800 text-slate-400',
                i === idx ? 'ring-white' : 'ring-transparent',
              )}
            >
              {s.done ? '✓' : label}
            </button>
          );
        })}
        <button onClick={() => addSet(false)} className="h-9 rounded-full px-2.5 text-xs text-slate-400 ring-1 ring-slate-700" aria-label="Add set">
          + Set
        </button>
        <button onClick={() => addSet(true)} className="h-9 rounded-full px-2.5 text-xs text-amber-300/80 ring-1 ring-slate-700" aria-label="Add warm-up set">
          + W
        </button>
      </div>

      {set ? (
        <>
          <div className="flex items-baseline justify-between">
            <div className={cx('text-sm font-semibold uppercase tracking-wide', set.warmup ? 'text-amber-300' : 'text-slate-300')}>
              {set.warmup ? `Warm-up${warmPos > 1 ? ` ${warmPos}` : ''}` : `Set ${workingPos} of ${working.length}`}
              {optional && <span className="ml-1 text-slate-500">(optional)</span>}
              {set.done && <span className="ml-1 text-emerald-400">· done</span>}
              {set.skipped && <span className="ml-1 text-slate-500">· skipped</span>}
            </div>
            <div className="text-sm text-slate-400">{set.warmup ? 'not counted' : target}</div>
          </div>

          <div>
            <div className="mb-1 flex items-baseline justify-between text-xs uppercase tracking-wide text-slate-500">
              <span>Weight ({unit})</span>
              {delta !== 0 && (
                <span className={cx('normal-case', delta > 0 ? 'text-emerald-400' : 'text-amber-300')}>
                  {delta > 0 ? '+' : ''}
                  {delta} {unit} vs last time
                </span>
              )}
            </div>
            <Stepper size="lg" label="weight" value={set.weight} step={weightStep} onChange={(v) => onChange(setWeight(se, idx, v))} />
          </div>
          <div>
            <div className="mb-1 text-xs uppercase tracking-wide text-slate-500">Reps</div>
            <Stepper size="lg" label="reps" value={set.reps} onChange={(v) => patchSet({ reps: Math.round(v) })} />
          </div>
          <div className="text-center text-sm text-slate-400">
            {prev ? (
              <>
                Last time:{' '}
                <span className="font-semibold text-slate-200">
                  {prev.weight} {unit} × {prev.reps}
                </span>
              </>
            ) : (
              'First time doing this set'
            )}
          </div>

          {set.done ? (
            <div className="grid grid-cols-2 gap-2">
              <button className="rounded-2xl bg-slate-800 py-4 text-sm text-slate-300" onClick={() => patchSet({ done: false, completedAt: undefined })}>
                Mark not done
              </button>
              <button className="rounded-2xl bg-slate-700 py-4 text-sm font-semibold" onClick={() => onSelectSet(null)}>
                {allDone ? 'Close' : 'Back to current set'}
              </button>
            </div>
          ) : set.skipped ? (
            <div className="grid grid-cols-2 gap-2">
              <button className="rounded-2xl bg-slate-800 py-4 text-sm text-slate-300" onClick={() => patchSet({ skipped: undefined })}>
                Unskip
              </button>
              <button className="rounded-2xl bg-slate-700 py-4 text-sm font-semibold" onClick={() => onSelectSet(null)}>
                {allDone ? 'Close' : 'Back to current set'}
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <button
                onClick={() => onComplete(idx)}
                className={cx(
                  'flex-1 rounded-2xl py-5 text-lg font-bold transition active:scale-[0.98]',
                  set.warmup ? 'bg-amber-400 text-slate-950' : 'bg-emerald-500 text-slate-950',
                )}
              >
                ✓ Complete {set.warmup ? 'warm-up' : 'set'}
              </button>
              <button
                onClick={() => onSkip(idx)}
                className="rounded-2xl bg-slate-800 px-4 text-sm font-semibold text-slate-300 transition active:scale-[0.98]"
                aria-label={`Skip this ${set.warmup ? 'warm-up' : 'set'}`}
              >
                Skip
              </button>
            </div>
          )}
          {canEndEarly && (
            <button className="w-full text-center text-sm text-slate-400 underline" onClick={() => onNextExercise(true)}>
              Done with this exercise (skip optional sets)
            </button>
          )}
        </>
      ) : (
        <div className="space-y-3 py-2 text-center">
          {se.sets.some((s) => s.done) ? (
            <div className="text-lg font-semibold text-emerald-400">Exercise complete ✓</div>
          ) : (
            <div className="text-lg font-semibold text-slate-400">Exercise skipped</div>
          )}
          {hasNextExercise && (
            <button className="w-full rounded-2xl bg-emerald-500 py-4 font-bold text-slate-950" onClick={() => onNextExercise(false)}>
              Next exercise →
            </button>
          )}
        </div>
      )}

      <Sheet open={swapping} onClose={() => setSwapping(false)} title="Swap exercise">
        <ul className="divide-y divide-slate-800">
          {(se.options ?? []).map((id) => (
            <li key={id}>
              <button
                className="flex w-full items-center justify-between py-3 text-left"
                onClick={() => {
                  onSwap?.(id);
                  setSwapping(false);
                }}
              >
                <span className={cx('font-medium', id === se.exerciseId && 'text-emerald-400')}>{exMap?.get(id)?.name ?? id}</span>
                {id === se.exerciseId && <span className="text-xs text-emerald-400">current</span>}
              </button>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-slate-500">Finished sets are kept; the remaining sets are re-filled from the new exercise's history.</p>
      </Sheet>
    </Card>
  );
}
