import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import { useDoneSessions, useExerciseMap, useSettingsValue } from '../../hooks/useData';
import { formatDate, formatDuration, formatDurationShort, formatWeekLabel, inRange, weekRange } from '../../domain/time';
import { muscleStats } from '../../domain/weeklyStats';
import { Card, Empty, PageHeader, Segmented } from '../../ui';
import type { MuscleId } from '../../domain/muscles';
import { BodyMap, MuscleDetail } from './BodyMap';
import { Legend, MuscleGrid } from './MuscleGrid';

export default function WeekPage() {
  const [offset, setOffset] = useState(0);
  const [view, setView] = useState<'body' | 'list'>('body');
  const [selected, setSelected] = useState<MuscleId | null>(null);
  const sessions = useDoneSessions();
  const exMap = useExerciseMap();
  const settings = useSettingsValue();
  const range = useMemo(() => weekRange(Date.now(), settings.weekStart, offset), [settings.weekStart, offset]);

  const stats = useMemo(
    () => (sessions && exMap ? muscleStats(sessions, exMap, settings, range) : []),
    [sessions, exMap, settings, range],
  );
  const weekSessions = (sessions ?? []).filter((s) => inRange(s.startedAt, range));
  const totalSec = weekSessions.reduce((a, s) => a + (s.durationSec ?? 0), 0);
  const green = stats.filter((s) => s.status === 'green').length;

  return (
    <>
      <PageHeader title="Week" />
      <div className="mb-4 flex items-center justify-between rounded-2xl bg-slate-900 p-1 ring-1 ring-slate-800">
        <button className="rounded-xl px-4 py-2 text-xl text-slate-300" onClick={() => setOffset(offset - 1)} aria-label="Previous week">
          ‹
        </button>
        <div className="text-center">
          <div className="font-semibold">{offset === 0 ? 'This week' : offset === -1 ? 'Last week' : formatWeekLabel(range)}</div>
          <div className="text-xs text-slate-400">{formatWeekLabel(range)}</div>
        </div>
        <button className="rounded-xl px-4 py-2 text-xl text-slate-300 disabled:opacity-20" disabled={offset >= 0} onClick={() => setOffset(offset + 1)} aria-label="Next week">
          ›
        </button>
      </div>

      <div className="mb-4 grid grid-cols-3 gap-2 text-center">
        <Card className="!p-3">
          <div className="text-2xl font-bold">{weekSessions.length}</div>
          <div className="text-[11px] uppercase text-slate-500">workouts</div>
        </Card>
        <Card className="!p-3">
          <div className="text-2xl font-bold">{formatDurationShort(totalSec)}</div>
          <div className="text-[11px] uppercase text-slate-500">trained</div>
        </Card>
        <Card className="!p-3">
          <div className="text-2xl font-bold text-emerald-400">
            {green}/{stats.length}
          </div>
          <div className="text-[11px] uppercase text-slate-500">muscles on target</div>
        </Card>
      </div>

      <div className="mb-3">
        <Legend />
        <p className="mt-1 text-xs text-slate-500">
          Primary muscle = {settings.primaryWeight}×, secondary = {settings.secondaryWeight}× per workout. Targets in{' '}
          <Link to="/settings" className="text-emerald-400">
            Settings
          </Link>
          .
        </p>
      </div>
      <Segmented
        value={view}
        onChange={setView}
        options={[
          { value: 'body', label: 'Body' },
          { value: 'list', label: 'List' },
        ]}
      />
      <div className="mt-3">
        {view === 'body' ? (
          <Card className="!px-2">
            <BodyMap stats={stats} selected={selected} onSelect={(m) => setSelected(selected === m ? null : m)} />
            <div className="mt-3 px-2">
              <MuscleDetail stat={stats.find((s) => s.muscle === selected)} />
            </div>
          </Card>
        ) : (
          <MuscleGrid stats={stats} />
        )}
      </div>

      <h2 className="mb-2 mt-6 font-semibold">Workouts</h2>
      {weekSessions.length === 0 ? (
        <Empty>No workouts this week.</Empty>
      ) : (
        <ul className="space-y-2">
          {weekSessions.map((s) => (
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
      )}
    </>
  );
}
