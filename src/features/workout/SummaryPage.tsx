import { useMemo } from 'react';
import { Link, useParams } from 'react-router';
import { useDoneSessions, useExerciseMap, useSession, useSettingsValue } from '../../hooks/useData';
import { sessionPrs, sessionVolume } from '../../domain/progress';
import { sessionMuscleContribution } from '../../domain/weeklyStats';
import { formatDuration } from '../../domain/time';
import { muscleLabel, MUSCLE_IDS } from '../../domain/muscles';
import { Button, Card, PageHeader } from '../../ui';

export default function SummaryPage() {
  const { id } = useParams();
  const session = useSession(id);
  const all = useDoneSessions();
  const exMap = useExerciseMap();
  const settings = useSettingsValue();

  const prs = useMemo(() => (session && all ? sessionPrs(session, all) : []), [session, all]);
  const muscles = useMemo(() => {
    if (!session || !exMap) return [];
    const { score } = sessionMuscleContribution(session, exMap, settings);
    return MUSCLE_IDS.filter((m) => score.has(m)).map((m) => ({ m, w: score.get(m)! })).sort((a, b) => b.w - a.w);
  }, [session, exMap, settings]);

  if (!session) return null;
  const vol = sessionVolume(session);
  const unit = settings.weightUnit;

  return (
    <>
      <PageHeader title="Workout complete 🎉" />
      <Card className="mb-3 text-center">
        <div className="text-sm text-slate-400">{session.name}</div>
        <div className="my-1 text-5xl font-bold tabular-nums text-emerald-400">{formatDuration(session.durationSec ?? 0)}</div>
        <div className="text-sm text-slate-400">total time · {formatDuration(session.totalRestSec)} resting</div>
      </Card>
      <div className="mb-3 grid grid-cols-3 gap-2 text-center">
        <Card className="!p-3">
          <div className="text-xl font-semibold">{vol.sets}</div>
          <div className="text-[11px] uppercase text-slate-500">sets</div>
        </Card>
        <Card className="!p-3">
          <div className="text-xl font-semibold">{vol.reps}</div>
          <div className="text-[11px] uppercase text-slate-500">reps</div>
        </Card>
        <Card className="!p-3">
          <div className="text-xl font-semibold">{Math.round(vol.volume).toLocaleString()}</div>
          <div className="text-[11px] uppercase text-slate-500">{unit} volume</div>
        </Card>
      </div>

      {prs.length > 0 && (
        <Card className="mb-3">
          <div className="mb-2 font-semibold">🏆 Personal records</div>
          <ul className="space-y-1 text-sm">
            {prs.map((p) => (
              <li key={p.exerciseId} className="flex justify-between">
                <span>{exMap?.get(p.exerciseId)?.name}</span>
                <span className="text-emerald-300">
                  {p.kind === 'weight' ? 'Top weight' : 'Est. 1RM'} {p.value} {unit}
                  <span className="text-slate-500"> (was {p.previous})</span>
                </span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Card className="mb-4">
        <div className="mb-2 font-semibold">Muscles trained</div>
        <div className="flex flex-wrap gap-1.5">
          {muscles.map(({ m, w }) => (
            <span key={m} className={w >= 1 ? 'rounded-full bg-sky-500/20 px-2.5 py-1 text-xs text-sky-200' : 'rounded-full bg-slate-800 px-2.5 py-1 text-xs text-slate-400'}>
              {muscleLabel(m)} {w >= 1 ? '' : `×${w}`}
            </span>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-2 gap-2">
        <Link to="/week">
          <Button className="w-full">See week</Button>
        </Link>
        <Link to="/">
          <Button variant="primary" className="w-full">
            Done
          </Button>
        </Link>
      </div>
    </>
  );
}
