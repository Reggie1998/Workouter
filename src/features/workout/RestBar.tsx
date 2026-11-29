import { useEffect, useRef } from 'react';
import type { RestPeriod } from '../../domain/types';
import { restRemainingSec } from '../../domain/timer';
import { formatDuration } from '../../domain/time';
import { cx } from '../../ui';
import { beep, vibrate } from './alerts';

const PRESETS = [60, 90, 120, 180];

export function RestBar({
  rest,
  now,
  onStart,
  onAdjust,
  onStop,
}: {
  rest: RestPeriod | undefined;
  now: number;
  onStart: (sec: number) => void;
  onAdjust: (deltaSec: number) => void;
  onStop: () => void;
}) {
  const alerted = useRef<number | null>(null);
  const remaining = rest ? restRemainingSec(rest, now) : 0;

  useEffect(() => {
    if (!rest) return;
    if (remaining <= 0 && alerted.current !== rest.plannedEndAt) {
      alerted.current = rest.plannedEndAt;
      beep();
      vibrate();
    }
  }, [rest, remaining]);

  if (!rest) {
    return (
      <div className="flex items-center gap-2 rounded-2xl bg-slate-900 p-2 ring-1 ring-slate-800">
        <span className="px-2 text-xs uppercase tracking-wide text-slate-400">Rest</span>
        {PRESETS.map((p) => (
          <button key={p} onClick={() => onStart(p)} className="flex-1 rounded-xl bg-slate-800 py-2 text-sm font-medium tabular-nums">
            {formatDuration(p)}
          </button>
        ))}
      </div>
    );
  }

  const total = Math.max(1, Math.round((rest.plannedEndAt - rest.startedAt) / 1000));
  const over = remaining <= 0;
  const pct = over ? 100 : Math.min(100, ((total - remaining) / total) * 100);

  return (
    <div className={cx('relative overflow-hidden rounded-2xl p-3 ring-1', over ? 'bg-amber-500/20 ring-amber-400' : 'bg-slate-900 ring-slate-700')}>
      <div className={cx('absolute inset-y-0 left-0 transition-[width] duration-1000 ease-linear', over ? 'bg-amber-500/10' : 'bg-emerald-500/15')} style={{ width: `${pct}%` }} />
      <div className="relative flex items-center gap-2">
        <div className="flex-1">
          <div className="text-[11px] uppercase tracking-wide text-slate-400">{over ? 'Rest over — go!' : 'Resting'}</div>
          <div className={cx('text-3xl font-bold tabular-nums', over ? 'text-amber-300' : 'text-white')}>
            {over ? '+' + formatDuration(-remaining) : formatDuration(remaining)}
          </div>
        </div>
        <button onClick={() => onAdjust(-15)} className="rounded-xl bg-slate-800 px-3 py-2 text-sm">
          −15
        </button>
        <button onClick={() => onAdjust(15)} className="rounded-xl bg-slate-800 px-3 py-2 text-sm">
          +15
        </button>
        <button onClick={onStop} className="rounded-xl bg-slate-700 px-3 py-2 text-sm font-semibold">
          {over ? 'Done' : 'Skip'}
        </button>
      </div>
    </div>
  );
}
