import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useActiveCycle, useDoneSessions, useExerciseMap, useExercises, useTemplates } from '../../hooks/useData';
import { create, ensureCycle, save } from '../../db/repo';
import { addPlan, PUSH_PULL_LOWER } from '../../db/plans';
import { getNextCycleIndex, removeFromCycle, reorderCycle, setNextInCycle } from '../../domain/cycle';
import { SortableList, occurrenceKeys } from '../../ui/SortableList';
import type { Cycle, WorkoutTemplate } from '../../domain/types';
import { Button, Card, Empty, MuscleChip, PageHeader, Segmented, Sheet, TextInput, cx } from '../../ui';
import { muscleLabel, type MuscleId } from '../../domain/muscles';

type Tab = 'workouts' | 'cycle' | 'exercises';

export default function PlanPage() {
  const [params, setParams] = useSearchParams();
  const tab = (params.get('tab') as Tab) || 'workouts';
  return (
    <>
      <PageHeader title="Plan" />
      <Segmented
        value={tab}
        onChange={(t) => setParams({ tab: t }, { replace: true })}
        options={[
          { value: 'workouts', label: 'Workouts' },
          { value: 'cycle', label: 'Cycle' },
          { value: 'exercises', label: 'Exercises' },
        ]}
      />
      <div className="mt-4">
        {tab === 'workouts' && <WorkoutsTab />}
        {tab === 'cycle' && <CycleTab />}
        {tab === 'exercises' && <ExercisesTab />}
      </div>
    </>
  );
}

function templateMuscles(t: WorkoutTemplate, exMap: Map<string, { primaryMuscles: MuscleId[] }> | undefined) {
  const set = new Set<MuscleId>();
  for (const it of t.items) exMap?.get(it.exerciseId)?.primaryMuscles.forEach((m) => set.add(m));
  return [...set];
}

function WorkoutsTab() {
  const templates = useTemplates();
  const exMap = useExerciseMap();
  const navigate = useNavigate();
  const newTemplate = async () => {
    const t = await create<WorkoutTemplate>('templates', { name: 'New workout', items: [] });
    navigate(`/plan/template/${t.id}`);
  };
  if (!templates) return null;
  return (
    <div className="space-y-3">
      {templates.length === 0 && <Empty>No workouts yet. Create one, e.g. “Push”, “Pull”, “Legs”.</Empty>}
      {templates.map((t) => (
        <Link key={t.id} to={`/plan/template/${t.id}`} className="block">
          <Card>
            <div className="flex items-baseline justify-between">
              <div className="font-semibold">{t.name}</div>
              <div className="text-xs text-slate-400">
                {t.items.length} exercises · {t.items.reduce((a, i) => a + i.sets, 0)} sets
              </div>
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {templateMuscles(t, exMap).map((m) => (
                <MuscleChip key={m} muscle={m} />
              ))}
            </div>
          </Card>
        </Link>
      ))}
      <Button variant="primary" className="w-full" onClick={newTemplate}>
        + New workout
      </Button>
      <StarterPlanCard />
    </div>
  );
}

function StarterPlanCard() {
  const cycle = useActiveCycle();
  const [added, setAdded] = useState(false);
  const plan = PUSH_PULL_LOWER;
  const add = async () => {
    const hasCycle = (cycle?.templateIds.length ?? 0) > 0;
    const replaceCycle = hasCycle && confirm(`Also replace your cycle with ${plan.templates.map((t) => t.name).join(' → ')}?`);
    await addPlan(plan, { replaceCycle });
    setAdded(true);
  };
  return (
    <Card className="!bg-slate-900/50">
      <div className="text-xs uppercase tracking-wide text-slate-500">Starter plan</div>
      <div className="mt-1 font-semibold">{plan.name}</div>
      <p className="mt-0.5 text-xs text-slate-400">{plan.description}</p>
      <Button className="mt-3 w-full" onClick={add} disabled={added}>
        {added ? 'Added ✓' : `Add ${plan.templates.length} workouts`}
      </Button>
    </Card>
  );
}

