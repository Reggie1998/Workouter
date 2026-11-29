import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo } from 'react';
import { db } from '../db/schema';
import {
  alive,
  getActiveCycle,
  getActiveSession,
  getSettings,
  listCycles,
  listDoneSessions,
  listExercises,
  listTemplates,
} from '../db/repo';
import { DEFAULT_SETTINGS, type Exercise, type Settings } from '../domain/types';

export const useExercises = () => useLiveQuery(listExercises, []);
export const useTemplates = () => useLiveQuery(listTemplates, []);
export const useCycles = () => useLiveQuery(listCycles, []);
export const useActiveCycle = () => useLiveQuery(getActiveCycle, []);
export const useDoneSessions = () => useLiveQuery(listDoneSessions, []);
export const useActiveSession = () => useLiveQuery(getActiveSession, []);
export const useSettings = () => useLiveQuery(getSettings, []);

const FALLBACK_SETTINGS: Settings = { ...DEFAULT_SETTINGS, id: 'settings', createdAt: 0, updatedAt: 0 };
/** Settings, or defaults while loading (stable reference). */
export const useSettingsValue = (): Settings => useSettings() ?? FALLBACK_SETTINGS;

export const useSession = (id: string | undefined) =>
  useLiveQuery(async () => (id ? db.sessions.get(id) : undefined), [id]);

export const useTemplate = (id: string | undefined) =>
  useLiveQuery(async () => {
    if (!id) return undefined;
    const t = await db.templates.get(id);
    return alive(t) ? t : null;
  }, [id]);

/** Map of exercise id -> exercise, including soft-deleted ones (history may still reference them). */
export function useExerciseMap(): Map<string, Exercise> | undefined {
  const all = useLiveQuery(() => db.exercises.toArray(), []);
  return useMemo(() => (all ? new Map(all.map((e) => [e.id, e])) : undefined), [all]);
}
