import { NextResponse } from 'next/server';
import { getLeagueState } from '@/lib/sleeper/api';
import { loadAdvancedStats } from '@/lib/edge/advanced-stats';
import { getUdkNamespace } from '@/lib/edge/udk-store';
import { readAiMemory } from '@/lib/ai/memory';

export async function GET() {
  try {
    const state = await getLeagueState();
    const season = Number.parseInt(state.season, 10);
    const [advanced, udk, memory] = await Promise.all([
      loadAdvancedStats(season),
      getUdkNamespace('players-default'),
      readAiMemory(),
    ]);

    const topPlayers = Object.values(advanced.players)
      .filter((p) => p.sleeperTags.length > 0)
      .sort((a, b) => b.volumePg - a.volumePg)
      .slice(0, 6)
      .map((p) => ({
        player: `${p.playerName} (${p.team})`,
        tags: p.sleeperTags.slice(0, 2),
        fpPg: p.fpPg,
      }));

    const topTeams = Object.values(advanced.teams)
      .filter((t) => t.sleeperTags.length > 0)
      .sort((a, b) => b.playsPg - a.playsPg)
      .slice(0, 5)
      .map((t) => ({
        team: t.team,
        tags: t.sleeperTags.slice(0, 2),
      }));

    const freshness = {
      advancedStatsWeeks: `${advanced.recentWeeks[0]}-${advanced.recentWeeks[1]}`,
      udkUpdatedAt: udk?.updatedAt ?? null,
      udkRows: udk?.rowCount ?? 0,
    };

    return NextResponse.json({
      week: state.week,
      season,
      topPlayers,
      topTeams,
      freshness,
      memoryInteractions: memory.entries.length,
      priorities: [
        'Review top sleeper tags and compare against your bench flex options.',
        'Check waiver board for players with volume-based sleeper + strong target share.',
        'Use Start/Sit compare for any decision with less than 8 projected point spread.',
      ],
    });
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to build GM briefing' }, { status: 500 });
  }
}
