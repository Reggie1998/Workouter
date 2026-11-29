import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import {
  useActiveCycle,
  useActiveSession,
  useDoneSessions,
  useExerciseMap,
  useSettingsValue,
  useTemplates,
} from '../../hooks/useData';
import { useNow } from '../../hooks/useNow';
import { startSession } from '../../db/repo';
import { getNextCycleIndex } from '../../domain/cycle';
import { pickExerciseForItem } from '../../domain/sessionBuilder';
import { prescription } from '../../domain/format';
import { formatDate, formatDuration, weekRange } from '../../domain/time';
import { sessionElapsedSec } from '../../domain/timer';
import { muscleStats } from '../../domain/weeklyStats';
import type { WorkoutTemplate } from '../../domain/types';
import { Button, Card, Empty, PageHeader, Sheet } from '../../ui';
import { BodyMap } from '../week/BodyMap';

export default function HomePage() {
  const active = useActiveSession();
  const cycle = useActiveCycle();
  const templates = useTemplates();
  const sessions = useDoneSessions();
  const exMap = useExerciseMap();
  const settings = useSettingsValue();
  const navigate = useNavigate();
  const now = useNow(1000, !!active);
  const [picking, setPicking] = useState(false);

  const tMap = useMemo(() => new Map((templates ?? []).map((t) => [t.id, t])), [templates]);
  const nextIdx = cycle && sessions ? getNextCycleIndex(cycle, sessions) : undefined;
  const next = nextIdx !== undefined ? tMap.get(cycle!.templateIds[nextIdx]) : undefined;

  const stats = useMemo(
    () => (sessions && exMap ? muscleStats(sessions, exMap, settings, weekRange(Date.now(), settings.weekStart)) : []),
    [sessions, exMap, settings],
  );

  const start = async (t?: WorkoutTemplate, cycleIndex?: number) => {
    let idx = cycleIndex;
    if (t && idx === undefined && cycle) {
      // Picked manually: use its position in the cycle (if any) so the rotation continues from there.
      const i = cycle.templateIds.indexOf(t.id);
      idx = i >= 0 ? i : undefined;
    }
    await startSession({ template: t, cycleId: idx !== undefined ? cycle?.id : undefined, cycleIndex: idx });
    navigate('/workout');
  };

  if (active === undefined || templates === undefined) return null;

  return (
    <>
      <PageHeader
        title="Today"
        right={
          <Link to="/settings" className="rounded-lg px-2 text-xl text-slate-400" aria-label="Settings">
            ⚙
          </Link>
        }
      />

      {active ? (
        <Card className="mb-4 ring-emerald-500/60">
          <div className="text-xs uppercase tracking-wide text-emerald-400">In progress</div>
          <div className="mt-1 text-xl font-bold">{active.name}</div>
          <div className="my-2 text-4xl font-bold tabular-nums">{formatDuration(sessionElapsedSec(active, now))}</div>
          <Button variant="primary" className="w-full" onClick={() => navigate('/workout')}>
            Resume workout
          </Button>
        </Card>
      ) : templates.length === 0 ? (
        <Card className="mb-4">
          <div className="text-lg font-semibold">Welcome 👋</div>
          <p className="mt-1 text-sm text-slate-400">
            Create workouts (e.g. Push / Pull / Legs), put them in a cycle, and the app will always suggest the next one —
            no fixed weekdays.
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link to="/plan">
              <Button variant="primary" className="w-full">
                Create a workout
              </Button>
            </Link>
            <Button className="w-full" onClick={() => start()}>
              Quick start
            </Button>
          </div>
        </Card>
      ) : (
        <Card className="mb-4">
          <div className="text-xs uppercase tracking-wide text-slate-400">{next ? 'Up next in your cycle' : 'Start a workout'}</div>
          {next ? (
            <>
              <div className="mt-1 text-2xl font-bold">{next.name}</div>
              <ul className="mt-2 space-y-0.5 text-sm text-slate-300">
                {next.items.map((it, i) => {
                  // Show what you'll actually do today: rotating slots resolve to this time's pick.
                  const today = pickExerciseForItem(it, next.id, sessions ?? []);
                  const others = it.rotate ? [] : (it.alternatives ?? []);
                  return (
                    <li key={i} className="flex justify-between gap-3">
                      <span>
                        {exMap?.get(today)?.name}
                        {it.rotate && <span className="text-sky-300" title="Rotates each time"> ↻</span>}
                        {others.length > 0 && <span className="text-slate-500"> / {others.map((id) => exMap?.get(id)?.name).join(' / ')}</span>}
                      </span>
                      <span className="shrink-0 text-slate-500">{prescription(it)}</span>
                    </li>
                  );
                })}
              </ul>
              <Button variant="primary" className="mt-4 w-full !py-3.5 text-base" onClick={() => start(next, nextIdx)}>
                ▶ Start {next.name}
              </Button>
            </>
          ) : (
            <p className="mt-1 text-sm text-slate-400">
              No cycle set up yet.{' '}
              <Link to="/plan?tab=cycle" className="text-emerald-400">
                Build your cycle
              </Link>{' '}
              or pick a workout.
            </p>
          )}
          <Button className="mt-2 w-full" onClick={() => setPicking(true)}>
            Pick another workout
          </Button>
        </Card>
      )}

      <Link to="/week" className="block">
        <Card className="mb-4">
          <div className="mb-2 flex items-baseline justify-between">
            <span className="font-semibold">This week</span>
            <span className="text-xs text-slate-400">
              {stats.filter((s) => s.status === 'green').length}/{stats.length} on target ›
            </span>
          </div>
          <BodyMap stats={stats} className="mx-auto h-52 max-w-[260px]" />
        </Card>
      </Link>

      <h2 className="mb-2 font-semibold">Recent</h2>
      {sessions && sessions.length === 0 && <Empty>No workouts logged yet.</Empty>}
      <ul className="space-y-2">
        {sessions?.slice(0, 3).map((s) => (
          <li key={s.id}>
            <Link to={`/history/${s.id}`}>
              <Card className="flex items-center justify-between !py-3">
                <div>
                  <div className="font-medium">{s.name}</div>
                  <div className="text-xs text-slate-400">{formatDate(s.startedAt)}</div>
                </div>
                <div className="tabular-nums text-slate-300">{formatDuration(s.durationSec ?? 0)}</div>
              </Card>
            </Link>
          </li>
        ))}
      </ul>

      <Sheet open={picking} onClose={() => setPicking(false)} title="Start a workout">
        <ul className="divide-y divide-slate-800">
          {templates.map((t) => (
            <li key={t.id}>
              <button className="flex w-full items-center justify-between py-3 text-left" onClick={() => start(t)}>
                <span className="font-medium">{t.name}</span>
                <span className="text-xs text-slate-500">{t.items.length} exercises</span>
              </button>
            </li>
          ))}
          <li>
            <button className="w-full py-3 text-left text-emerald-400" onClick={() => start()}>
              + Empty workout
            </button>
          </li>
        </ul>
      </Sheet>
    </>
  );
}
