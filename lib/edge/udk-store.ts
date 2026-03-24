import type { UdkRow } from '@/lib/edge/udk';
import { durableGet, durableSet } from '@/lib/edge/durable-store';

const UDK_DB_KEY = 'edge:udk:v1';

interface UdkNamespaceData {
  updatedAt: string;
  rowCount: number;
  headers: string[];
  rows: UdkRow[];
}

type UdkDatabase = Record<string, UdkNamespaceData>;

export async function getUdkNamespace(namespace: string): Promise<UdkNamespaceData | null> {
  const db = (await durableGet<UdkDatabase>(UDK_DB_KEY)) ?? {};
  return db[namespace] ?? null;
}

export async function setUdkNamespace(namespace: string, data: UdkNamespaceData) {
  const db = (await durableGet<UdkDatabase>(UDK_DB_KEY)) ?? {};
  db[namespace] = data;
  await durableSet(UDK_DB_KEY, db);
}
