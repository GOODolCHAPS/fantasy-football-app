import { promises as fs } from 'node:fs';
import path from 'node:path';

const DATA_DIR = path.join(process.cwd(), '.data');
const DURABLE_FILE = path.join(DATA_DIR, 'edge-durable-store.json');

type DurableDb = Record<string, unknown>;

async function readFileDb(): Promise<DurableDb> {
  try {
    const raw = await fs.readFile(DURABLE_FILE, 'utf-8');
    return JSON.parse(raw) as DurableDb;
  } catch {
    return {};
  }
}

async function writeFileDb(db: DurableDb) {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DURABLE_FILE, JSON.stringify(db), 'utf-8');
}

function redisConfigured() {
  return Boolean(process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN);
}

async function redisGet<T>(key: string): Promise<T | null> {
  const url = `${process.env.UPSTASH_REDIS_REST_URL}/get/${encodeURIComponent(key)}`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}` },
  });
  if (!res.ok) return null;
  const data = (await res.json()) as { result: string | null };
  if (!data.result) return null;
  return JSON.parse(data.result) as T;
}

async function redisSet<T>(key: string, value: T) {
  const url = `${process.env.UPSTASH_REDIS_REST_URL}/set/${encodeURIComponent(key)}`;
  await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.UPSTASH_REDIS_REST_TOKEN}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(value),
  });
}

export async function durableGet<T>(key: string): Promise<T | null> {
  if (redisConfigured()) {
    try {
      return await redisGet<T>(key);
    } catch {
      // fall through to file fallback
    }
  }
  const db = await readFileDb();
  const value = db[key];
  return (value as T | undefined) ?? null;
}

export async function durableSet<T>(key: string, value: T) {
  if (redisConfigured()) {
    try {
      await redisSet<T>(key, value);
      return;
    } catch {
      // fall through to file fallback
    }
  }
  const db = await readFileDb();
  db[key] = value;
  await writeFileDb(db);
}
