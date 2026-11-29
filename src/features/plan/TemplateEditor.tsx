import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useActiveSession, useActiveCycle, useDoneSessions, useExerciseMap, useTemplate } from '../../hooks/useData';
import { remove, save, startSession } from '../../db/repo';
import type { Exercise, TemplateItem, WorkoutTemplate } from '../../domain/types';
import { pickExerciseForItem, slotOptions } from '../../domain/sessionBuilder';
import { prescription } from '../../domain/format';
import { formatDuration } from '../../domain/time';
import { Button, Card, Empty, Label, MuscleChip, PageHeader, Segmented, Stepper, TextInput, cx } from '../../ui';
import { ExercisePicker } from './ExercisePicker';

type Picking = { mode: 'add' } | { mode: 'alt'; index: number } | null;

export default function TemplateEditor() {
  const { id } = useParams();
  const stored = useTemplate(id);
  const exMap = useExerciseMap();
  const sessions = useDoneSessions();
  const active = useActiveSession();
  const cycle = useActiveCycle();
  const navigate = useNavigate();
  const [draft, setDraft] = useState<WorkoutTemplate | null>(null);
  const [picking, setPicking] = useState<Picking>(null);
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
    const idx = cycle?.templateIds.indexOf(draft.id) ?? -1;
    await startSession({ template: draft, cycleId: idx >= 0 ? cycle!.id : undefined, cycleIndex: idx >= 0 ? idx : undefined });
    navigate('/workout');
  };

  const onPick = (ex: Exercise) => {
    if (picking?.mode === 'alt') {
      const it = draft.items[picking.index];
      if (!slotOptions(it).includes(ex.id)) setItem(picking.index, { alternatives: [...(it.alternatives ?? []), ex.id] });
    } else {
      change((d) => ({
        ...d,
        items: [...d.items, { exerciseId: ex.id, sets: 3, repsMin: 8, repsMax: 12, restSec: ex.defaultRestSec }],
      }));
    }
    setPicking(null);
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
        {draft.items.map((it, i) => (
          <ItemEditor
            key={`${it.exerciseId}-${i}`}
            item={it}
            exMap={exMap}
            nextUp={sessions && it.rotate ? pickExerciseForItem(it, draft.id, sessions) : undefined}
            onChange={(patch) => setItem(i, patch)}
            onRemove={() => change((d) => ({ ...d, items: d.items.filter((_, k) => k !== i) }))}
            onMove={(dir) => moveItem(i, dir)}
            canMoveUp={i > 0}
            canMoveDown={i < draft.items.length - 1}
            onAddAlternative={() => setPicking({ mode: 'alt', index: i })}
          />
        ))}

        <Button className="w-full" onClick={() => setPicking({ mode: 'add' })}>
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

      <ExercisePicker open={picking !== null} onClose={() => setPicking(null)} onPick={onPick} />
    </>
  );
}