function CycleTab() {
  const stored = useActiveCycle();
  const templates = useTemplates();
  const sessions = useDoneSessions();
  const [adding, setAdding] = useState(false);
  // Optimistic copy so a drop doesn't flicker back while the DB write round-trips.
  const [optimistic, setOptimistic] = useState<Cycle | null>(null);
  useEffect(() => {
    if (optimistic && stored && stored.updatedAt >= optimistic.updatedAt) setOptimistic(null);
  }, [stored, optimistic]);
  const cycle = optimistic ?? stored;
  const tMap = useMemo(() => new Map((templates ?? []).map((t) => [t.id, t])), [templates]);
  const nextIdx = cycle && sessions ? getNextCycleIndex(cycle, sessions) : undefined;

  const mutate = async (fn: (c: Cycle) => Cycle) => {
    const base: Cycle = cycle ?? (await ensureCycle());
    const next = { ...fn(base), updatedAt: Date.now() };
    setOptimistic(next);
    await save('cycles', next);
  };

  const ids = cycle?.templateIds ?? [];
  const keys = occurrenceKeys(ids);
  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-400">
        Workouts rotate in this order, not tied to weekdays. Drag <span className="text-slate-200">≡</span> to reorder; tap{' '}
        <span className="text-slate-200">Set next</span> to choose what's up next.
      </p>
      {ids.length === 0 && <Empty>Your cycle is empty. Add workouts in the order you want to rotate them.</Empty>}
      <SortableList
        items={ids}
        keyOf={(_, i) => keys[i]}
        itemLabel={(id) => tMap.get(id)?.name ?? 'workout'}
        onReorder={(from, to) => mutate((c) => reorderCycle(c, from, to))}
        renderItem={(id, i, handle) => (
          <Card className={cx('flex items-center gap-2 !py-2 !pl-2', i === nextIdx && 'ring-emerald-500/60')}>
            {handle}
            <span className="w-5 text-center text-sm font-bold text-slate-500">{i + 1}</span>
            <div className="flex-1">
              <div className="font-medium">{tMap.get(id)?.name ?? 'Deleted workout'}</div>
              {i === nextIdx && <div className="text-xs text-emerald-400">Up next</div>}
            </div>
            {i !== nextIdx && (
              <button className="rounded-lg bg-slate-800 px-2.5 py-1.5 text-xs text-emerald-300" onClick={() => mutate((c) => setNextInCycle(c, i))}>
                Set next
              </button>
            )}
            <button className="px-2 text-rose-400" onClick={() => mutate((c) => removeFromCycle(c, i))} aria-label={`Remove ${tMap.get(id)?.name ?? 'workout'} from cycle`}>
              ✕
            </button>
          </Card>
        )}
      />
      <Button variant="primary" className="w-full" onClick={() => setAdding(true)} disabled={!templates?.length}>
        + Add workout to cycle
      </Button>
      {!templates?.length && <p className="text-center text-xs text-slate-500">Create a workout first.</p>}
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add to cycle">
        <ul className="divide-y divide-slate-800">
          {templates?.map((t) => (
            <li key={t.id}>
              <button
                className="w-full py-3 text-left font-medium"
                onClick={async () => {
                  await mutate((c) => ({ ...c, templateIds: [...c.templateIds, t.id] }));
                  setAdding(false);
                }}
              >
                {t.name}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}

function ExercisesTab() {
  const exercises = useExercises();
  const [q, setQ] = useState('');
  const list = (exercises ?? []).filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase()));
  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <TextInput placeholder="Search exercises…" value={q} onChange={(e) => setQ(e.target.value)} />
        <Link to="/plan/exercise/new">
          <Button variant="primary" className="h-full whitespace-nowrap">
            + New
          </Button>
        </Link>
      </div>
      <ul className="divide-y divide-slate-800 rounded-2xl bg-slate-900 px-4 ring-1 ring-slate-800">
        {list.map((ex) => (
          <li key={ex.id}>
            <Link to={`/plan/exercise/${ex.id}`} className="block py-3">
              <div className="font-medium">{ex.name}</div>
              <div className="text-xs text-slate-400">
                {ex.primaryMuscles.map(muscleLabel).join(', ')}
                {ex.secondaryMuscles.length > 0 && (
                  <span className="text-slate-500"> · {ex.secondaryMuscles.map(muscleLabel).join(', ')}</span>
                )}
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
