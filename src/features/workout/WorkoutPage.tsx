import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useActiveSession, useDoneSessions, useExerciseMap, useSettingsValue } from '../../hooks/useData';
import { useNow } from '../../hooks/useNow';
import { useWakeLock } from '../../hooks/useWakeLock';
import { discardSession, finishSession } from '../../db/repo';
import { activeRest, closeRests, sessionElapsedSec, totalRestSec } from '../../domain/timer';
import { formatDuration } from '../../domain/time';
import { lastPerformance } from '../../domain/progress';
import { prescription } from '../../domain/format';
import { isClosedSet, isWorkingSet, type Session, type SessionExercise } from '../../domain/types';
import { lastWarmups, nextOpenSet, prefillSets, swapExercise } from '../../domain/sessionBuilder';
import { moveItem, movedIndex } from '../../domain/cycle';
import { SortableList, occurrenceKeys } from '../../ui/SortableList';
import { Button, Card, Empty, PageHeader, Sheet, cx } from '../../ui';
import { ExercisePicker } from '../plan/ExercisePicker';
import { FocusedExercise } from './FocusedExercise';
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

function seSummary(se: SessionExercise) {
  const working = se.sets.filter((s) => !s.warmup);
  return prescription({
    sets: working.length,
    setsMin: se.setsMin,
    warmupSets: se.sets.length - working.length,
    repsMin: se.repsMin ?? working[0]?.reps,
    repsMax: se.repsMax ?? working[0]?.reps,
    toFailure: se.toFailure,
  });
}

