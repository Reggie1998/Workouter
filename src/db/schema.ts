import Dexie, { type EntityTable } from 'dexie';
import type { Cycle, Exercise, Session, Settings, WorkoutTemplate } from '../domain/types';

export interface MetaEntry {
  key: string;
  value: unknown;
}

export class WorkoutDB extends Dexie {
  exercises!: EntityTable<Exercise, 'id'>;
  templates!: EntityTable<WorkoutTemplate, 'id'>;
  cycles!: EntityTable<Cycle, 'id'>;
  sessions!: EntityTable<Session, 'id'>;
  settings!: EntityTable<Settings, 'id'>;
  meta!: EntityTable<MetaEntry, 'key'>;

  constructor(name = 'workout-app') {
    super(name);
    this.version(1).stores({
      exercises: 'id, name, updatedAt',
      templates: 'id, name, updatedAt',
      cycles: 'id, updatedAt',
      sessions: 'id, status, startedAt, templateId, updatedAt',
      settings: 'id, updatedAt',
      meta: 'key',
    });
  }
}

/** Tables that hold user data and take part in backup/sync. */
export const SYNC_TABLES = ['exercises', 'templates', 'cycles', 'sessions', 'settings'] as const;
export type SyncTable = (typeof SYNC_TABLES)[number];

export const db = new WorkoutDB();
