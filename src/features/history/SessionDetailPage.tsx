import { useState } from 'react';
import { useNavigate, useParams } from 'react-router';
import { useExerciseMap, useSettingsValue } from '../../hooks/useData';
import { remove } from '../../db/repo';
import { formatDuration } from '../../domain/time';
import type { SessionExercise } from '../../domain/types';
import { Button, Card, Empty, Label, PageHeader, Stepper, TextInput } from '../../ui';
import { ExerciseLogCard } from '../workout/ExerciseLogCard';
import { ExercisePicker } from '../plan/ExercisePicker';
import { useSessionEditor } from '../workout/useSessionEditor';

function toLocalInput(ts: number) {
  const d = new Date(ts);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
}

export default function SessionDetailPage() {
  const { id } = useParams();
  const { session, update } = useSessionEditor(id);
  const exMap = useExerciseMap();
  const { weightUnit } = useSettingsValue();
  const navigate = useNavigate();
  const [picking, setPicking] = useState(false);

  if (session === undefined) return null;
  if (session === null || session.deletedAt) return <Empty>Workout not found.</Empty>;

  const setExercise = (i: number, se: SessionExercise) =>
    update((s) => ({ ...s, exercises: s.exercises.map((x, k) => (k === i ? se : x)) }));

  const durationMin = Math.round((session.durationSec ?? 0) / 60);

  return (
    <>
      <PageHeader title={session.name} back="/history" />
      <div className="space-y-4">
        <Card className="grid grid-cols-2 gap-3">
          <div className="col-span-2">
            <Label>Name</Label>
            <TextInput value={session.name} onChange={(e) => update((s) => ({ ...s, name: e.target.value }))} />
          </div>
          <div className="col-span-2">
            <Label>Started</Label>
            <TextInput
              type="datetime-local"
              value={toLocalInput(session.startedAt)}
              onChange={(e) => {
                const ts = new Date(e.target.value).getTime();
                if (Number.isFinite(ts))
                  update((s) => ({ ...s, startedAt: ts, endedAt: ts + (s.durationSec ?? 0) * 1000 }));
              }}
            />
          </div>
          <div>
            <Label>Duration (min) · {formatDuration(session.durationSec ?? 0)}</Label>
            <Stepper
              label="duration minutes"
              value={durationMin}
              step={5}
              onChange={(v) =>
                update((s) => ({ ...s, durationSec: Math.round(v * 60), endedAt: s.startedAt + Math.round(v * 60) * 1000 }))
              }
            />
          </div>
          <div>
            <Label>Rested</Label>
            <div className="py-2 text-lg font-semibold tabular-nums">{formatDuration(session.totalRestSec)}</div>
          </div>
        </Card>

        {session.exercises.map((se, i) => (
          <ExerciseLogCard
            key={`${se.exerciseId}-${i}`}
            se={se}
            exercise={exMap?.get(se.exerciseId)}
            exMap={exMap}
            onSwap={(id) => setExercise(i, { ...se, exerciseId: id })}
            unit={weightUnit}
            weightStep={weightUnit === 'kg' ? 2.5 : 5}
            onChange={(next) => setExercise(i, next)}
            onRemove={() => {
              if (!confirm('Remove this exercise from the workout?')) return;
              update((s) => ({ ...s, exercises: s.exercises.filter((_, k) => k !== i) }));
            }}
            onMove={(d) =>
              update((s) => {
                const ex = [...s.exercises];
                const j = i + d;
                if (j < 0 || j >= ex.length) return s;
                [ex[i], ex[j]] = [ex[j], ex[i]];
                return { ...s, exercises: ex };
              })
            }
            canMoveUp={i > 0}
            canMoveDown={i < session.exercises.length - 1}
          />
        ))}
        <p className="text-center text-xs text-slate-500">Only ticked (✓) sets count in stats.</p>
        <Button className="w-full" onClick={() => setPicking(true)}>
          + Add exercise
        </Button>

        <div>
          <Label>Notes</Label>
          <textarea
            className="w-full rounded-xl bg-slate-800 px-3 py-2.5 outline-none ring-emerald-500 focus:ring-2"
            rows={3}
            value={session.notes ?? ''}
            onChange={(e) => update((s) => ({ ...s, notes: e.target.value }))}
          />
        </div>

        <Button
          variant="ghost"
          className="w-full text-rose-400"
          onClick={async () => {
            if (!confirm('Delete this workout from history?')) return;
            await remove('sessions', session.id);
            navigate('/history', { replace: true });
          }}
        >
          Delete workout
        </Button>
      </div>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(ex) => {
          update((s) => ({
            ...s,
            exercises: [...s.exercises, { exerciseId: ex.id, restSec: ex.defaultRestSec, sets: [{ reps: 10, weight: 0, done: true }] }],
          }));
          setPicking(false);
        }}
      />
    </>
  );
}