function ItemEditor({
  item: it,
  exMap,
  nextUp,
  onChange,
  onRemove,
  onMove,
  canMoveUp,
  canMoveDown,
  onAddAlternative,
}: {
  item: TemplateItem;
  exMap: Map<string, Exercise> | undefined;
  nextUp?: string;
  onChange: (patch: Partial<TemplateItem>) => void;
  onRemove: () => void;
  onMove: (dir: number) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onAddAlternative: () => void;
}) {
  const ex = exMap?.get(it.exerciseId);
  const alts = it.alternatives ?? [];
  const setsMin = it.setsMin ?? it.sets;
  const name = (id: string) => exMap?.get(id)?.name ?? 'Unknown exercise';
  const [open, setOpen] = useState(false);

  return (
    <Card className="space-y-3">
      <div className="flex items-start gap-2">
        <button className="flex-1 text-left" onClick={() => setOpen(!open)} aria-expanded={open}>
          <div className="font-semibold">
            {ex?.name ?? 'Unknown exercise'}
            {alts.length > 0 && <span className="font-normal text-slate-400"> {it.rotate ? '↻' : 'or'} {alts.map(name).join(it.rotate ? ' ↻ ' : ' / ')}</span>}
          </div>
          <div className="mt-0.5 text-xs text-slate-400">{prescription(it)}</div>
          <div className="mt-1 flex flex-wrap gap-1">
            {ex?.primaryMuscles.map((m) => <MuscleChip key={m} muscle={m} />)}
            {ex?.secondaryMuscles.map((m) => <MuscleChip key={m} muscle={m} kind="secondary" />)}
          </div>
          <div className="mt-1.5 text-xs text-emerald-400">{open ? '▾ Done editing' : '▸ Edit sets, reps, rest, alternatives'}</div>
        </button>
        <button className="px-1.5 text-slate-400 disabled:opacity-20" disabled={!canMoveUp} onClick={() => onMove(-1)} aria-label="Move up">
          ▲
        </button>
        <button className="px-1.5 text-slate-400 disabled:opacity-20" disabled={!canMoveDown} onClick={() => onMove(1)} aria-label="Move down">
          ▼
        </button>
        <button className="px-1.5 text-rose-400" onClick={onRemove} aria-label="Remove exercise">
          ✕
        </button>
      </div>

      {open && (
      <>
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label>Warm-up sets</Label>
          <Stepper label="warm-up sets" value={it.warmupSets ?? 0} onChange={(v) => onChange({ warmupSets: Math.max(0, Math.round(v)) || undefined })} />
        </div>
        <div>
          <Label>Rest · {formatDuration(it.restSec)}</Label>
          <Stepper label="rest seconds" value={it.restSec} step={15} onChange={(v) => onChange({ restSec: Math.round(v) })} />
        </div>
        <div>
          <Label>Sets min</Label>
          <Stepper
            label="minimum sets"
            value={setsMin}
            min={1}
            onChange={(v) => {
              const n = Math.max(1, Math.round(v));
              onChange({ setsMin: n >= Math.max(it.sets, n) ? undefined : n, sets: Math.max(it.sets, n) });
            }}
          />
        </div>
        <div>
          <Label>Sets max</Label>
          <Stepper
            label="maximum sets"
            value={it.sets}
            min={1}
            onChange={(v) => {
              const n = Math.max(1, Math.round(v));
              const min = Math.min(setsMin, n);
              onChange({ sets: n, setsMin: min < n ? min : undefined });
            }}
          />
        </div>
        {it.toFailure ? (
          <div className="col-span-2 rounded-xl bg-slate-800/50 px-3 py-2.5 text-sm text-slate-300">Each set: as many reps as possible</div>
        ) : (
          <>
            <div>
              <Label>Reps min</Label>
              <Stepper label="min reps" value={it.repsMin} min={1} onChange={(v) => onChange({ repsMin: Math.round(v), repsMax: Math.max(it.repsMax, Math.round(v)) })} />
            </div>
            <div>
              <Label>Reps max</Label>
              <Stepper label="max reps" value={it.repsMax} min={1} onChange={(v) => onChange({ repsMax: Math.round(v), repsMin: Math.min(it.repsMin, Math.round(v)) })} />
            </div>
          </>
        )}
        <label className="col-span-2 flex items-center gap-2 text-sm text-slate-300">
          <input type="checkbox" className="h-4 w-4 accent-emerald-500" checked={!!it.toFailure} onChange={(e) => onChange({ toFailure: e.target.checked || undefined })} />
          Max reps / to failure
        </label>
        <div className="col-span-2">
          <Label>Start weight (used if no history yet)</Label>
          <Stepper label="target weight" value={it.targetWeight ?? 0} step={2.5} onChange={(v) => onChange({ targetWeight: v })} />
        </div>
      </div>

      <div className="space-y-2 border-t border-slate-800 pt-3">
        <Label>Alternatives</Label>
        {alts.length > 0 && (
          <>
            <ul className="flex flex-wrap gap-1.5">
              {alts.map((id) => (
                <li key={id} className="flex items-center gap-1 rounded-full bg-slate-800 py-1 pl-3 pr-1 text-sm">
                  {name(id)}
                  <button
                    className="rounded-full px-1.5 text-slate-400"
                    aria-label={`Remove ${name(id)}`}
                    onClick={() => {
                      const next = alts.filter((x) => x !== id);
                      onChange({ alternatives: next.length ? next : undefined, rotate: next.length ? it.rotate : undefined });
                    }}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
            <Segmented
              value={it.rotate ? 'rotate' : 'choose'}
              onChange={(v) => onChange({ rotate: v === 'rotate' || undefined })}
              options={[
                { value: 'choose', label: 'Pick in workout' },
                { value: 'rotate', label: 'Rotate each time' },
              ]}
            />
            <p className={cx('text-xs text-slate-500')}>
              {it.rotate
                ? `Alternates every time you do this workout.${nextUp ? ` Next: ${name(nextUp)}.` : ''}`
                : `Starts with ${name(it.exerciseId)}; tap ⇄ Swap during the workout to switch.`}
            </p>
          </>
        )}
        <button className="text-sm text-emerald-400" onClick={onAddAlternative}>
          + Add alternative
        </button>
      </div>
      </>
      )}
    </Card>
  );
}