function ActiveWorkout({ sessionId }: { sessionId: string }) {
  const { session, update } = useSessionEditor(sessionId);
  const exMap = useExerciseMap();
  const done = useDoneSessions();
  const settings = useSettingsValue();
  const navigate = useNavigate();
  const now = useNow(250);
  const [picking, setPicking] = useState(false);
  const [overview, setOverview] = useState(false);
  /** Exercise the user jumped to; null = automatically the first unfinished one. */
  const [focus, setFocus] = useState<number | null>(null);
  /** Set the user tapped to review/correct; null = the next unfinished set. */
  const [selSet, setSelSet] = useState<number | null>(null);
  useWakeLock(true);

  const exKey = session?.exercises.map((e) => e.exerciseId).join();
  const history = useMemo(() => {
    const m = new Map<string, { working?: ReturnType<typeof lastPerformance>; warm?: ReturnType<typeof lastWarmups> }>();
    if (!session || !done) return m;
    for (const se of session.exercises)
      if (!m.has(se.exerciseId))
        m.set(se.exerciseId, { working: lastPerformance(se.exerciseId, done, session.id), warm: lastWarmups(se.exerciseId, done) });
    return m;
    // Only recompute when the exercise list changes, not on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exKey, done]);

  if (!session) return null;
  const rest = activeRest(session);
  const unit = settings.weightUnit;
  const weightStep = unit === 'kg' ? 2.5 : 5;
  const exercises = session.exercises;
  // Header counts working sets only (warm-ups are logged but not counted).
  const doneSets = exercises.reduce((a, e) => a + e.sets.filter(isWorkingSet).length, 0);
  const totalSets = exercises.reduce((a, e) => a + e.sets.filter((s) => !s.warmup && !s.skipped).length, 0);

  const firstOpen = exercises.findIndex((e) => nextOpenSet(e) >= 0);
  const exIdx = focus !== null && focus < exercises.length ? focus : firstOpen;
  const se = exIdx >= 0 ? exercises[exIdx] : undefined;
  const setIdx = se ? (selSet !== null && selSet < se.sets.length ? selSet : nextOpenSet(se)) : -1;
  // Next unfinished exercise after the current one (wrapping around).
  const upNextIdx = exercises
    .map((_, k) => (exIdx + 1 + k) % exercises.length)
    .find((k) => k !== exIdx && nextOpenSet(exercises[k]) >= 0);

  const jump = (i: number | null) => {
    setFocus(i);
    setSelSet(null);
  };
  const setExercise = (i: number, next: SessionExercise) =>
    update((s) => ({ ...s, exercises: s.exercises.map((x, k) => (k === i ? next : x)) }));

  const complete = (i: number) => {
    if (!se) return;
    unlockAudio();
    const full = se.restSec || exMap?.get(se.exerciseId)?.defaultRestSec || 90;
    const sec = se.sets[i]?.warmup ? Math.min(full, 90) : full; // shorter break after a warm-up
    const next = { ...se, sets: se.sets.map((s, k) => (k === i ? { ...s, done: true, completedAt: Date.now() } : s)) };
    const idx = exIdx;
    update((s) => startRest({ ...s, exercises: s.exercises.map((x, k) => (k === idx ? next : x)) }, sec));
    setSelSet(null);
    if (nextOpenSet(next) < 0) setFocus(null); // exercise finished → next unfinished one
  };

  /** Pass over a set: no log, no rest timer, move on to the next open set. */
  const skip = (i: number) => {
    if (!se) return;
    const next = { ...se, sets: se.sets.map((s, k) => (k === i ? { ...s, skipped: true } : s)) };
    setExercise(exIdx, next);
    setSelSet(null);
    if (nextOpenSet(next) < 0) setFocus(null);
  };

  const reorder = (from: number, to: number) => {
    update((s) => ({ ...s, exercises: moveItem(s.exercises, from, to) }));
    // Keep the exercise you're on selected, wherever it moved to.
    if (exIdx >= 0) setFocus(movedIndex(exIdx, from, to));
  };
  const exKeys = occurrenceKeys(exercises.map((e) => e.exerciseId));

  const finish = async () => {
    if (doneSets === 0 && !confirm('No working sets completed. Finish anyway?')) return;
    // Keep only completed sets in the record.
    const cleaned: Session = {
      ...session,
      exercises: session.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done) })).filter((e) => e.sets.length > 0),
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

      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <Stat label="Workout" value={formatDuration(sessionElapsedSec(session, now))} big />
        <Stat label="Rested" value={formatDuration(totalRestSec(session.rests, now))} />
        <Stat label="Sets" value={`${doneSets}/${totalSets}`} />
      </div>

      {exercises.length === 0 ? (
        <Empty>
          Add an exercise to get going.
          <Button className="mt-3 w-full" onClick={() => setPicking(true)}>
            + Add exercise
          </Button>
        </Empty>
      ) : (
        <div className="space-y-3">
          {/* Exercise navigator */}
          <div className="flex items-center gap-2">
            <button
              className="rounded-xl bg-slate-900 px-3 py-2 text-lg text-slate-300 ring-1 ring-slate-800 disabled:opacity-30"
              disabled={exIdx <= 0}
              onClick={() => jump(exIdx - 1)}
              aria-label="Previous exercise"
            >
              ‹
            </button>
            <button className="flex-1 rounded-xl bg-slate-900 py-2 text-sm text-slate-300 ring-1 ring-slate-800" onClick={() => setOverview(true)}>
              {se ? `Exercise ${exIdx + 1} of ${exercises.length}` : 'All exercises'} · <span className="text-emerald-400">list</span>
            </button>
            <button
              className="rounded-xl bg-slate-900 px-3 py-2 text-lg text-slate-300 ring-1 ring-slate-800 disabled:opacity-30"
              disabled={exIdx < 0 || exIdx >= exercises.length - 1}
              onClick={() => jump(exIdx + 1)}
              aria-label="Next exercise"
            >
              ›
            </button>
          </div>

          {se ? (
            <FocusedExercise
              key={`${exIdx}-${se.exerciseId}`}
              se={se}
              exercise={exMap?.get(se.exerciseId)}
              exMap={exMap}
              setIndex={setIdx}
              onSelectSet={setSelSet}
              lastWorking={history.get(se.exerciseId)?.working?.sets}
              lastWarmup={history.get(se.exerciseId)?.warm}
              unit={unit}
              weightStep={weightStep}
              onChange={(next) => setExercise(exIdx, next)}
              onComplete={complete}
              onSkip={skip}
              onSwap={(id) => setExercise(exIdx, swapExercise(se, id, done ?? [], weightStep))}
              onNextExercise={(dropRemaining) => {
                if (dropRemaining) setExercise(exIdx, { ...se, sets: se.sets.filter((s) => s.done) });
                jump(upNextIdx ?? null);
              }}
              hasNextExercise={upNextIdx !== undefined}
            />
          ) : (
            <Card className="space-y-3 py-6 text-center">
              <div className="text-2xl">🎉</div>
              <div className="text-lg font-bold">All sets done</div>
              <p className="text-sm text-slate-400">Add more, or finish to save the workout.</p>
              <Button variant="primary" className="w-full !py-4 text-base" onClick={finish}>
                Finish workout
              </Button>
            </Card>
          )}

          {se && upNextIdx !== undefined && (
            <button onClick={() => jump(upNextIdx)} className="flex w-full items-center justify-between rounded-2xl bg-slate-900/60 px-4 py-3 text-left ring-1 ring-slate-800">
              <div>
                <div className="text-[11px] uppercase tracking-wide text-slate-500">Up next</div>
                <div className="font-medium">{exMap?.get(exercises[upNextIdx].exerciseId)?.name}</div>
              </div>
              <span className="text-sm text-slate-400">{seSummary(exercises[upNextIdx])} ›</span>
            </button>
          )}
          {/* room so the pinned rest bar never covers the controls */}
          <div className="h-24" />
        </div>
      )}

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

      <Sheet open={overview} onClose={() => setOverview(false)} title="Exercises">
        <p className="mb-2 text-xs text-slate-500">Tap to jump to an exercise · drag ≡ to change the order.</p>
        <SortableList
          items={exercises}
          keyOf={(_, i) => exKeys[i]}
          itemLabel={(e) => exMap?.get(e.exerciseId)?.name ?? 'exercise'}
          onReorder={reorder}
          renderItem={(e, i, handle) => {
            const working = e.sets.filter((s) => !s.warmup && !s.skipped);
            const d = working.filter((s) => s.done).length;
            const complete = e.sets.length > 0 && e.sets.every(isClosedSet);
            return (
              <div className={cx('flex items-center gap-1 rounded-xl bg-slate-900 p-1.5 ring-1', i === exIdx ? 'ring-emerald-500/60' : 'ring-slate-800')}>
                {handle}
                <button
                  className="flex-1 py-1 text-left"
                  onClick={() => {
                    jump(i);
                    setOverview(false);
                  }}
                >
                  <div className={cx('font-medium', complete && 'text-emerald-400')}>
                    {complete && '✓ '}
                    {exMap?.get(e.exerciseId)?.name}
                  </div>
                  <div className="text-xs text-slate-400">
                    {d}/{working.length} sets · {seSummary(e)}
                  </div>
                </button>
                <button
                  className="px-2 py-2 text-rose-400"
                  aria-label={`Remove ${exMap?.get(e.exerciseId)?.name ?? 'exercise'}`}
                  onClick={() => {
                    if (e.sets.some((s) => s.done) && !confirm('Remove this exercise and its logged sets?')) return;
                    update((s) => ({ ...s, exercises: s.exercises.filter((_, k) => k !== i) }));
                    jump(null);
                  }}
                >
                  ✕
                </button>
              </div>
            );
          }}
        />
        <Button
          className="mt-3 w-full"
          onClick={() => {
            setOverview(false);
            setPicking(true);
          }}
        >
          + Add exercise
        </Button>
        <Button variant="ghost" className="mt-1 w-full text-rose-400" onClick={discard}>
          Discard workout
        </Button>
      </Sheet>

      <ExercisePicker
        open={picking}
        onClose={() => setPicking(false)}
        onPick={(ex) => {
          const last = done ? lastPerformance(ex.id, done) : undefined;
          const sets = prefillSets(ex.id, { sets: last?.sets.length ?? 3, repsMax: 10 }, done ?? [], weightStep);
          const newIdx = exercises.length;
          update((s) => ({ ...s, exercises: [...s.exercises, { exerciseId: ex.id, restSec: ex.defaultRestSec, sets }] }));
          jump(newIdx);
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
