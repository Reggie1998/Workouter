import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useActiveSession, useDoneSessions, useExerciseMap, useSettingsValue } from '../../hooks/useData';
import { useNow } from '../../hooks/useNow';
import { useWakeLock } from '../../hooks/useWakeLock';
import { discardSession, finishSession } from '../../db/repo';
import { activeRest, closeRests, sessionElapsedSec, totalRestSec } from '../../domain/timer';
import { formatDuration } from '../../domain/time';
import { lastPerformance } from '../../domain/progress';
import { isWorkingSet, type Session, type SessionExercise } from '../../domain/types';
import { prefillSets, swapExercise } from '../../domain/sessionBuilder';
import { Button, Empty, PageHeader } from '../../ui';
import { ExercisePicker } from '../plan/ExercisePicker';
import { ExerciseLogCard } from './ExerciseLogCard';
import { RestBar } from './RestBar';
import { unlockAudio } from './alerts';
import { useSessionEditor } from './useSessionEditor';

export default function WorkoutPage() {
  const active = useActiveSession();
  if (active === undefined) return null; // loading
  if (!active)
    return (
      <>
        <PageHeader title="Workout" />
        <Empty>
          No workout running. <Link to="/" className="text-emerald-400">Start one</Link>
        </Empty>
      </>
    );
  return <ActiveWorkout sessionId={active.id} />;
}

function startRest(s: Session, sec: number, now = Date.now()): Session {
  return { ...s, rests: [...closeRests(s.rests, now), { startedAt: now, plannedEndAt: now + sec * 1000 }] };
}

function ActiveWorkout({ sessionId }: { sessionId: string }) {
  const { session, update } = useSessionEditor(sessionId);
  const exMap = useExerciseMap();
  const done = useDoneSessions();
  const settings = useSettingsValue();
  const navigate = useNavigate();
  const now = useNow(250);
  const [picking, setPicking] = useState(false);
  useWakeLock(true);

  const lastByExercise = useMemo(() => {
    const m = new Map<string, ReturnType<typeof lastPerformance>>();
    if (!session || !done) return m;
    for (const se of session.exercises) if (!m.has(se.exerciseId)) m.set(se.exerciseId, lastPerformance(se.exerciseId, done, session.id));
    return m;
    // Only recompute when the exercise list changes, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.exercises.map((e) => e.exerciseId).join(), done]);

  if (!session) return null;
  const rest = activeRest(session);
  const unit = settings.weightUnit;
  const weightStep = unit === 'kg' ? 2.5 : 5;
  // Header counts working sets only (warm-ups are logged but not counted).
  const doneSets = session.exercises.reduce((a, e) => a + e.sets.filter(isWorkingSet).length, 0);
  const totalSets = session.exercises.reduce((a, e) => a + e.sets.filter((s) => !s.warmup).length, 0);

  const setExercise = (i: number, se: SessionExercise) =>
    update((s) => ({ ...s, exercises: s.exercises.map((x, k) => (k === i ? se : x)) }));

  const move = (i: number, dir: -1 | 1) =>
    update((s) => {
      const ex = [...s.exercises];
      const j = i + dir;
      if (j < 0 || j >= ex.length) return s;
      [ex[i], ex[j]] = [ex[j], ex[i]];
      return { ...s, exercises: ex };
    });

  const finish = async () => {
    if (doneSets === 0 && !confirm('No working sets completed. Finish anyway?')) return;
    // Keep only completed sets in the record.
    const cleaned: Session = {
      ...session,
      exercises: session.exercises
        .map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) }))
        .filter((e) => e.sets.length > 0),
    };
    const saved = await finishSession(cleaned);
    navigate(`/workout/summary/${saved.id}`, { replace: true });
  };

  const discard = async () => {
    if (!confirm('Discard this workout? Nothing will be saved.')) return;
    await discardSession(session);
    navigate('/', { replace: true });
  };

  return (
    <>
      <PageHeader
        title={session.name}
        right={
          <Button variant="primary" onClick={finish} className="!py-2">
            Finish
          </Button>
        }
      />

      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        <Stat label="Workout" value={formatDuration(sessionElapsedSec(session, now))} big />
        <Stat label="Rested" value={formatDuration(totalRestSec(session.rests, now))} />
        <Stat label="Sets" value={`${doneSets}/${totalSets}`} />
      </div>

      <div className="space-y-3">
        {session.exercises.length === 0 && <Empty>Add an exercise to get going.</Empty>}
        {session.exercises.map((se, i) => (
          <ExerciseLogCard
            key={`${se.exerciseId}-${i}`}
            se={se}
            exercise={exMap?.get(se.exerciseId)}
            exMap={exMap}
            last={lastByExercise.get(se.exerciseId)}
            unit={unit}
            weightStep={weightStep}
            onChange={(next) => setExercise(i, next)}
            onSetDone={(setIdx) => {
              unlockAudio();
              const full = se.restSec || exMap?.get(se.exerciseId)?.defaultRestSec || 90;
              // Shorter break after a warm-up set.
              const sec = se.sets[setIdx]?.warmup ? Math.min(full, 90) : full;
              update((s) => startRest(s, sec));
            }}
            onSwap={(id) => setExercise(i, swapExercise(se, id, done ?? [], weightStep))}
            onRemove={() => {
              if (se.sets.some((s) => s.done) && !confirm('Remove this exercise and its logged sets?')) return;
              update((s) => ({ ...s, exercises: s.exercises.filter((_, k) => k !== i) }));
            }}
            onMove={(d) => move(i, d)}
            canMoveUp={i > 0}
            canMoveDown={i < session.exercises.length - 1}
          />
        ))}
        <Button className="w-full" onClick={() => setPicking(true)}>
          + Add exercise
        </Button>
        <Button variant="ghost" className="w-full text-rose-400" onClick={discard}>
          Discard workout
        </Button>
        {/* room so the pinned rest bar never covers the last controls */}
        <div className="h-24" />
      </div>

      {/* Rest timer, pinned above the tab bar */}
      <div className="fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 mx-auto max-w-lg px-3 pb-2">
        <RestBar
          rest={rest}
          now={now}
          onStart={(sec) => {
            unlockAudio();
            update((s) => startRest(s, sec));
          }}
          onAdjust={(d) =>
            update((s) => ({
              ...s,
              rests: s.rests.map((r) => (r.endedAt === undefined ? { ...r, plannedEndAt: Math.max(Date.now(), r.plannedEndAt + d * 1000) } : r)),
            }))
          }
          onStop={() => update((s) => ({ ...s, rests: closeRests(s.rests, Date.now()) }))}
        />
      </div>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(ex) => {
          const last = done ? lastPerformance(ex.id, done) : undefined;
          const sets = prefillSets(ex.id, { sets: last?.sets.length ?? 3, repsMax: 10 }, done ?? [], weightStep);
          update((s) => ({
            ...s,
            exercises: [...s.exercises, { exerciseId: ex.id, restSec: ex.defaultRestSec, sets }],
          }));
          setPicking(false);
        }}
      />
    </>
  );
}

function Stat({ label, value, big }: { label: string; value: string; big?: boolean }) {
  return (
    <div className="rounded-2xl bg-slate-900 py-2 ring-1 ring-slate-800">
      <div className={big ? 'text-2xl font-bold tabular-nums text-emerald-400' : 'text-xl font-semibold tabular-nums'}>{value}</div>
      <div className="text-[11px] uppercase tracking-wide text-slate-500">{label}</div>
    </div>
  );
}
