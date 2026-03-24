import { NextResponse } from 'next/server';
import {
  getLeague,
  getLeagueRosters,
  getLeagueUsers,
  getLeagueMatchups,
  getLeagueDrafts,
  getLeagueTradedPicks,
  getLeagueTransactions,
  getAllPlayers,
  getLeagueState,
  buildRosterUserMap,
} from '@/lib/sleeper/api';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const leagueId = searchParams.get('league_id');
  const week = parseInt(searchParams.get('week') ?? '1');

  if (!leagueId) {
    return NextResponse.json({ error: 'league_id required' }, { status: 400 });
  }

  try {
    const [league, rosters, users, matchups, drafts, tradedPicks, state, transactions] =
      await Promise.all([
        getLeague(leagueId),
        getLeagueRosters(leagueId),
        getLeagueUsers(leagueId),
        getLeagueMatchups(leagueId, week).catch(() => []),
        getLeagueDrafts(leagueId).catch(() => []),
        getLeagueTradedPicks(leagueId).catch(() => []),
        getLeagueState(),
        getLeagueTransactions(leagueId, week).catch(() => []),
      ]);

    return NextResponse.json({
      league,
      rosters,
      users,
      matchups,
      drafts,
      tradedPicks,
      transactions,
      currentWeek: state.week,
      state,
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to fetch league data' }, { status: 500 });
  }
}
