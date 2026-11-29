import { useState } from 'react';
import { isWorkingSet, type Exercise, type SessionExercise, type SetLog } from '../../domain/types';
import { repsLabel, setsLabel } from '../../domain/format';
import { Card, MuscleChip, Sheet, Stepper, cx } from '../../ui';

export interface LastPerf {
  date: number;
  sets: SetLog[];
}

export function ExerciseLogCard({
  se,
  exercise,
  exMap,
  last,
  weightStep,
  unit,
  onChange,
  onSetDone,
  onSwap,
  onRemove,
  onMove,
  canMoveUp,
  canMoveDown,
}: {
  se: SessionExercise;
  exercise: Exercise | undefined;
  exMap?: Map<string, Exercise>;
  last?: LastPerf;
  weightStep: number;
  unit: string;
  onChange: (se: SessionExercise) => void;
  /** Called when a set gets ticked done (not when un-ticked). */
  onSetDone?: (setIndex: number) => void;
  /** Swap to another option of this slot (e.g. "Dips or machine press"). */
  onSwap?: (exerciseId: string) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const [swapping, setSwapping] = useState(false);
  const setSet = (i: number, patch: Partial<SetLog>) =>
    onChange({ ...se, sets: se.sets.map((s, k) => (k === i ? { ...s, ...patch } : s)) });

  const working = se.sets.filter((s) => !s.warmup);
  const addSet = () => {
    const prev = working[working.length - 1];
    onChange({ ...se, sets: [...se.sets, { reps: prev?.reps ?? se.repsMax ?? 10, weight: prev?.weight ?? 0, done: false }] });
  };
  const addWarmup = () => {
    const firstWorking = working[0];
    const lastWarm = [...se.sets].reverse().find((s) => s.warmup);
    const w: SetLog = {
      reps: lastWarm?.reps ?? 8,
      weight: lastWarm ? lastWarm.weight : Math.round(((firstWorking?.weight ?? 0) * 0.5) / weightStep) * weightStep,
      done: false,
      warmup: true,
    };
    const idx = se.sets.findIndex((s) => !s.warmup);
    const sets = [...se.sets];
    sets.splice(idx < 0 ? sets.length : idx, 0, w);
    onChange({ ...se, sets });
  };
  const removeSet = () => se.sets.length > 0 && onChange({ ...se, sets: se.sets.slice(0, -1) });

  const doneCount = se.sets.filter(isWorkingSet).length;
  const allDone = working.length > 0 && working.every((s) => s.done);
  const options = se.options ?? [];
  const target = `${setsLabel({ sets: working.length, setsMin: se.setsMin })} × ${se.toFailure ? 'max reps' : `${repsLabel(se)} reps`}`;
  let workingNo = 0;

  return (
    <Card className={cx('space-y-3', allDone && 'ring-emerald-500/40')}>
      <div className="flex items-start gap-1">
        <div className="flex-1">
          <div className="font-semibold">{exercise?.name ?? 'Unknown exercise'}</div>
          <div className="text-xs text-slate-400">
            {doneCount}/{working.length} done · {target}
          </div>
          <div className="mt-1 flex flex-wrap gap-1">
            {exercise?.primaryMuscles.map((m) => <MuscleChip key={m} muscle={m} />)}
            {exercise?.secondaryMuscles.map((m) => <MuscleChip key={m} muscle={m} kind="secondary" />)}
          </div>
          {last && (
            <div className="mt-1.5 text-xs text-slate-400">
              Last time: {last.sets.map((s) => `${s.weight}×${s.reps}`).join(', ')}
            </div>
          )}
          {options.length > 1 && onSwap && (
            <button onClick={() => setSwapping(true)} className="mt-2 rounded-lg bg-slate-800 px-2.5 py-1 text-xs text-sky-300">
              ⇄ Swap ({options.length - 1} other option{options.length > 2 ? 's' : ''})
            </button>
          )}
        </div>
        <button className="px-1.5 text-slate-500 disabled:opacity-20" disabled={!canMoveUp} onClick={() => onMove(-1)} aria-label="Move up">
          ▲
        </button>
        <button className="px-1.5 text-slate-500 disabled:opacity-20" disabled={!canMoveDown} onClick={() => onMove(1)} aria-label="Move down">
          ▼
        </button>
        <button className="px-1.5 text-rose-400" onClick={onRemove} aria-label="Remove exercise">
          ✕
        </button>
      </div>

      <div className="grid grid-cols-[1.75rem_1fr_1fr_3rem] items-center gap-2 text-[11px] uppercase tracking-wide text-slate-500">
        <span>#</span>
        <span className="text-center">{unit}</span>
        <span className="text-center">reps</span>
        <span />
      </div>
      {se.sets.map((s, i) => {
        const label = s.warmup ? 'W' : String(++workingNo);
        const optional = !s.warmup && se.setsMin !== undefined && workingNo > se.setsMin;
        const name = s.warmup ? 'warm-up set' : `set ${label}`;
        return (
          <div key={i} className={cx('grid grid-cols-[1.75rem_1fr_1fr_3rem] items-center gap-2', s.warmup && 'opacity-80')}>
            <span
              className={cx('text-sm font-semibold leading-none', s.warmup ? 'text-amber-300' : 'text-slate-500')}
              title={s.warmup ? 'Warm-up (not counted in stats)' : optional ? 'Optional set' : undefined}
            >
              {label}
              {optional && <span className="block text-[9px] font-normal uppercase text-slate-600">opt</span>}
            </span>
            <Stepper label={`${name} weight`} value={s.weight} step={weightStep} onChange={(v) => setSet(i, { weight: v })} className={cx(s.done && 'opacity-70', s.warmup && 'bg-slate-800/60')} />
            <Stepper label={`${name} reps`} value={s.reps} onChange={(v) => setSet(i, { reps: Math.round(v) })} className={cx(s.done && 'opacity-70', s.warmup && 'bg-slate-800/60')} />
            <button
              onClick={() => {
                const done = !s.done;
                setSet(i, { done, completedAt: done ? Date.now() : undefined });
                if (done) onSetDone?.(i);
              }}
              className={cx(
                'h-10 rounded-xl text-lg font-bold transition',
                s.done ? (s.warmup ? 'bg-amber-400 text-slate-950' : 'bg-emerald-500 text-slate-950') : 'bg-slate-800 text-slate-500',
              )}
              aria-label={s.done ? `Mark ${name} not done` : `Mark ${name} done`}
            >
              ✓
            </button>
          </div>
        );
      })}
      <div className="flex gap-2">
        <button className="flex-1 rounded-xl bg-slate-800/60 py-2 text-sm text-slate-300" onClick={addSet}>
          + Set
        </button>
        <button className="flex-1 rounded-xl bg-slate-800/60 py-2 text-sm text-amber-300/80" onClick={addWarmup}>
          + Warm-up
        </button>
        <button className="flex-1 rounded-xl bg-slate-800/60 py-2 text-sm text-slate-400 disabled:opacity-30" onClick={removeSet} disabled={se.sets.length === 0}>
          − Set
        </button>
      </div>

      <Sheet open={swapping} onClose={() => setSwapping(false)} title="Swap exercise">
        <ul className="divide-y divide-slate-800">
          {options.map((id) => (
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
