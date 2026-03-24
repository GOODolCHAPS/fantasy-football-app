import { NextResponse } from 'next/server';
import { getUser, getUserLeagues, getLeagueState, getCurrentSeason } from '@/lib/sleeper/api';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const username = searchParams.get('username') ?? 'goodolchaps';

  try {
    const user = await getUser(username);
    const state = await getLeagueState();
    // Use the season from Sleeper state (authoritative source)
    const season = state.season ?? getCurrentSeason();

    // In off-season, also fetch previous season leagues so user sees past data
    let leagues = await getUserLeagues(user.user_id, season).catch(() => [] as Awaited<ReturnType<typeof getUserLeagues>>);

    // If no leagues found for current season, fall back to previous season
    if (leagues.length === 0 && state.previous_season) {
      leagues = await getUserLeagues(user.user_id, state.previous_season).catch(() => []);
    }

    return NextResponse.json({ user, leagues, season, currentWeek: state.week || 1, state });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to fetch user data' }, { status: 500 });
  }
}
