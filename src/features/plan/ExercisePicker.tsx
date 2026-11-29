import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useExercises } from '../../hooks/useData';
import { MUSCLES, type MuscleId } from '../../domain/muscles';
import type { Exercise } from '../../domain/types';
import { MuscleChip, Sheet, TextInput, cx } from '../../ui';

export function ExercisePicker({
  open,
  onClose,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  onPick: (ex: Exercise) => void;
}) {
  const exercises = useExercises();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<MuscleId | null>(null);
  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (exercises ?? []).filter(
      (e) =>
        (!needle || e.name.toLowerCase().includes(needle)) &&
        (!muscle || e.primaryMuscles.includes(muscle) || e.secondaryMuscles.includes(muscle)),
    );
  }, [exercises, q, muscle]);

  return (
    <Sheet open={open} onClose={onClose} title="Add exercise">
      <TextInput placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <div className="-mx-4 mt-3 flex gap-1.5 overflow-x-auto px-4 pb-2">
        {MUSCLES.map((m) => (
          <button
            key={m.id}
            onClick={() => setMuscle(muscle === m.id ? null : m.id)}
            className={cx(
              'shrink-0 rounded-full px-3 py-1 text-xs',
              muscle === m.id ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300',
            )}
          >
            {m.label}
          </button>
        ))}
      </div>
      <ul className="mt-2 divide-y divide-slate-800">
        {filtered.map((ex) => (
          <li key={ex.id}>
            <button className="w-full py-3 text-left" onClick={() => onPick(ex)}>
              <div className="font-medium">{ex.name}</div>
              <div className="mt-1 flex flex-wrap gap-1">
                {ex.primaryMuscles.map((m) => (
                  <MuscleChip key={m} muscle={m} />
                ))}
                {ex.secondaryMuscles.map((m) => (
                  <MuscleChip key={m} muscle={m} kind="secondary" />
                ))}
              </div>
            </button>
          </li>
        ))}
      </ul>
      <Link to="/plan/exercise/new" className="mt-3 block text-center text-sm text-emerald-400">
        + Create a new exercise
      </Link>
    </Sheet>
  );
}
