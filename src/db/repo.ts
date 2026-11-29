import { db, SYNC_TABLES, type SyncTable } from './schema';
import {
  DEFAULT_SETTINGS,
  type BaseRecord,
  type Cycle,
  type Exercise,
  type Session,
  type Settings,
  type WorkoutTemplate,
} from '../domain/types';
import { closeRests, totalRestSec } from '../domain/timer';
import { lastPerformance } from '../domain/progress';

export const SETTINGS_ID = 'settings';

export function newId(): string {
  return crypto.randomUUID();
}

type New<T extends BaseRecord> = Omit<T, keyof BaseRecord> & Partial<Pick<BaseRecord, 'id'>>;

function table(name: SyncTable) {
  return db.table<BaseRecord, string>(name);
}

export async function create<T extends BaseRecord>(name: SyncTable, data: New<T>): Promise<T> {
  const now = Date.now();
  const rec = { ...data, id: data.id ?? newId(), createdAt: now, updatedAt: now } as unknown as T;
  await table(name).put(rec);
  return rec;
}

/** Overwrite a record, bumping `updatedAt`. */
export async function save<T extends BaseRecord>(name: SyncTable, rec: T): Promise<T> {
  const next = { ...rec, updatedAt: Date.now() };
  await table(name).put(next);
  return next;
}

export async function update<T extends BaseRecord>(name: SyncTable, id: string, patch: Partial<T>): Promise<void> {
  await table(name).update(id, { ...patch, updatedAt: Date.now() } as Partial<BaseRecord>);
}

/** Soft delete so the deletion can be synced later. */
export async function remove(name: SyncTable, id: string): Promise<void> {
  const now = Date.now();
  await table(name).update(id, { deletedAt: now, updatedAt: now });
}

export const alive = <T extends BaseRecord>(r: T | undefined): r is T => !!r && !r.deletedAt;

// ---------- queries ----------

export async function listExercises(): Promise<Exercise[]> {
  return (await db.exercises.orderBy('name').toArray()).filter(alive);
}
export async function listTemplates(): Promise<WorkoutTemplate[]> {
  return (await db.templates.orderBy('name').toArray()).filter(alive);
}
export async function listCycles(): Promise<Cycle[]> {
  return (await db.cycles.toArray()).filter(alive);
}
export async function listDoneSessions(): Promise<Session[]> {
  return (await db.sessions.where('status').equals('done').toArray())
    .filter(alive)
    .sort((a, b) => b.startedAt - a.startedAt);
}
/** `null` (not undefined) when none, so useLiveQuery can tell "none" from "loading". */
export async function getActiveSession(): Promise<Session | null> {
  return (await db.sessions.where('status').equals('active').toArray()).filter(alive)[0] ?? null;
}
export async function getActiveCycle(): Promise<Cycle | null> {
  const cycles = await listCycles();
  return cycles.find((c) => c.active) ?? cycles[0] ?? null;
}

/** The single cycle the app uses; created on demand. */
export async function ensureCycle(): Promise<Cycle> {
  return (await getActiveCycle()) ?? create<Cycle>('cycles', { name: 'My cycle', templateIds: [], active: true });
}

export async function getSettings(): Promise<Settings> {
  const s = await db.settings.get(SETTINGS_ID);
  if (s) return { ...DEFAULT_SETTINGS, ...s };
  return { ...DEFAULT_SETTINGS, id: SETTINGS_ID, createdAt: 0, updatedAt: 0 };
}

export async function saveSettings(patch: Partial<Settings>): Promise<void> {
  const cur = await getSettings();
  await save('settings', { ...cur, ...patch, id: SETTINGS_ID, createdAt: cur.createdAt || Date.now() });
}

// ---------- sessions ----------

export async function startSession(opts: {
  template?: WorkoutTemplate;
  cycleId?: string;
  cycleIndex?: number;
  name?: string;
}) {
  const existing = await getActiveSession();
  if (existing) return existing;
  const { template } = opts;
  const done = template ? await listDoneSessions() : [];
  const exercises = (template?.items ?? []).map((item) => {
    // Pre-fill with last performance if available, else template targets.
    const last = lastPerformance(item.exerciseId, done);
    return {
      exerciseId: item.exerciseId,
      restSec: item.restSec,
      repsMin: item.repsMin,
      repsMax: item.repsMax,
      sets: Array.from({ length: item.sets }, (_, i) => {
        const prev = last?.sets[Math.min(i, last.sets.length - 1)];
        return {
          reps: prev?.reps ?? item.repsMax,
          weight: prev?.weight ?? item.targetWeight ?? 0,
          done: false,
        };
      }),
    };
  });
  return create<Session>('sessions', {
    name: opts.name ?? template?.name ?? 'Free workout',
    templateId: template?.id,
    cycleId: opts.cycleId,
    cycleIndex: opts.cycleIndex,
    startedAt: Date.now(),
    totalRestSec: 0,
    status: 'active',
    exercises,
    rests: [],
  });
}

export async function finishSession(session: Session): Promise<Session> {
  const now = Date.now();
  const rests = closeRests(session.rests, now);
  return save('sessions', {
    ...session,
    rests,
    status: 'done',
    endedAt: now,
    durationSec: Math.round((now - session.startedAt) / 1000),
    totalRestSec: totalRestSec(rests, now),
  });
}

export async function discardSession(session: Session): Promise<void> {
  await save('sessions', { ...session, status: 'discarded', deletedAt: Date.now() });
}

// ---------- merge (used by backup import and future sync) ----------

/** Last-write-wins merge of incoming records into a table. Returns number of records written. */
export async function mergeRecords(name: SyncTable, incoming: BaseRecord[]): Promise<number> {
  const t = table(name);
  let written = 0;
  await db.transaction('rw', t, async () => {
    for (const rec of incoming) {
      if (!rec || typeof rec.id !== 'string') continue;
      const cur = await t.get(rec.id);
      if (!cur || (rec.updatedAt ?? 0) > (cur.updatedAt ?? 0)) {
        await t.put(rec);
        written++;
      }
    }
  });
  return written;
}

export async function changesSince(since: number): Promise<Record<SyncTable, BaseRecord[]>> {
  const out = {} as Record<SyncTable, BaseRecord[]>;
  for (const name of SYNC_TABLES) out[name] = await table(name).where('updatedAt').above(since).toArray();
  return out;
}
