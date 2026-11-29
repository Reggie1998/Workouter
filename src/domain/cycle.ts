import type { Cycle, Session } from './types';

/** Index in the cycle that comes next, or undefined for an empty cycle. */
export function getNextCycleIndex(cycle: Cycle, sessions: Session[]): number | undefined {
  const ids = cycle.templateIds;
  if (ids.length === 0) return undefined;
  const last = sessions
    .filter((s) => s.status === 'done' && !s.deletedAt && s.templateId && ids.includes(s.templateId))
    .sort((a, b) => b.startedAt - a.startedAt)[0];

  // A manual "set as next" wins until a workout is finished after it was set.
  if (cycle.nextIndex !== undefined && cycle.nextIndex < ids.length) {
    const lastFinished = last ? (last.endedAt ?? last.startedAt) : -Infinity;
    if (lastFinished <= (cycle.nextSetAt ?? 0)) return cycle.nextIndex;
  }

  if (!last) return 0;
  // Prefer the stored position (handles cycles that repeat a template, e.g. A B A C).
  let idx =
    last.cycleId === cycle.id && last.cycleIndex !== undefined && ids[last.cycleIndex] === last.templateId
      ? last.cycleIndex
      : ids.indexOf(last.templateId!);
  if (idx < 0) idx = -1;
  return (idx + 1) % ids.length;
}

/**
 * Next template in the cycle: the one after the template of the most recent
 * completed session from this cycle. Workouts are not tied to weekdays — it's a pure rotation.
 */
export function getNextTemplateId(cycle: Cycle, sessions: Session[]): string | undefined {
  const i = getNextCycleIndex(cycle, sessions);
  return i === undefined ? undefined : cycle.templateIds[i];
}

/** Move an array element from one position to another (drag-and-drop semantics). */
export function moveItem<T>(arr: T[], from: number, to: number): T[] {
  const out = [...arr];
  if (from < 0 || from >= out.length || to < 0 || to >= out.length || from === to) return out;
  const [x] = out.splice(from, 1);
  out.splice(to, 0, x);
  return out;
}

/** Where index `i` ends up after moving `from` → `to`. */
export function movedIndex(i: number, from: number, to: number): number {
  return moveItem(
    Array.from({ length: Math.max(i, from, to) + 1 }, (_, k) => k),
    from,
    to,
  ).indexOf(i);
}

/** Reorder the cycle; a manual "up next" keeps pointing at the same workout. */
export function reorderCycle(cycle: Cycle, from: number, to: number): Cycle {
  return {
    ...cycle,
    templateIds: moveItem(cycle.templateIds, from, to),
    nextIndex: cycle.nextIndex === undefined ? undefined : movedIndex(cycle.nextIndex, from, to),
  };
}

export function removeFromCycle(cycle: Cycle, index: number): Cycle {
  const n = cycle.nextIndex;
  return {
    ...cycle,
    templateIds: cycle.templateIds.filter((_, k) => k !== index),
    nextIndex: n === undefined || n === index ? undefined : n > index ? n - 1 : n,
  };
}

/** Make the workout at `index` the next one, regardless of what was done last. */
export function setNextInCycle(cycle: Cycle, index: number, now = Date.now()): Cycle {
  return { ...cycle, nextIndex: index, nextSetAt: now };
}
