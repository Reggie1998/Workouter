import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useDoneSessions, useExerciseMap, useExercises, useSettingsValue } from '../../hooks/useData';
import { exerciseHistory, round1, weeklyMuscleSeries, weeklySessionSeries, type ExerciseSessionPoint } from '../../domain/progress';
import { MUSCLES, type MuscleId } from '../../domain/muscles';
import { statusFor, targetFor } from '../../domain/weeklyStats';
import { formatDate, formatDuration, formatDurationShort, formatShortDate } from '../../domain/time';
import { isWorkingSet } from '../../domain/types';
import { Card, Empty, PageHeader, Segmented, cx, statusClasses } from '../../ui';
import { TrendLine, WeeklyBars, type Point } from './charts';

type Tab = 'exercise' | 'muscles' | 'workouts';

export default function AnalyzePage() {
  const [params, setParams] = useSearchParams();
  const tab: Tab = params.get('exercise') ? 'exercise' : ((params.get('tab') as Tab) || 'exercise');
  return (
    <>
      <PageHeader title="Analyze" />
      <Segmented
        value={tab}
        onChange={(t) => setParams({ tab: t }, { replace: true })}
        options={[
          { value: 'exercise', label: 'Exercises' },
          { value: 'muscles', label: 'Muscles' },
          { value: 'workouts', label: 'Workouts' },
        ]}
      />
      <div className="mt-4">
        {tab === 'exercise' && <ExerciseTab />}
        {tab === 'muscles' && <MusclesTab />}
        {tab === 'workouts' && <WorkoutsTab />}
      </div>
    </>
  );
}

// ---------- Exercises ----------

type Metric = 'e1rm' | 'weight' | 'volume';

/** Compare average of the most recent 3 sessions with the 3 before them. */
function trend(points: ExerciseSessionPoint[]) {
  if (points.length < 2) return undefined;
  const recent = points.slice(-3);
  const before = points.slice(-6, -3);
  const base = before.length ? before : points.slice(0, 1);
  const avg = (xs: ExerciseSessionPoint[]) => xs.reduce((a, p) => a + p.bestE1rm, 0) / xs.length;
  const a = avg(base);
  if (a <= 0) return undefined;
  const pct = ((avg(recent) - a) / a) * 100;
  if (pct > 2) return { label: 'Progressing', pct, icon: '↗', cls: 'text-emerald-300' };
  if (pct < -2) return { label: 'Declining', pct, icon: '↘', cls: 'text-rose-300' };
  return { label: 'Plateau', pct, icon: '→', cls: 'text-amber-200' };
}

