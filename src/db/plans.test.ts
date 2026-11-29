import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './schema';
import { ensureDefaultPlan, PUSH_PULL_LOWER, resolvePlanItems } from './plans';
import { ensureSeeded, seedExercises, seedId } from './seed';
import { create, discardSession, finishSession, getActiveCycle, getActiveSession, listDoneSessions, listTemplates, remove, save, startSession } from './repo';
import { getNextTemplateId } from '../domain/cycle';
import type { Exercise, WorkoutTemplate } from '../domain/types';

beforeEach(async () => {
  await Promise.all(db.tables.map((t) => t.clear()));
});

describe('starter plan', () => {
  it('only references exercises that exist in the library', () => {
    const ids = new Set(seedExercises().map((e) => e.id));
    for (const t of PUSH_PULL_LOWER.templates)
      for (const it of resolvePlanItems(t.items)) for (const id of [it.exerciseId, ...(it.alternatives ?? [])]) expect(ids, id).toContain(id);
  });

  it('is installed once on first launch and becomes the cycle', async () => {
    await ensureSeeded();
    await ensureDefaultPlan();
    await ensureDefaultPlan();
    const templates = await listTemplates();
    expect(templates.map((t) => t.name).sort()).toEqual(['Lower body', 'Pull', 'Push']);
    const cycle = await getActiveCycle();
    const byId = new Map(templates.map((t) => [t.id, t.name]));
    expect(cycle!.templateIds.map((id) => byId.get(id))).toEqual(['Push', 'Pull', 'Lower body']);
  });

  it('is not installed when the user already has workouts', async () => {
    await create<WorkoutTemplate>('templates', { name: 'Mine', items: [] });
    await ensureDefaultPlan();
    expect((await listTemplates()).map((t) => t.name)).toEqual(['Mine']);
  });

  it('Push day: bench warm-up, dips-or-machine swap, triceps rotate between Push days', async () => {
    await ensureSeeded();
    await ensureDefaultPlan();
    const push = (await listTemplates()).find((t) => t.name === 'Push')!;

    const s1 = await startSession({ template: push });
    const bench = s1.exercises[0];
    expect(bench.sets.filter((s) => s.warmup)).toHaveLength(1);
    expect(bench.sets.filter((s) => !s.warmup)).toHaveLength(3);
    expect(s1.exercises[2].options).toEqual([seedId('Dips'), seedId('Machine Chest Press')]);
    expect(s1.exercises[3].exerciseId).toBe(seedId('Triceps Pushdown'));
    for (const e of s1.exercises) e.sets = e.sets.map((x) => ({ ...x, weight: 20, done: true }));
    await finishSession(s1);

    const s2 = await startSession({ template: push });
    expect(s2.exercises[3].exerciseId).toBe(seedId('Dumbbell Overhead Triceps Extension'));
  });

  it('Pull day: pull-ups to failure, forearms 1–3 sets', async () => {
    await ensureSeeded();
    await ensureDefaultPlan();
    const pull = (await listTemplates()).find((t) => t.name === 'Pull')!;
    const s = await startSession({ template: pull });
    expect(s.exercises[0]).toMatchObject({ exerciseId: seedId('Pull-up'), toFailure: true });
    expect(s.exercises[4]).toMatchObject({ exerciseId: seedId('Wrist Curl'), setsMin: 1 });
    expect(s.exercises[4].sets).toHaveLength(3);
  });
});

describe('deleting a test workout', () => {
  it('leaves no trace: weights, cycle position and rotation go back to before', async () => {
    await ensureSeeded();
    await ensureDefaultPlan();
    const push = (await listTemplates()).find((t) => t.name === 'Push')!;
    const cycle = (await getActiveCycle())!;

    const test = await startSession({ template: push, cycleId: cycle.id, cycleIndex: 0 });
    for (const e of test.exercises) e.sets = e.sets.map((x) => ({ ...x, weight: 999, done: true }));
    const finished = await finishSession(test);
    await remove('sessions', finished.id);

    expect(await listDoneSessions()).toEqual([]);
    expect(getNextTemplateId(cycle, await db.sessions.toArray())).toBe(push.id);
    const again = await startSession({ template: push });
    expect(again.exercises[0].sets.every((s) => s.weight !== 999)).toBe(true);
    expect(again.exercises[3].exerciseId).toBe(seedId('Triceps Pushdown'));
  });

  it('discarding mid-workout saves nothing', async () => {
    await ensureSeeded();
    await ensureDefaultPlan();
    const push = (await listTemplates()).find((t) => t.name === 'Push')!;
    await discardSession(await startSession({ template: push }));
    expect(await getActiveSession()).toBeNull();
    expect(await listDoneSessions()).toEqual([]);
  });
});

describe('library upgrades', () => {
  it('adds new seed exercises to existing installs without touching edited or deleted ones', async () => {
    // Simulate a v1 install: some seeds, one edited, one deleted, new ones missing.
    await db.meta.put({ key: 'seeded', value: 1 });
    const bench = seedExercises().find((e) => e.name === 'Bench Press')!;
    const squat = seedExercises().find((e) => e.name === 'Back Squat')!;
    await save<Exercise>('exercises', { ...bench, name: 'My Bench' });
    await save<Exercise>('exercises', { ...squat, deletedAt: 5 });
    await ensureSeeded();
    expect((await db.exercises.get(bench.id))!.name).toBe('My Bench');
    expect((await db.exercises.get(squat.id))!.deletedAt).toBe(5);
    expect(await db.exercises.get(seedId('Cable Lateral Raise'))).toBeDefined();
    expect(await db.exercises.count()).toBe(seedExercises().length);
  });
});
