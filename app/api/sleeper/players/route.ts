import { NextResponse } from 'next/server';
import { getAllPlayers, getTrendingPlayers } from '@/lib/sleeper/api';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const type = searchParams.get('type') ?? 'all';

  try {
    if (type === 'trending') {
      const direction = (searchParams.get('direction') ?? 'add') as 'add' | 'drop';
      const data = await getTrendingPlayers('nfl', direction, 24, 25);
      return NextResponse.json(data);
    }

    const players = await getAllPlayers('nfl');

    // Filter rookies if requested
    if (type === 'rookies') {
      const rookies = Object.values(players).filter(
        (p) => p.years_exp === 0 && p.active && ['QB','RB','WR','TE','K'].includes(p.position)
      );
      return NextResponse.json(rookies);
    }

    // Filter by position
    const position = searchParams.get('position');
    if (position) {
      const filtered = Object.values(players).filter((p) => p.position === position && p.active);
      return NextResponse.json(filtered);
    }

    // Return just the map (large!)
    return NextResponse.json(players);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to fetch players' }, { status: 500 });
  }
}
