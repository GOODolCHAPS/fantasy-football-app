import type { EdgePlayerLike, FitProfile, PlayerDelta, PlayerSnapshot } from '@/lib/edge/types';

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function getPlayerEdgeSignals(player: EdgePlayerLike, trendingCount?: number) {
  const injuryPenalty = player.injury_status ? 18 : 0;
  const statusPenalty = player.status && player.status !== 'Active' ? 12 : 0;
  const inactivePenalty = player.active ? 0 : 20;
  const trendBoost = clamp((trendingCount ?? 0) / 180, 0, 10);
  const roleBoost = player.depth_chart_order === 1 ? 6 : player.depth_chart_order === 2 ? 2 : 0;
  const experienceBoost = clamp((player.years_exp ?? 0) * 0.9, 0, 10);

  const confidence = clamp(
    Math.round(54 + trendBoost + roleBoost + experienceBoost - injuryPenalty - statusPenalty - inactivePenalty),
    5,
    97
  );
  const reliability = clamp(Math.round(67 + roleBoost + experienceBoost - injuryPenalty - statusPenalty), 1, 99);
  const upside = clamp(Math.round(42 + trendBoost * 1.8 + (player.years_exp === 0 ? 7 : 0)), 1, 99);

  return { confidence, reliability, upside };
}

export function getReliabilityTier(score: number) {
  if (score >= 76) return { label: 'High', className: 'text-emerald-400' };
  if (score >= 55) return { label: 'Medium', className: 'text-yellow-400' };
  return { label: 'Volatile', className: 'text-red-400' };
}

function getPositionNeedMultiplier(position: string, profile: FitProfile) {
  if (profile === 'Need RB' && position === 'RB') return 1.3;
  if (profile === 'Need WR' && position === 'WR') return 1.3;
  if (profile === 'Need QB' && position === 'QB') return 1.3;
  if (profile === 'Upside Swing') return 1.15;
  return 1;
}

export function getWaiverScore(player: EdgePlayerLike, trendingCount: number | undefined, profile: FitProfile) {
  const edge = getPlayerEdgeSignals(player, trendingCount);
  const trend = clamp((trendingCount ?? 0) / 125, 0, 12);
  const depthBonus = player.depth_chart_order === 1 ? 8 : player.depth_chart_order === 2 ? 3 : 0;
  const injuryPenalty = player.injury_status ? 12 : 0;
  const rookieBonus = player.years_exp === 0 ? 4 : 0;
  const positionFit = getPositionNeedMultiplier(player.position, profile);
  const baseScore = edge.reliability * 0.42 + edge.upside * 0.38 + trend + depthBonus + rookieBonus - injuryPenalty;
  return clamp(Math.round(baseScore * positionFit), 1, 99);
}

export function getCompareVerdict(a: EdgePlayerLike, b: EdgePlayerLike, aTrend?: number, bTrend?: number) {
  const ae = getPlayerEdgeSignals(a, aTrend);
  const be = getPlayerEdgeSignals(b, bTrend);
  const aScore = Math.round(ae.confidence * 0.45 + ae.reliability * 0.4 + ae.upside * 0.15);
  const bScore = Math.round(be.confidence * 0.45 + be.reliability * 0.4 + be.upside * 0.15);
  const diff = aScore - bScore;
  if (Math.abs(diff) <= 4) {
    return { winner: 'Close call', reason: 'Projection gap is narrow; use matchup preference or game script.' };
  }
  if (diff > 0) return { winner: 'Start A', reason: `Player A has a stronger blended edge (+${diff}).` };
  return { winner: 'Start B', reason: `Player B has a stronger blended edge (+${Math.abs(diff)}).` };
}

export function toPlayerSnapshot(player: EdgePlayerLike): PlayerSnapshot {
  return {
    player_id: player.player_id,
    status: player.status,
    injury_status: player.injury_status,
    team: player.team,
    depth_chart_order: player.depth_chart_order,
    search_rank: player.search_rank,
  };
}

export function computePlayerDeltas(
  currentPlayers: EdgePlayerLike[],
  previous: Record<string, PlayerSnapshot>
): { nextSnapshot: Record<string, PlayerSnapshot>; deltas: PlayerDelta[] } {
  const nextSnapshot: Record<string, PlayerSnapshot> = {};
  const deltas: PlayerDelta[] = [];

  currentPlayers.forEach((player) => {
    const current = toPlayerSnapshot(player);
    nextSnapshot[player.player_id] = current;
    const prev = previous[player.player_id];
    if (!prev) return;

    const changes: string[] = [];
    if (prev.status !== current.status) changes.push(`Status ${prev.status} -> ${current.status}`);
    if (prev.injury_status !== current.injury_status) {
      changes.push(`Injury ${prev.injury_status ?? 'None'} -> ${current.injury_status ?? 'None'}`);
    }
    if (prev.team !== current.team) changes.push(`Team ${prev.team ?? '-'} -> ${current.team ?? '-'}`);
    if ((prev.depth_chart_order ?? null) !== (current.depth_chart_order ?? null)) {
      changes.push(`Depth ${prev.depth_chart_order ?? '-'} -> ${current.depth_chart_order ?? '-'}`);
    }
    if (
      typeof prev.search_rank === 'number' &&
      typeof current.search_rank === 'number' &&
      Math.abs(prev.search_rank - current.search_rank) >= 100
    ) {
      const dir = current.search_rank < prev.search_rank ? 'up' : 'down';
      changes.push(`Search rank moved ${dir} (${prev.search_rank} -> ${current.search_rank})`);
    }
    if (changes.length > 0) deltas.push({ player_id: player.player_id, changes });
  });

  return { nextSnapshot, deltas };
}
