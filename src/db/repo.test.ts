import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './schema';
import { create, finishSession, getActiveSession, listDoneSessions, listExercises, mergeRecords, remove, startSession } from './repo';
import { ensureSeeded, seedExercises } from './seed';
import { exportBackup, importBackup } from './backup';
import type { Exercise, WorkoutTemplate } from '../domain/types';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('repo', () => {
  it('seeds the exercise library once, with stable ids', async () => {
    await ensureSeeded();
    await ensureSeeded();
    const list = await listExercises();
    expect(list.length).toBe(seedExercises().length);
    expect(list.find((e) => e.name === 'Bench Press')?.id).toBe('seed-bench-press');
  });

  it('soft deletes so the deletion can sync', async () => {
    const e = await create<Exercise>('exercises', { name: 'X', primaryMuscles: ['chest'], secondaryMuscles: [], defaultRestSec: 60 });
    await remove('exercises', e.id);
    expect(await listExercises()).toEqual([]);
    const raw = await db.exercises.get(e.id);
    expect(raw?.deletedAt).toBeTypeOf('number');
    expect(raw!.updatedAt).toBeGreaterThanOrEqual(e.updatedAt);
  });

  it('starts a session from a template (pre-filled with last performance) and finishes it', async () => {
    const t = await create<WorkoutTemplate>('templates', {
      name: 'Push',
      items: [{ exerciseId: 'bench', sets: 3, repsMin: 8, repsMax: 10, restSec: 120, targetWeight: 50 }],
    });
    const s1 = await startSession({ template: t });
    expect(s1.exercises[0].sets).toHaveLength(3);
    expect(s1.exercises[0].sets[0]).toMatchObject({ weight: 50, reps: 10, done: false });
    // only one active session at a time
    expect((await startSession({ template: t })).id).toBe(s1.id);

    s1.exercises[0].sets = s1.exercises[0].sets.map((x) => ({ ...x, weight: 60, reps: 9, done: true }));
    s1.rests = [{ startedAt: Date.now() - 5000, plannedEndAt: Date.now() + 60_000 }];
    const done = await finishSession(s1);
    expect(done.status).toBe('done');
    expect(done.durationSec).toBeTypeOf('number');
    expect(done.totalRestSec).toBeGreaterThanOrEqual(5);
    expect(done.rests[0].endedAt).toBeDefined();
    expect(await getActiveSession()).toBeNull();

    const s2 = await startSession({ template: t });
    expect(s2.exercises[0].sets[0]).toMatchObject({ weight: 60, reps: 9 });
  });

  it('merges records last-write-wins and round-trips a backup', async () => {
    const e = await create<Exercise>('exercises', { name: 'Old', primaryMuscles: ['chest'], secondaryMuscles: [], defaultRestSec: 60 });
    expect(await mergeRecords('exercises', [{ ...e, name: 'Stale', updatedAt: e.updatedAt - 1 } as Exercise])).toBe(0);
    expect(await mergeRecords('exercises', [{ ...e, name: 'New', updatedAt: e.updatedAt + 1 } as Exercise])).toBe(1);
    expect((await db.exercises.get(e.id))?.name).toBe('New');

    const t = await create<WorkoutTemplate>('templates', { name: 'T', items: [] });
    const s = await startSession({ template: t });
    await finishSession(s);
    const backup = JSON.parse(JSON.stringify(await exportBackup()));
    await Promise.all(db.tables.map((tb) => tb.clear()));
    expect(await listDoneSessions()).toEqual([]);
    await importBackup(backup);
    expect(await listDoneSessions()).toHaveLength(1);
    await expect(importBackup({ foo: 1 })).rejects.toThrow();
  });
});
