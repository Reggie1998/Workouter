import { muscleLabel, type MuscleId } from '../../domain/muscles';
import type { MuscleStat, MuscleStatus } from '../../domain/weeklyStats';
import { cx } from '../../ui';

/**
 * Front/back body figure with each muscle coloured by its weekly status.
 * Shapes are drawn for the figure's left half (viewer's left) and mirrored;
 * `center` shapes (abs, lower back) are drawn once.
 */
type Shape = { m: MuscleId; d: string; center?: boolean };

const W = 200;
const H = 420;

// Neutral body outline (left half, mirrored).
const SILHOUETTE =
  'M100,46 L91,46 L90,62 Q70,64 56,70 Q42,76 40,92 Q38,108 41,122 Q42,140 40,152 Q34,170 31,192 Q29,208 30,220 ' +
  'Q26,234 32,240 Q40,244 43,236 Q44,226 44,220 Q50,200 55,178 Q58,164 59,154 Q62,140 62,126 Q64,124 66,124 ' +
  'Q68,150 72,180 Q66,196 66,210 Q62,246 66,278 Q70,296 73,306 Q70,322 72,340 Q74,370 80,392 Q78,404 82,410 ' +
  'L97,410 Q98,400 94,392 Q96,368 95,340 Q96,322 93,306 Q97,290 98,268 Q99,240 100,222 Z';

const FRONT: Shape[] = [
  { m: 'traps', d: 'M90,60 Q74,63 62,68 Q76,71 90,68 Z' },
  { m: 'sideDelts', d: 'M58,70 Q46,74 43,88 Q41,100 45,110 Q49,104 51,96 Q52,82 58,70 Z' },
  { m: 'frontDelts', d: 'M61,70 Q54,82 54,96 Q53,104 49,112 Q57,110 61,102 Q64,90 70,80 Q70,74 66,70 Z' },
  { m: 'chest', d: 'M98,72 L72,74 Q64,82 63,96 Q64,112 74,120 Q88,124 98,118 Z' },
  { m: 'biceps', d: 'M47,116 Q44,128 44,140 Q45,148 50,150 Q57,146 59,134 Q60,122 57,114 Q52,112 47,116 Z' },
  { m: 'forearms', d: 'M42,156 Q36,172 34,192 Q33,206 35,214 L41,214 Q46,198 51,180 Q55,166 55,158 Q48,152 42,156 Z' },
  { m: 'abs', center: true, d: 'M89,124 L111,124 Q113,156 112,186 Q100,196 88,186 Q87,156 89,124 Z' },
  { m: 'obliques', d: 'M86,126 Q76,126 72,132 Q72,156 74,180 Q80,188 86,188 Q85,156 86,126 Z' },
  { m: 'quads', d: 'M69,212 Q64,244 67,274 Q70,292 76,300 L86,300 Q90,284 89,262 Q88,236 85,214 Q78,207 69,212 Z' },
  { m: 'adductors', d: 'M88,214 Q92,236 92,262 Q92,276 90,288 Q98,268 99,240 L99,216 Q94,210 88,214 Z' },
  { m: 'calves', d: 'M75,322 Q70,342 73,364 Q77,382 83,390 L89,390 Q94,368 94,346 Q94,330 90,322 Q82,316 75,322 Z' },
];

const BACK: Shape[] = [
  { m: 'upperBack', d: 'M72,78 Q64,90 65,104 Q68,116 80,118 Q88,116 92,108 Q88,96 84,86 Q78,80 72,78 Z' },
  { m: 'traps', d: 'M100,48 L92,50 Q88,60 82,64 Q70,68 62,70 Q76,76 86,88 Q94,104 100,132 Z' },
  { m: 'sideDelts', d: 'M58,70 Q46,74 43,88 Q41,100 45,110 Q49,104 51,96 Q52,82 58,70 Z' },
  { m: 'rearDelts', d: 'M61,70 Q54,82 54,96 Q53,104 49,112 Q57,110 62,100 Q67,90 72,80 Q68,72 61,70 Z' },
  { m: 'lats', d: 'M65,112 Q64,132 70,152 Q78,172 90,182 Q95,170 96,150 Q96,132 95,122 Q86,122 80,121 Q70,120 65,112 Z' },
  { m: 'lowerBack', center: true, d: 'M88,150 Q92,168 90,192 L110,192 Q108,168 112,150 Q104,140 100,140 Q96,140 88,150 Z' },
  { m: 'triceps', d: 'M46,114 Q42,128 43,142 Q45,150 51,152 Q58,146 60,132 Q60,120 57,112 Q50,110 46,114 Z' },
  { m: 'forearms', d: 'M42,156 Q36,172 34,192 Q33,206 35,214 L41,214 Q46,198 51,180 Q55,166 55,158 Q48,152 42,156 Z' },
  { m: 'glutes', d: 'M99,200 Q84,196 74,204 Q66,216 69,234 Q78,248 92,246 Q99,240 99,226 Z' },
  { m: 'hamstrings', d: 'M70,246 Q66,266 69,286 Q72,298 78,302 L90,302 Q95,284 95,264 Q95,254 93,250 Q82,254 70,246 Z' },
  { m: 'calves', d: 'M74,320 Q68,340 71,362 Q76,380 83,384 Q90,378 92,360 Q95,338 90,320 Q82,314 74,320 Z' },
];

