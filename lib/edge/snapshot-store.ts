import type { PlayerSnapshot } from '@/lib/edge/types';
import { durableGet, durableSet } from '@/lib/edge/durable-store';

type SnapshotDatabase = Record<string, Record<string, PlayerSnapshot>>;
const SNAPSHOT_DB_KEY = 'edge:snapshots:v1';

export async function getSnapshot(namespace: string): Promise<Record<string, PlayerSnapshot>> {
  const db = (await durableGet<SnapshotDatabase>(SNAPSHOT_DB_KEY)) ?? {};
  return db[namespace] ?? {};
}

export async function setSnapshot(namespace: string, snapshot: Record<string, PlayerSnapshot>) {
  const db = (await durableGet<SnapshotDatabase>(SNAPSHOT_DB_KEY)) ?? {};
  db[namespace] = snapshot;
  await durableSet(SNAPSHOT_DB_KEY, db);
}
