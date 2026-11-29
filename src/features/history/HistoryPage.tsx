import { Link } from 'react-router';
import { useDoneSessions, useSettingsValue } from '../../hooks/useData';
import { sessionVolume } from '../../domain/progress';
import { formatDate, formatDuration } from '../../domain/time';
import { Card, Empty, PageHeader } from '../../ui';
import type { Session } from '../../domain/types';

function groupByMonth(sessions: Session[]) {
  const groups = new Map<string, Session[]>();
  for (const s of sessions) {
    const key = new Date(s.startedAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    groups.set(key, [...(groups.get(key) ?? []), s]);
  }
  return [...groups];
}

export default function HistoryPage() {
  const sessions = useDoneSessions();
  const { weightUnit } = useSettingsValue();
  if (!sessions) return null;
  return (
    <>
      <PageHeader title="History" />
      {sessions.length === 0 && <Empty>Finished workouts show up here.</Empty>}
      <div className="space-y-5">
        {groupByMonth(sessions).map(([month, list]) => (
          <section key={month}>
            <h2 className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              {month} · {list.length} workouts
            </h2>
            <ul className="space-y-2">
              {list.map((s) => {
                const v = sessionVolume(s);
                return (
                  <li key={s.id}>
                    <Link to={`/history/${s.id}`}>
                      <Card className="!py-3">
                        <div className="flex items-baseline justify-between">
                          <span className="font-medium">{s.name}</span>
                          <span className="tabular-nums text-slate-300">{formatDuration(s.durationSec ?? 0)}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-400">
                          {formatDate(s.startedAt)} · {s.exercises.length} exercises · {v.sets} sets ·{' '}
                          {Math.round(v.volume).toLocaleString()} {weightUnit}
                        </div>
                      </Card>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