/** Decorative lines (six-pack, spine) drawn on top in the surface colour. */
const FRONT_LINES = 'M89,141 H111 M88,157 H112 M88,173 H112 M100,124 V192';
const BACK_LINES = 'M100,140 V192';

export const STATUS_FILL: Record<MuscleStatus, { fill: string; opacity: number }> = {
  red: { fill: '#f43f5e', opacity: 0.55 },
  yellow: { fill: '#fbbf24', opacity: 0.9 },
  green: { fill: '#10b981', opacity: 0.95 },
};
const STATUS_TEXT: Record<MuscleStatus, string> = { red: 'not trained', yellow: 'some work', green: 'target reached' };

const SURFACE = '#0f172a';
const BODY = '#1e293b';
const MIRROR = `translate(${W},0) scale(-1,1)`;

function Figure({
  shapes,
  lines,
  stats,
  selected,
  onSelect,
  label,
}: {
  shapes: Shape[];
  lines: string;
  stats: Map<MuscleId, MuscleStat>;
  selected?: MuscleId | null;
  onSelect?: (m: MuscleId) => void;
  label: string;
}) {
  const interactive = !!onSelect;
  const render = (s: Shape, i: number, focusable: boolean) => {
    const st = stats.get(s.m);
    const status = st?.status ?? 'red';
    const { fill, opacity } = STATUS_FILL[status];
    const isSel = selected === s.m;
    const name = `${muscleLabel(s.m)}: ${st ? `${fmt(st.score)} of ${fmt(st.target)} this week, ` : ''}${STATUS_TEXT[status]}`;
    return (
      <path
        key={i}
        d={s.d}
        fill={fill}
        fillOpacity={opacity}
        stroke={isSel ? '#ffffff' : SURFACE}
        strokeWidth={isSel ? 2.5 : 1.5}
        strokeLinejoin="round"
        className={cx(interactive && 'cursor-pointer outline-none hover:brightness-125')}
        role={interactive && focusable ? 'button' : undefined}
        tabIndex={interactive && focusable ? 0 : undefined}
        aria-label={interactive && focusable ? name : undefined}
        aria-pressed={interactive && focusable ? isSel : undefined}
        onClick={interactive ? () => onSelect!(s.m) : undefined}
        onKeyDown={interactive ? (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), onSelect!(s.m)) : undefined}
      >
        <title>{name}</title>
      </path>
    );
  };
  const sides = shapes.filter((s) => !s.center);
  const centers = shapes.filter((s) => s.center);
  return (
    <figure className="flex-1">
      <svg viewBox={`0 0 ${W} ${H}`} className="mx-auto block h-[calc(100%-1.25rem)] max-h-[420px] w-full" role="group" aria-label={`${label} view`}>
        {/* Body outline */}
        <ellipse cx={100} cy={28} rx={17} ry={21} fill={BODY} />
        <path d={SILHOUETTE} fill={BODY} />
        <path d={SILHOUETTE} fill={BODY} transform={MIRROR} />
        {/* Muscles */}
        <g>{sides.map((s, i) => render(s, i, true))}</g>
        <g transform={MIRROR}>{sides.map((s, i) => render(s, i, false))}</g>
        <g>{centers.map((s, i) => render(s, i, true))}</g>
        <path d={lines} stroke={SURFACE} strokeWidth={1.5} fill="none" pointerEvents="none" />
      </svg>
      <figcaption className="mt-1 text-center text-[11px] uppercase tracking-wide text-slate-500">{label}</figcaption>
    </figure>
  );
}

const fmt = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(1));

export function BodyMap({
  stats,
  selected,
  onSelect,
  className,
}: {
  stats: MuscleStat[];
  selected?: MuscleId | null;
  onSelect?: (m: MuscleId) => void;
  className?: string;
}) {
  const byId = new Map(stats.map((s) => [s.muscle, s]));
  return (
    <div className={cx('flex gap-2', className)}>
      <Figure shapes={FRONT} lines={FRONT_LINES} stats={byId} selected={selected} onSelect={onSelect} label="Front" />
      <Figure shapes={BACK} lines={BACK_LINES} stats={byId} selected={selected} onSelect={onSelect} label="Back" />
    </div>
  );
}

/** Details for the tapped muscle. */
export function MuscleDetail({ stat }: { stat: MuscleStat | undefined }) {
  if (!stat) return <p className="text-center text-sm text-slate-500">Tap a muscle to see its week.</p>;
  const { fill } = STATUS_FILL[stat.status];
  const pct = Math.min(100, (stat.score / Math.max(stat.target, 0.0001)) * 100);
  return (
    <div className="rounded-xl bg-slate-800/60 p-3">
      <div className="flex items-baseline justify-between">
        <span className="font-semibold">{muscleLabel(stat.muscle)}</span>
        <span className="flex items-center gap-1.5 text-xs text-slate-300">
          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: fill }} />
          {STATUS_TEXT[stat.status]}
        </span>
      </div>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-black/30">
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: fill }} />
      </div>
      <div className="mt-1.5 flex justify-between text-xs text-slate-400">
        <span>
          Trained {fmt(stat.score)}× of {fmt(stat.target)}× target
        </span>
        <span>{fmt(stat.sets)} sets</span>
      </div>
    </div>
  );
}
