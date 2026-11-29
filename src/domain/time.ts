import type { WeekStart } from './types';

export interface Range {
  start: number; // inclusive
  end: number; // exclusive
}

/** Local-time week containing `ts`, shifted by `offsetWeeks`. */
export function weekRange(ts: number, weekStart: WeekStart, offsetWeeks = 0): Range {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = Sunday
  const startDay = weekStart === 'monday' ? 1 : 0;
  const diff = (day - startDay + 7) % 7;
  d.setDate(d.getDate() - diff + offsetWeeks * 7);
  const start = d.getTime();
  const e = new Date(start);
  e.setDate(e.getDate() + 7);
  return { start, end: e.getTime() };
}

export function inRange(ts: number, r: Range): boolean {
  return ts >= r.start && ts < r.end;
}

export function formatDuration(totalSec: number): string {
  const neg = totalSec < 0;
  const s = Math.abs(Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  const ss = String(sec).padStart(2, '0');
  return (neg ? '-' : '') + (h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`);
}

export function formatDurationShort(totalSec: number): string {
  const m = Math.round(totalSec / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

export function formatDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' });
}

export function formatShortDate(ts: number): string {
  return new Date(ts).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export function formatWeekLabel(r: Range): string {
  return `${formatShortDate(r.start)} – ${formatShortDate(r.end - 1)}`;
}
