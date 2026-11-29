/**
 * Sync scaffolding for a future backend.
 *
 * Every record has `id` (uuid), `updatedAt` and optional `deletedAt` (soft delete),
 * so sync is: push local changes since `lastSyncAt`, pull remote changes since
 * `lastSyncAt`, merge with last-write-wins. A backend only needs to implement
 * the two endpoints behind a `SyncAdapter`.
 */
import { db, SYNC_TABLES, type SyncTable } from '../db/schema';
import { changesSince, mergeRecords } from '../db/repo';
import type { BaseRecord } from '../domain/types';

export type ChangeSet = Record<SyncTable, BaseRecord[]>;

export interface SyncAdapter {
  push(changes: ChangeSet): Promise<void>;
  /** Returns remote changes since `since` and the server's clock for the next sync. */
  pull(since: number): Promise<{ changes: ChangeSet; serverTime: number }>;
}

export async function getLastSyncAt(): Promise<number> {
  return ((await db.meta.get('lastSyncAt'))?.value as number | undefined) ?? 0;
}

export async function syncNow(adapter: SyncAdapter): Promise<void> {
  const since = await getLastSyncAt();
  await adapter.push(await changesSince(since));
  const { changes, serverTime } = await adapter.pull(since);
  for (const name of SYNC_TABLES) if (changes[name]) await mergeRecords(name, changes[name]);
  await db.meta.put({ key: 'lastSyncAt', value: serverTime });
}
