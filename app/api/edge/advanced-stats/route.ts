import { NextResponse } from 'next/server';
import { loadAdvancedStats } from '@/lib/edge/advanced-stats';
import { getLeagueState } from '@/lib/sleeper/api';

export const revalidate = 3600;

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const seasonParam = Number.parseInt(searchParams.get('season') ?? '', 10);
    let season = seasonParam;
    if (!Number.isFinite(season)) {
      const state = await getLeagueState();
      season = Number.parseInt(state.season, 10);
    }
    if (!Number.isFinite(season) || season < 1999) {
      return NextResponse.json({ error: 'Invalid season' }, { status: 400 });
    }

    const data = await loadAdvancedStats(season);
    return NextResponse.json(data, {
      headers: { 'Cache-Control': 's-maxage=3600, stale-while-revalidate=600' },
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to load advanced stats' }, { status: 500 });
  }
}
