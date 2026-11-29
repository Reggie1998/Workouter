import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts';
import { formatShortDate } from '../../domain/time';

// Dark-surface chart tokens (single series → no legend; the title names it).
export const SERIES = '#338ced';
const GRID = '#1e293b';
const AXIS = '#94a3b8';
const SURFACE = '#0f172a';

export interface Point {
  x: number; // timestamp
  y: number;
  /** Optional marker label (e.g. PR) – drawn as a star + shown in tooltip. */
  flag?: string;
  sub?: string;
}

function ChartTooltip({ active, payload, unit }: Partial<TooltipContentProps<number, string>> & { unit?: string }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as Point;
  return (
    <div className="rounded-lg bg-slate-800 px-3 py-2 text-xs shadow-lg ring-1 ring-slate-700">
      <div className="text-slate-400">{formatShortDate(p.x)}</div>
      <div className="text-sm font-semibold text-slate-100">
        {p.y.toLocaleString()} {unit}
      </div>
      {p.sub && <div className="text-slate-400">{p.sub}</div>}
      {p.flag && <div className="text-amber-200">★ {p.flag}</div>}
    </div>
  );
}

const axisProps = {
  stroke: AXIS,
  tick: { fill: AXIS, fontSize: 11 },
  tickLine: false,
  axisLine: { stroke: GRID },
} as const;

export function TrendLine({ data, unit, height = 220 }: { data: Point[]; unit?: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <LineChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: -12 }}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="x" type="number" scale="time" domain={['dataMin', 'dataMax']} tickFormatter={formatShortDate} {...axisProps} minTickGap={24} />
        <YAxis {...axisProps} domain={['auto', 'auto']} width={48} />
        <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ stroke: AXIS, strokeDasharray: '3 3' }} />
        <Line
          type="monotone"
          dataKey="y"
          stroke={SERIES}
          strokeWidth={2}
          isAnimationActive={false}
          dot={(props: { cx?: number; cy?: number; payload?: Point; index?: number }) => {
            const { cx, cy, payload, index } = props;
            if (cx === undefined || cy === undefined) return <g key={index} />;
            if (payload?.flag)
              return (
                <text key={index} x={cx} y={cy + 5} textAnchor="middle" fontSize={16} fill="#fcd34d" stroke={SURFACE} strokeWidth={2} paintOrder="stroke">
                  ★
                </text>
              );
            return <circle key={index} cx={cx} cy={cy} r={4} fill={SERIES} stroke={SURFACE} strokeWidth={2} />;
          }}
          activeDot={{ r: 6, fill: SERIES, stroke: SURFACE, strokeWidth: 2 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

export function WeeklyBars({ data, unit, height = 200 }: { data: Point[]; unit?: string; height?: number }) {
  return (
    <ResponsiveContainer width="100%" height={height}>
      <BarChart data={data} margin={{ top: 12, right: 12, bottom: 0, left: -12 }} barCategoryGap={2}>
        <CartesianGrid stroke={GRID} vertical={false} />
        <XAxis dataKey="x" tickFormatter={formatShortDate} {...axisProps} minTickGap={16} />
        <YAxis {...axisProps} allowDecimals={false} width={48} />
        <Tooltip content={<ChartTooltip unit={unit} />} cursor={{ fill: 'rgba(148,163,184,0.08)' }} />
        <Bar dataKey="y" fill={SERIES} radius={[4, 4, 0, 0]} isAnimationActive={false} maxBarSize={28} />
      </BarChart>
    </ResponsiveContainer>
  );
}
