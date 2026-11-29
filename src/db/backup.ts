import { db, SYNC_TABLES, type SyncTable } from './schema';
import { mergeRecords } from './repo';
import type { BaseRecord } from '../domain/types';

export interface BackupFile {
  app: 'workout-app';
  version: 1;
  exportedAt: number;
  data: Record<SyncTable, BaseRecord[]>;
}

export async function exportBackup(): Promise<BackupFile> {
  const data = {} as Record<SyncTable, BaseRecord[]>;
  for (const name of SYNC_TABLES) data[name] = await db.table(name).toArray();
  return { app: 'workout-app', version: 1, exportedAt: Date.now(), data };
}

export function downloadJson(obj: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(obj, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Merge a backup into the local DB (newer records win). */
export async function importBackup(json: unknown): Promise<number> {
  const file = json as Partial<BackupFile>;
  if (!file || file.app !== 'workout-app' || typeof file.data !== 'object' || !file.data) {
    throw new Error('Not a workout-app backup file');
  }
  let total = 0;
  for (const name of SYNC_TABLES) {
    const rows = file.data[name];
    if (Array.isArray(rows)) total += await mergeRecords(name, rows);
  }
  return total;
}
