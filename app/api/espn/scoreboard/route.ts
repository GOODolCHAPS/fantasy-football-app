import { NextResponse } from 'next/server';
import { getNFLScoreboard } from '@/lib/espn/api';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const week = searchParams.get('week');

  try {
    const games = await getNFLScoreboard(week ? parseInt(week) : undefined);
    return NextResponse.json(games);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to fetch scoreboard' }, { status: 500 });
  }
}
