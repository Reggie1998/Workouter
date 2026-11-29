import type { RestPeriod, Session } from './types';

/** Seconds elapsed since the session started (or its total, if finished). */
export function sessionElapsedSec(session: Pick<Session, 'startedAt' | 'endedAt'>, now: number): number {
  const end = session.endedAt ?? now;
  return Math.max(0, Math.floor((end - session.startedAt) / 1000));
}

export function activeRest(session: Pick<Session, 'rests'>): RestPeriod | undefined {
  const last = session.rests[session.rests.length - 1];
  return last && last.endedAt === undefined ? last : undefined;
}

/** Remaining seconds in a rest countdown (negative = overtime). */
export function restRemainingSec(rest: RestPeriod, now: number): number {
  return Math.ceil((rest.plannedEndAt - now) / 1000);
}

/** Actual length of a rest period. Running rests count up to `now`. */
export function restLengthSec(rest: RestPeriod, now: number): number {
  const end = rest.endedAt ?? now;
  return Math.max(0, Math.round((end - rest.startedAt) / 1000));
}

export function totalRestSec(rests: RestPeriod[], now: number): number {
  return rests.reduce((sum, r) => sum + restLengthSec(r, now), 0);
}

/** Close any running rest at `now` and return a new rests array. */
export function closeRests(rests: RestPeriod[], now: number): RestPeriod[] {
  return rests.map((r) => (r.endedAt === undefined ? { ...r, endedAt: now } : r));
}
