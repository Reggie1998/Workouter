import { isWorkingSet, type Exercise, type Session, type WeekStart } from './types';
import { MUSCLE_IDS, type MuscleId } from './muscles';
import { weekRange } from './time';
import { muscleStats, type WeightSettings } from './weeklyStats';

/** Epley estimated one-rep max. */
export function e1rm(weight: number, reps: number): number {
  if (reps <= 0 || weight <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function doneSessionsAsc(sessions: Session[]): Session[] {
  return sessions.filter((s) => s.status === 'done' && !s.deletedAt).sort((a, b) => a.startedAt - b.startedAt);
}

function doneSetsFor(session: Session, exerciseId: string) {
  return session.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets.filter(isWorkingSet));
}

export interface ExerciseSessionPoint {
  sessionId: string;
  date: number;
  topWeight: number;
  topWeightReps: number;
  bestE1rm: number;
  volume: number;
  sets: number;
  totalReps: number;
  isE1rmPr: boolean;
  isWeightPr: boolean;
}

/** One data point per completed session in which the exercise was done, oldest first. */
export function exerciseHistory(exerciseId: string, sessions: Session[]): ExerciseSessionPoint[] {
  const points: ExerciseSessionPoint[] = [];
  let bestE = 0;
  let bestW = 0;
  for (const s of doneSessionsAsc(sessions)) {
    const sets = doneSetsFor(s, exerciseId);
    if (sets.length === 0) continue;
    let topWeight = 0;
    let topWeightReps = 0;
    let best = 0;
    let volume = 0;
    let totalReps = 0;
    for (const set of sets) {
      if (set.weight > topWeight || (set.weight === topWeight && set.reps > topWeightReps)) {
        topWeight = set.weight;
        topWeightReps = set.reps;
      }
      best = Math.max(best, e1rm(set.weight, set.reps));
      volume += set.weight * set.reps;
      totalReps += set.reps;
    }
    const first = points.length === 0;
    points.push({
      sessionId: s.id,
      date: s.startedAt,
      topWeight,
      topWeightReps,
      bestE1rm: round1(best),
      volume,
      sets: sets.length,
      totalReps,
      isE1rmPr: !first && best > bestE,
      isWeightPr: !first && topWeight > bestW,
    });
    bestE = Math.max(bestE, best);
    bestW = Math.max(bestW, topWeight);
  }
  return points;
}

export interface SessionPr {
  exerciseId: string;
  kind: 'weight' | 'e1rm';
  value: number;
  previous: number;
}

/** PRs achieved in `session` compared with all earlier completed sessions. */
export function sessionPrs(session: Session, allSessions: Session[]): SessionPr[] {
  const earlier = allSessions.filter(
    (s) => s.id !== session.id && s.status === 'done' && !s.deletedAt && s.startedAt < session.startedAt,
  );
  const prs: SessionPr[] = [];
  const ids = [...new Set(session.exercises.map((e) => e.exerciseId))];
  for (const id of ids) {
    const prevSets = earlier.flatMap((s) => doneSetsFor(s, id));
    const curSets = doneSetsFor(session, id);
    if (prevSets.length === 0 || curSets.length === 0) continue; // first time is not a PR
    const prevW = Math.max(...prevSets.map((x) => x.weight));
    const curW = Math.max(...curSets.map((x) => x.weight));
    const prevE = Math.max(...prevSets.map((x) => e1rm(x.weight, x.reps)));
    const curE = Math.max(...curSets.map((x) => e1rm(x.weight, x.reps)));
    if (curW > prevW) prs.push({ exerciseId: id, kind: 'weight', value: curW, previous: prevW });
    else if (curE > prevE) prs.push({ exerciseId: id, kind: 'e1rm', value: round1(curE), previous: round1(prevE) });
  }
  return prs;
}

export function sessionVolume(session: Session): { sets: number; reps: number; volume: number } {
  let sets = 0;
  let reps = 0;
  let volume = 0;
  for (const e of session.exercises)
    for (const s of e.sets)
      if (isWorkingSet(s)) {
        sets++;
        reps += s.reps;
        volume += s.reps * s.weight;
      }
  return { sets, reps, volume };
}

/** Most recent completed sets for an exercise — used to pre-fill a new workout. */
export function lastPerformance(exerciseId: string, sessions: Session[], excludeSessionId?: string) {
  const ordered = doneSessionsAsc(sessions).reverse();
  for (const s of ordered) {
    if (s.id === excludeSessionId) continue;
    const sets = doneSetsFor(s, exerciseId);
    if (sets.length) return { date: s.startedAt, sets };
  }
  return undefined;
}

export interface WeeklyMusclePoint {
  weekStart: number;
  sets: Record<MuscleId, number>;
  score: Record<MuscleId, number>;
}

/** Weighted sets & score per muscle for each of the last `weeks` weeks (oldest first). */
export function weeklyMuscleSeries(
  sessions: Session[],
  exercises: Exercise[],
  settings: WeightSettings,
  weekStart: WeekStart,
  weeks: number,
  now: number,
): WeeklyMusclePoint[] {
  const exMap = new Map(exercises.map((e) => [e.id, e]));
  const out: WeeklyMusclePoint[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const r = weekRange(now, weekStart, -i);
    const stats = muscleStats(sessions, exMap, settings, r);
    const sets = Object.fromEntries(MUSCLE_IDS.map((m) => [m, 0])) as Record<MuscleId, number>;
    const score = { ...sets };
    for (const st of stats) {
      sets[st.muscle] = st.sets;
      score[st.muscle] = st.score;
    }
    out.push({ weekStart: r.start, sets, score });
  }
  return out;
}

export interface WeeklySessionPoint {
  weekStart: number;
  sessions: number;
  totalSec: number;
}

export function weeklySessionSeries(sessions: Session[], weekStart: WeekStart, weeks: number, now: number) {
  const out: WeeklySessionPoint[] = [];
  const done = sessions.filter((s) => s.status === 'done' && !s.deletedAt);
  for (let i = weeks - 1; i >= 0; i--) {
    const r = weekRange(now, weekStart, -i);
    const inWeek = done.filter((s) => s.startedAt >= r.start && s.startedAt < r.end);
    out.push({
      weekStart: r.start,
      sessions: inWeek.length,
      totalSec: inWeek.reduce((a, s) => a + (s.durationSec ?? 0), 0),
    });
  }
  return out;
}
