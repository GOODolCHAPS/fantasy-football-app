import { durableGet, durableSet } from '@/lib/edge/durable-store';

const AI_MEMORY_KEY = 'ai:memory:v1';

export interface AiMemoryEntry {
  ts: string;
  leagueId?: string;
  user: string;
  assistant: string;
}

export interface AiMemoryStore {
  entries: AiMemoryEntry[];
  profile: {
    riskStyle?: string;
    priorityFocus?: string;
    notes?: string[];
  };
}

async function getStore(): Promise<AiMemoryStore> {
  return (
    (await durableGet<AiMemoryStore>(AI_MEMORY_KEY)) ?? {
      entries: [],
      profile: {
        riskStyle: 'balanced',
        priorityFocus: 'weekly upside with stable floor',
        notes: [],
      },
    }
  );
}

export async function readAiMemory(): Promise<AiMemoryStore> {
  return getStore();
}

export async function appendAiMemory(entry: AiMemoryEntry) {
  const store = await getStore();
  store.entries.push(entry);
  if (store.entries.length > 60) {
    store.entries = store.entries.slice(-60);
  }
  await durableSet(AI_MEMORY_KEY, store);
}

export async function buildRecentMemorySummary() {
  const store = await getStore();
  const recent = store.entries.slice(-8);
  const lines: string[] = [];
  if (store.profile.riskStyle) lines.push(`Risk style: ${store.profile.riskStyle}`);
  if (store.profile.priorityFocus) lines.push(`Priority focus: ${store.profile.priorityFocus}`);
  if (store.profile.notes && store.profile.notes.length > 0) {
    lines.push(`Persistent notes: ${store.profile.notes.join(' | ')}`);
  }
  if (recent.length > 0) {
    lines.push('Recent interactions:');
    recent.forEach((r) => {
      lines.push(`- User asked: ${r.user.slice(0, 180)}`);
      lines.push(`  Assistant advised: ${r.assistant.slice(0, 220)}`);
    });
  }
  return lines.join('\n');
}