function ExerciseTab() {
  const [params, setParams] = useSearchParams();
  const sessions = useDoneSessions();
  const exercises = useExercises();
  const exMap = useExerciseMap();
  const { weightUnit: unit } = useSettingsValue();
  const [metric, setMetric] = useState<Metric>('e1rm');

  // Exercises with history, most recently trained first.
  const trained = useMemo(() => {
    const lastDone = new Map<string, number>();
    for (const s of sessions ?? [])
      for (const e of s.exercises)
        if (e.sets.some(isWorkingSet)) lastDone.set(e.exerciseId, Math.max(lastDone.get(e.exerciseId) ?? 0, s.startedAt));
    return [...lastDone].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  }, [sessions]);

  const selected = params.get('exercise') ?? trained[0];
  const points = useMemo(() => (selected && sessions ? exerciseHistory(selected, sessions) : []), [selected, sessions]);

  if (!sessions || !exercises) return null;
  if (trained.length === 0) return <Empty>Log a workout to see your progress here.</Empty>;

  const t = trend(points);
  const best = points.reduce((a, p) => Math.max(a, p.bestE1rm), 0);
  const bestW = points.reduce((a, p) => Math.max(a, p.topWeight), 0);
  const chart: Point[] = points.map((p) => ({
    x: p.date,
    y: metric === 'e1rm' ? p.bestE1rm : metric === 'weight' ? p.topWeight : Math.round(p.volume),
    sub: `Top set ${p.topWeight}×${p.topWeightReps} · ${p.sets} sets`,
    flag: metric === 'e1rm' && p.isE1rmPr ? 'Est. 1RM PR' : metric === 'weight' && p.isWeightPr ? 'Weight PR' : undefined,
  }));

  return (
    <div className="space-y-4">
      <select
        className="w-full rounded-xl bg-slate-800 px-3 py-2.5 outline-none"
        value={selected}
        onChange={(e) => setParams({ exercise: e.target.value }, { replace: true })}
      >
        {trained.map((id) => (
          <option key={id} value={id}>
            {exMap?.get(id)?.name ?? id}
          </option>
        ))}
      </select>

      <div className="grid grid-cols-3 gap-2 text-center">
        <Card className="!p-3">
          <div className="text-xl font-bold">{round1(best)}</div>
          <div className="text-[11px] uppercase text-slate-500">best est. 1RM</div>
        </Card>
        <Card className="!p-3">
          <div className="text-xl font-bold">{bestW}</div>
          <div className="text-[11px] uppercase text-slate-500">top {unit}</div>
        </Card>
        <Card className="!p-3">
          {t ? (
            <>
              <div className={cx('text-xl font-bold', t.cls)}>
                {t.icon} {t.pct > 0 ? '+' : ''}
                {t.pct.toFixed(1)}%
              </div>
              <div className="text-[11px] uppercase text-slate-500">{t.label}</div>
            </>
          ) : (
            <>
              <div className="text-xl font-bold text-slate-500">–</div>
              <div className="text-[11px] uppercase text-slate-500">need 2+ sessions</div>
            </>
          )}
        </Card>
      </div>

      <Card>
        <div className="mb-2 flex items-center justify-between gap-2">
          <div className="font-semibold">
            {metric === 'e1rm' ? 'Estimated 1RM' : metric === 'weight' ? 'Top set weight' : 'Volume (weight × reps)'}
          </div>
        </div>
        <Segmented
          value={metric}
          onChange={setMetric}
          options={[
            { value: 'e1rm', label: 'Est. 1RM' },
            { value: 'weight', label: 'Weight' },
            { value: 'volume', label: 'Volume' },
          ]}
        />
        <div className="mt-3">
          {chart.length < 2 ? (
            <p className="py-8 text-center text-sm text-slate-500">One session so far — the trend appears after the next one.</p>
          ) : (
            <TrendLine data={chart} unit={unit} />
          )}
        </div>
        <p className="mt-1 text-[11px] text-slate-500">
          Est. 1RM uses the Epley formula. ★ marks a personal record. Trend compares your last 3 sessions to the 3 before.
        </p>
      </Card>

      <Card>
        <div className="mb-2 font-semibold">Sessions</div>
        <table className="w-full text-sm">
          <thead className="text-left text-[11px] uppercase text-slate-500">
            <tr>
              <th className="pb-1 font-medium">Date</th>
              <th className="pb-1 font-medium">Top set</th>
              <th className="pb-1 text-right font-medium">e1RM</th>
              <th className="pb-1 text-right font-medium">Volume</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {[...points].reverse().slice(0, 15).map((p) => (
              <tr key={p.sessionId} className="border-t border-slate-800">
                <td className="py-1.5">
                  <Link to={`/history/${p.sessionId}`} className="text-slate-300">
                    {formatShortDate(p.date)}
                  </Link>
                </td>
                <td>
                  {p.topWeight}×{p.topWeightReps}
                  {(p.isWeightPr || p.isE1rmPr) && <span className="ml-1 text-amber-300">★ PR</span>}
                </td>
                <td className="text-right">{p.bestE1rm}</td>
                <td className="text-right">{Math.round(p.volume).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

// ---------- Muscles ----------

const WEEKS = 6;

function MusclesTab() {
  const sessions = useDoneSessions();
  const exercises = useExercises();
  const settings = useSettingsValue();
  const [muscle, setMuscle] = useState<MuscleId>('chest');
  const series = useMemo(
    () => (sessions && exercises ? weeklyMuscleSeries(sessions, exercises, settings, settings.weekStart, WEEKS, Date.now()) : []),
    [sessions, exercises, settings],
  );
  if (!sessions || !exercises) return null;

  const fmt = (n: number) => (n === 0 ? '·' : Number.isInteger(n) ? String(n) : n.toFixed(1));

  return (
    <div className="space-y-4">
      <Card className="!px-2">
        <div className="mb-1 px-2 font-semibold">Weekly frequency</div>
        <p className="mb-3 px-2 text-xs text-slate-500">Times trained per week (primary {settings.primaryWeight}×, secondary {settings.secondaryWeight}×). Tap a muscle for details.</p>
        <div className="overflow-x-auto">
          <table className="w-full table-fixed border-separate border-spacing-[2px] text-xs tabular-nums">
            <thead>
              <tr className="text-slate-500">
                <th className="sticky left-0 w-24 bg-slate-900 text-left font-medium" />
                {series.map((w) => (
                  <th key={w.weekStart} className="px-0 text-[10px] font-normal">
                    {new Date(w.weekStart).toLocaleDateString(undefined, { day: 'numeric', month: 'numeric' })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {MUSCLES.map((m) => {
                const target = targetFor(m.id, settings);
                return (
                  <tr key={m.id} onClick={() => setMuscle(m.id)} className="cursor-pointer">
                    <td className={cx('sticky left-0 truncate whitespace-nowrap bg-slate-900 pr-1', muscle === m.id ? 'font-semibold text-emerald-300' : 'text-slate-300')}>
                      {m.label}
                    </td>
                    {series.map((w) => {
                      const v = w.score[m.id];
                      return (
                        <td key={w.weekStart} className={cx('h-7 rounded text-center ring-1', statusClasses[statusFor(v, target)])} title={`${m.label}: ${v}× (target ${target})`}>
                          {fmt(v)}
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Card>
        <div className="mb-2 font-semibold">{MUSCLES.find((m) => m.id === muscle)?.label} · weighted sets per week</div>
        <WeeklyBars data={series.map((w) => ({ x: w.weekStart, y: round1(w.sets[muscle]), sub: `${fmt(w.score[muscle])}× trained` }))} unit="sets" />
      </Card>
    </div>
  );
}

// ---------- Workouts ----------

function WorkoutsTab() {
  const sessions = useDoneSessions();
  const settings = useSettingsValue();
  const weekly = useMemo(() => (sessions ? weeklySessionSeries(sessions, settings.weekStart, 12, Date.now()) : []), [sessions, settings.weekStart]);
  if (!sessions) return null;
  if (sessions.length === 0) return <Empty>No workouts yet.</Empty>;

  const recent = [...sessions].slice(0, 30).reverse();
  const avgDur = sessions.slice(0, 10).reduce((a, s) => a + (s.durationSec ?? 0), 0) / Math.min(10, sessions.length);
  const avgPerWeek = weekly.slice(-4).reduce((a, w) => a + w.sessions, 0) / 4;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-2 text-center">
        <Card className="!p-3">
          <div className="text-xl font-bold">{sessions.length}</div>
          <div className="text-[11px] uppercase text-slate-500">total</div>
        </Card>
        <Card className="!p-3">
          <div className="text-xl font-bold">{avgPerWeek.toFixed(1)}</div>
          <div className="text-[11px] uppercase text-slate-500">per week (4w)</div>
        </Card>
        <Card className="!p-3">
          <div className="text-xl font-bold">{formatDurationShort(avgDur)}</div>
          <div className="text-[11px] uppercase text-slate-500">avg length</div>
        </Card>
      </div>
      <Card>
        <div className="mb-2 font-semibold">Workouts per week</div>
        <WeeklyBars data={weekly.map((w) => ({ x: w.weekStart, y: w.sessions, sub: formatDurationShort(w.totalSec) + ' total' }))} unit="workouts" />
      </Card>
      <Card>
        <div className="mb-2 font-semibold">Workout duration (minutes)</div>
        {recent.length < 2 ? (
          <p className="py-8 text-center text-sm text-slate-500">Needs at least two workouts.</p>
        ) : (
          <TrendLine
            data={recent.map((s) => ({
              x: s.startedAt,
              y: Math.round((s.durationSec ?? 0) / 60),
              sub: `${s.name} · ${formatDuration(s.durationSec ?? 0)} · rest ${formatDuration(s.totalRestSec)} · ${formatDate(s.startedAt)}`,
            }))}
            unit="min"
          />
        )}
      </Card>
    </div>
  );
}
