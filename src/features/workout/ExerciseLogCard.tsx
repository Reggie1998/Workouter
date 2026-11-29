import type { Exercise, SessionExercise, SetLog } from '../../domain/types';
import { Card, MuscleChip, Stepper, cx } from '../../ui';

export interface LastPerf {
  date: number;
  sets: SetLog[];
}

export function ExerciseLogCard({
  se,
  exercise,
  last,
  weightStep,
  unit,
  onChange,
  onSetDone,
  onRemove,
  onMove,
  canMoveUp,
  canMoveDown,
}: {
  se: SessionExercise;
  exercise: Exercise | undefined;
  last?: LastPerf;
  weightStep: number;
  unit: string;
  onChange: (se: SessionExercise) => void;
  /** Called when a set gets ticked done (not when un-ticked). */
  onSetDone?: (setIndex: number) => void;
  onRemove: () => void;
  onMove: (dir: -1 | 1) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
}) {
  const setSet = (i: number, patch: Partial<SetLog>) =>
    onChange({ ...se, sets: se.sets.map((s, k) => (k === i ? { ...s, ...patch } : s)) });

  const addSet = () => {
    const prev = se.sets[se.sets.length - 1];
    onChange({ ...se, sets: [...se.sets, { reps: prev?.reps ?? se.repsMax ?? 10, weight: prev?.weight ?? 0, done: false }] });
  };
  const removeSet = () => se.sets.length > 0 && onChange({ ...se, sets: se.sets.slice(0, -1) });

  const doneCount = se.sets.filter((s) => s.done).length;
  const allDone = se.sets.length > 0 && doneCount === se.sets.length;

  return (
    <Card className={cx('space-y-3', allDone && 'ring-emerald-500/40')}>
      <div className="flex items-start gap-1">
        <div className="flex-1">
          <div className="font-semibold">
            {exercise?.name ?? 'Unknown exercise'}
            <span className="ml-2 text-xs font-normal text-slate-400">
              {doneCount}/{se.sets.length}
              {se.repsMin !== undefined && ` · ${se.repsMin === se.repsMax ? se.repsMin : `${se.repsMin}–${se.repsMax}`} reps`}
            </span>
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

      <div className="grid grid-cols-[1.5rem_1fr_1fr_3rem] items-center gap-2 text-[11px] uppercase tracking-wide text-slate-500">
        <span>#</span>
        <span className="text-center">{unit}</span>
        <span className="text-center">reps</span>
        <span />
      </div>
      {se.sets.map((s, i) => (
        <div key={i} className="grid grid-cols-[1.5rem_1fr_1fr_3rem] items-center gap-2">
          <span className="text-sm font-semibold text-slate-500">{i + 1}</span>
          <Stepper label={`set ${i + 1} weight`} value={s.weight} step={weightStep} onChange={(v) => setSet(i, { weight: v })} className={cx(s.done && 'opacity-70')} />
          <Stepper label={`set ${i + 1} reps`} value={s.reps} onChange={(v) => setSet(i, { reps: Math.round(v) })} className={cx(s.done && 'opacity-70')} />
          <button
            onClick={() => {
              const done = !s.done;
              setSet(i, { done, completedAt: done ? Date.now() : undefined });
              if (done) onSetDone?.(i);
            }}
            className={cx(
              'h-10 rounded-xl text-lg font-bold transition',
              s.done ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-500',
            )}
            aria-label={s.done ? 'Mark set not done' : 'Mark set done'}
          >
            ✓
          </button>
        </div>
      ))}
      <div className="flex gap-2">
        <button className="flex-1 rounded-xl bg-slate-800/60 py-2 text-sm text-slate-300" onClick={addSet}>
          + Set
        </button>
        <button className="flex-1 rounded-xl bg-slate-800/60 py-2 text-sm text-slate-400 disabled:opacity-30" onClick={removeSet} disabled={se.sets.length === 0}>
          − Set
        </button>
      </div>
    </Card>
  );
}
