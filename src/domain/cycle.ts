import type { Cycle, Session } from './types';

/** Index in the cycle that comes next, or undefined for an empty cycle. */
export function getNextCycleIndex(cycle: Cycle, sessions: Session[]): number | undefined {
  const ids = cycle.templateIds;
  if (ids.length === 0) return undefined;
  const last = sessions
    .filter((s) => s.status === 'done' && !s.deletedAt && s.templateId && ids.includes(s.templateId))
    .sort((a, b) => b.startedAt - a.startedAt)[0];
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
