import { muscleLabel, musclesInRegion, REGIONS, type MuscleId } from '../../domain/muscles';
import type { MuscleStat } from '../../domain/weeklyStats';
import { cx, statusClasses, statusDot } from '../../ui';

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function MuscleGrid({ stats }: { stats: MuscleStat[] }) {
  const byId = new Map<MuscleId, MuscleStat>(stats.map((s) => [s.muscle, s]));
  return (
    <div className="space-y-4">
      {REGIONS.map((r) => (
        <div key={r}>
          <div className="mb-1.5 text-xs font-medium uppercase tracking-wide text-slate-500">{r}</div>
          <div className="grid grid-cols-2 gap-2">
            {musclesInRegion(r).map((m) => {
              const s = byId.get(m.id) ?? { muscle: m.id, score: 0, sets: 0, target: 1, status: 'red' as const };
              const pct = Math.min(100, (s.score / Math.max(s.target, 0.0001)) * 100);
              return (
                <div key={m.id} className={cx('rounded-xl p-2.5 ring-1', statusClasses[s.status])}>
                  <div className="flex items-baseline justify-between gap-1">
                    <span className="truncate text-sm font-semibold">{m.label}</span>
                    <span className="text-xs tabular-nums opacity-80">
                      {fmt(s.score)}/{fmt(s.target)}×
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-black/30">
                    <div className={cx('h-full rounded-full', statusDot[s.status])} style={{ width: `${pct}%` }} />
                  </div>
                  <div className="mt-1 text-[11px] opacity-70">{fmt(s.sets)} sets</div>
                </div>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Compact one-line strip of status dots (used on Home). */
export function MuscleStrip({ stats }: { stats: MuscleStat[] }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {stats.map((s) => (
        <span key={s.muscle} className={cx('rounded-full px-2 py-0.5 text-[11px] ring-1', statusClasses[s.status])}>
          {muscleLabel(s.muscle)}
        </span>
      ))}
    </div>
  );
}

export function Legend() {
  return (
    <div className="flex flex-wrap gap-3 text-xs text-slate-400">
      <span className="flex items-center gap-1.5">
        <span className={cx('h-2.5 w-2.5 rounded-full', statusDot.red)} /> Not trained
      </span>
      <span className="flex items-center gap-1.5">
        <span className={cx('h-2.5 w-2.5 rounded-full', statusDot.yellow)} /> Some work
      </span>
      <span className="flex items-center gap-1.5">
        <span className={cx('h-2.5 w-2.5 rounded-full', statusDot.green)} /> Target reached
      </span>
    </div>
  );
}
