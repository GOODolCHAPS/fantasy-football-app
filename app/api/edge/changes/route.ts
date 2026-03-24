import { NextResponse } from 'next/server';
import { computePlayerDeltas, toPlayerSnapshot } from '@/lib/edge/scoring';
import { getSnapshot, setSnapshot } from '@/lib/edge/snapshot-store';
import type { EdgePlayerLike } from '@/lib/edge/types';

interface ChangesRequest {
  namespace?: string;
  players: EdgePlayerLike[];
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ChangesRequest;
    const namespace = body.namespace?.trim() || 'default';
    const players = Array.isArray(body.players) ? body.players : [];
    if (players.length === 0) {
      return NextResponse.json({ changes: [] });
    }

    const previous = await getSnapshot(namespace);
    const { deltas } = computePlayerDeltas(players, previous);

    const nextSnapshot = players.reduce<Record<string, ReturnType<typeof toPlayerSnapshot>>>((acc, p) => {
      acc[p.player_id] = toPlayerSnapshot(p);
      return acc;
    }, {});
    await setSnapshot(namespace, nextSnapshot);

    return NextResponse.json({ changes: deltas.slice(0, 12) });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to compute changes' }, { status: 500 });
  }
}
