import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../../db/schema';
import { create, remove, save } from '../../db/repo';
import { MUSCLES, REGIONS, type MuscleId } from '../../domain/muscles';
import type { Exercise } from '../../domain/types';
import { formatDuration } from '../../domain/time';
import { Button, Empty, Label, PageHeader, Stepper, TextInput, cx } from '../../ui';

type Draft = Omit<Exercise, 'id' | 'createdAt' | 'updatedAt'> & Partial<Pick<Exercise, 'id' | 'createdAt' | 'updatedAt'>>;

const EMPTY: Draft = { name: '', primaryMuscles: [], secondaryMuscles: [], defaultRestSec: 90 };

export default function ExerciseEditor() {
  const { id } = useParams();
  const isNew = id === 'new';
  const stored = useLiveQuery(async () => (isNew ? EMPTY : ((await db.exercises.get(id!)) ?? null)), [id]);
  const navigate = useNavigate();
  const [draft, setDraft] = useState<Draft | null>(null);

  useEffect(() => {
    if (stored && !draft) setDraft(stored);
  }, [stored, draft]);

  if (stored === null) return <Empty>Exercise not found.</Empty>;
  if (!draft) return null;

  // Tap cycles a muscle: none → primary → secondary → none
  const toggle = (m: MuscleId) =>
    setDraft((d) => {
      if (!d) return d;
      if (d.primaryMuscles.includes(m))
        return { ...d, primaryMuscles: d.primaryMuscles.filter((x) => x !== m), secondaryMuscles: [...d.secondaryMuscles, m] };
      if (d.secondaryMuscles.includes(m)) return { ...d, secondaryMuscles: d.secondaryMuscles.filter((x) => x !== m) };
      return { ...d, primaryMuscles: [...d.primaryMuscles, m] };
    });

  const valid = draft.name.trim() && draft.primaryMuscles.length > 0;
  const submit = async () => {
    if (!valid) return;
    const data = { ...draft, name: draft.name.trim() };
    if (isNew) await create<Exercise>('exercises', data);
    else await save('exercises', data as Exercise);
    navigate(-1);
  };

  return (
    <>
      <PageHeader title={isNew ? 'New exercise' : 'Edit exercise'} back="/plan?tab=exercises" />
      <div className="space-y-5">
        <div>
          <Label>Name</Label>
          <TextInput value={draft.name} placeholder="e.g. Cable Lateral Raise" onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div>
          <Label>Muscles</Label>
          <p className="mb-3 text-xs text-slate-400">
            Tap once for <span className="text-sky-300">primary</span> (counts 1×), twice for{' '}
            <span className="text-slate-300 underline decoration-dotted">secondary</span> (counts 0.5×), three times to clear.
          </p>
          <div className="space-y-3">
            {REGIONS.map((r) => (
              <div key={r}>
                <div className="mb-1 text-xs text-slate-500">{r}</div>
                <div className="flex flex-wrap gap-1.5">
                  {MUSCLES.filter((m) => m.region === r).map((m) => {
                    const p = draft.primaryMuscles.includes(m.id);
                    const s = draft.secondaryMuscles.includes(m.id);
                    return (
                      <button
                        key={m.id}
                        onClick={() => toggle(m.id)}
                        className={cx(
                          'rounded-full px-3 py-1.5 text-sm ring-1',
                          p && 'bg-sky-500/25 text-sky-100 ring-sky-400',
                          s && 'bg-slate-800 text-slate-200 ring-slate-500',
                          !p && !s && 'bg-slate-900 text-slate-400 ring-slate-800',
                        )}
                      >
                        {m.label}
                        {p ? ' ●' : s ? ' ◐' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
        <div>
          <Label>Default rest · {formatDuration(draft.defaultRestSec)}</Label>
          <Stepper label="default rest" value={draft.defaultRestSec} step={15} onChange={(v) => setDraft({ ...draft, defaultRestSec: Math.round(v) })} />
        </div>
        <div>
          <Label>Notes</Label>
          <textarea
            className="w-full rounded-xl bg-slate-800 px-3 py-2.5 outline-none ring-emerald-500 focus:ring-2"
            rows={2}
            value={draft.notes ?? ''}
            onChange={(e) => setDraft({ ...draft, notes: e.target.value })}
          />
        </div>
        <Button variant="primary" className="w-full" disabled={!valid} onClick={submit}>
          Save
        </Button>
        {!isNew && (
          <>
            <Link to={`/analyze?exercise=${draft.id}`} className="block text-center text-sm text-emerald-400">
              View progress →
            </Link>
            <Button
              variant="ghost"
              className="w-full text-rose-400"
              onClick={async () => {
                if (!confirm(`Delete “${draft.name}”? History is kept.`)) return;
                await remove('exercises', draft.id!);
                navigate('/plan?tab=exercises');
              }}
            >
              Delete exercise
            </Button>
          </>
        )}
      </div>
    </>
  );
}
