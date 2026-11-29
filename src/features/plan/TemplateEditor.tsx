import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useActiveSession, useActiveCycle, useExerciseMap, useTemplate } from '../../hooks/useData';
import { remove, save, startSession } from '../../db/repo';
import type { TemplateItem, WorkoutTemplate } from '../../domain/types';
import { Button, Card, Empty, Label, MuscleChip, PageHeader, Stepper, TextInput } from '../../ui';
import { ExercisePicker } from './ExercisePicker';
import { formatDuration } from '../../domain/time';

export default function TemplateEditor() {
  const { id } = useParams();
  const stored = useTemplate(id);
  const exMap = useExerciseMap();
  const active = useActiveSession();
  const cycle = useActiveCycle();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<WorkoutTemplate | null>(null);
  const [picking, setPicking] = useState(false);
  const dirty = useRef(false);

  useEffect(() => {
    if (stored && !draft) setDraft(stored);
  }, [stored, draft]);

  // Autosave (debounced) whenever the draft changes.
  useEffect(() => {
    if (!draft || !dirty.current) return;
    const t = setTimeout(() => save('templates', draft), 300);
    return () => clearTimeout(t);
  }, [draft]);

  if (stored === null) return <Empty>Workout not found.</Empty>;
  if (!draft) return null;

  const change = (fn: (d: WorkoutTemplate) => WorkoutTemplate) => {
    dirty.current = true;
    setDraft((d) => (d ? fn(d) : d));
  };
  const setItem = (i: number, patch: Partial<TemplateItem>) =>
    change((d) => ({ ...d, items: d.items.map((it, k) => (k === i ? { ...it, ...patch } : it)) }));
  const moveItem = (i: number, dir: number) =>
    change((d) => {
      const items = [...d.items];
      const j = i + dir;
      if (j < 0 || j >= items.length) return d;
      [items[i], items[j]] = [items[j], items[i]];
      return { ...d, items };
    });

  const start = async () => {
    await save('templates', draft);
    const idx = cycle?.templateIds.indexOf(draft.id);
    await startSession({
      template: draft,
      cycleId: idx !== undefined && idx >= 0 ? cycle!.id : undefined,
      cycleIndex: idx !== undefined && idx >= 0 ? idx : undefined,
    });
    navigate('/workout');
  };

  return (
    <>
      <PageHeader title="Edit workout" back="/plan" />
      <div className="space-y-4">
        <div>
          <Label>Name</Label>
          <TextInput value={draft.name} onChange={(e) => change((d) => ({ ...d, name: e.target.value }))} />
        </div>

        {draft.items.length === 0 && <Empty>Add exercises to this workout.</Empty>}
        {draft.items.map((it, i) => {
          const ex = exMap?.get(it.exerciseId);
          return (
            <Card key={`${it.exerciseId}-${i}`} className="space-y-3">
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <div className="font-semibold">{ex?.name ?? 'Unknown exercise'}</div>
                  <div className="mt-1 flex flex-wrap gap-1">
                    {ex?.primaryMuscles.map((m) => <MuscleChip key={m} muscle={m} />)}
                    {ex?.secondaryMuscles.map((m) => <MuscleChip key={m} muscle={m} kind="secondary" />)}
                  </div>
                </div>
                <button className="px-1.5 text-slate-400 disabled:opacity-20" disabled={i === 0} onClick={() => moveItem(i, -1)} aria-label="Move up">
                  ▲
                </button>
                <button className="px-1.5 text-slate-400 disabled:opacity-20" disabled={i === draft.items.length - 1} onClick={() => moveItem(i, 1)} aria-label="Move down">
                  ▼
                </button>
                <button
                  className="px-1.5 text-rose-400"
                  onClick={() => change((d) => ({ ...d, items: d.items.filter((_, k) => k !== i) }))}
                  aria-label="Remove exercise"
                >
                  ✕
                </button>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label>Sets</Label>
                  <Stepper label="sets" value={it.sets} min={1} onChange={(v) => setItem(i, { sets: Math.max(1, Math.round(v)) })} />
                </div>
                <div>
                  <Label>Rest · {formatDuration(it.restSec)}</Label>
                  <Stepper label="rest seconds" value={it.restSec} step={15} onChange={(v) => setItem(i, { restSec: Math.round(v) })} />
                </div>
                <div>
                  <Label>Reps min</Label>
                  <Stepper
                    label="min reps"
                    value={it.repsMin}
                    min={1}
                    onChange={(v) => setItem(i, { repsMin: Math.round(v), repsMax: Math.max(it.repsMax, Math.round(v)) })}
                  />
                </div>
                <div>
                  <Label>Reps max</Label>
                  <Stepper
                    label="max reps"
                    value={it.repsMax}
                    min={1}
                    onChange={(v) => setItem(i, { repsMax: Math.round(v), repsMin: Math.min(it.repsMin, Math.round(v)) })}
                  />
                </div>
                <div className="col-span-2">
                  <Label>Start weight (used if no history yet)</Label>
                  <Stepper label="target weight" value={it.targetWeight ?? 0} step={2.5} onChange={(v) => setItem(i, { targetWeight: v })} />
                </div>
              </div>
            </Card>
          );
        })}

        <Button className="w-full" onClick={() => setPicking(true)}>
          + Add exercise
        </Button>
        <Button variant="primary" className="w-full" onClick={start} disabled={!!active || draft.items.length === 0}>
          {active ? 'A workout is already running' : 'Start this workout'}
        </Button>
        <Button
          variant="ghost"
          className="w-full text-rose-400"
          onClick={async () => {
            if (!confirm(`Delete “${draft.name}”?`)) return;
            await remove('templates', draft.id);
            navigate('/plan');
          }}
        >
          Delete workout
        </Button>
      </div>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(ex) => {
          change((d) => ({
            ...d,
            items: [...d.items, { exerciseId: ex.id, sets: 3, repsMin: 8, repsMax: 12, restSec: ex.defaultRestSec }],
          }));
          setPicking(false);
        }}
      />
    </>
  );
}
