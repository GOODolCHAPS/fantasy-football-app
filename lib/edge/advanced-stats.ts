import { parseCsv } from '@/lib/edge/csv';
import { normalizeNameForMatching } from '@/lib/edge/udk';

const NFLVERSE_BASE = 'https://github.com/nflverse/nflverse-data/releases/download';

function toNum(value: string | undefined): number {
  const n = Number.parseFloat(value ?? '');
  return Number.isFinite(n) ? n : 0;
}

function avg(nums: number[]): number {
  if (nums.length === 0) return 0;
  return nums.reduce((sum, n) => sum + n, 0) / nums.length;
}

function stdDev(nums: number[]): number {
  if (nums.length === 0) return 0;
  const mean = avg(nums);
  const variance = avg(nums.map((n) => (n - mean) ** 2));
  return Math.sqrt(variance);
}

export interface PlayerAdvancedInsight {
  key: string;
  playerName: string;
  team: string;
  games: number;
  fpPg: number;
  volumePg: number;
  efficiency: number;
  volatility: number;
  sleeperTags: string[];
}

export interface TeamAdvancedInsight {
  team: string;
  games: number;
  pointsPg: number;
  passRate: number;
  playsPg: number;
  passEpaPg: number;
  rushEpaPg: number;
  sleeperTags: string[];
}

export async function loadAdvancedStats(season: number) {
  const playerUrl = `${NFLVERSE_BASE}/stats_player/stats_player_week_${season}.csv`;
  const teamUrl = `${NFLVERSE_BASE}/stats_team/stats_team_week_${season}.csv`;
  const [playerRes, teamRes] = await Promise.all([fetch(playerUrl), fetch(teamUrl)]);
  if (!playerRes.ok || !teamRes.ok) {
    throw new Error('Failed to fetch nflverse stats');
  }
  const [playerRaw, teamRaw] = await Promise.all([playerRes.text(), teamRes.text()]);
  const playerRows = parseCsv(playerRaw);
  const teamRows = parseCsv(teamRaw);

  const weeks = playerRows.map((r) => toNum(r.week)).filter((w) => w > 0);
  const maxWeek = Math.max(...weeks, 1);
  const minRecentWeek = Math.max(1, maxWeek - 3);

  const playerMap = new Map<string, {
    playerName: string;
    team: string;
    fp: number[];
    opportunities: number[];
    yards: number[];
    touches: number[];
    targets: number[];
    rushAttempts: number[];
    touchdowns: number[];
  }>();

  for (const row of playerRows) {
    const week = toNum(row.week);
    if (week < minRecentWeek) continue;
    const playerName = row.player_display_name || row.player_name || '';
    const team = row.recent_team || row.team || '';
    if (!playerName || !team) continue;
    const key = `${normalizeNameForMatching(playerName)}_${team}`;
    const bucket = playerMap.get(key) ?? {
      playerName,
      team,
      fp: [],
      opportunities: [],
      yards: [],
      touches: [],
      targets: [],
      rushAttempts: [],
      touchdowns: [],
    };
    const targets = toNum(row.targets);
    const rushAttempts = toNum(row.carries || row.rushing_attempts || row.attempts);
    const receptions = toNum(row.receptions);
    const recYards = toNum(row.receiving_yards);
    const rushYards = toNum(row.rushing_yards);
    const recTds = toNum(row.receiving_tds);
    const rushTds = toNum(row.rushing_tds);
    const passTds = toNum(row.passing_tds);
    const fp = toNum(row.fantasy_points_ppr || row.fantasy_points);
    const touches = rushAttempts + receptions;
    const opportunities = targets + rushAttempts;
    bucket.fp.push(fp);
    bucket.opportunities.push(opportunities);
    bucket.yards.push(recYards + rushYards);
    bucket.touches.push(Math.max(1, touches));
    bucket.targets.push(targets);
    bucket.rushAttempts.push(rushAttempts);
    bucket.touchdowns.push(recTds + rushTds + passTds);
    playerMap.set(key, bucket);
  }

  const players: Record<string, PlayerAdvancedInsight> = {};
  playerMap.forEach((bucket, key) => {
    const games = bucket.fp.length;
    const fpPg = avg(bucket.fp);
    const volumePg = avg(bucket.opportunities);
    const efficiency = avg(bucket.yards) / avg(bucket.touches);
    const volatility = stdDev(bucket.fp);
    const tdRate = avg(bucket.touchdowns);
    const tags: string[] = [];
    if (volumePg >= 9 && fpPg < 13) tags.push('Volume-based sleeper');
    if (efficiency >= 5.6 && volumePg >= 6) tags.push('Efficiency spike candidate');
    if (volatility >= 6.5 && fpPg >= 9) tags.push('Boom/bust upside');
    if (avg(bucket.targets) >= 7) tags.push('Strong target share');
    if (avg(bucket.rushAttempts) >= 13) tags.push('Backfield workload');
    if (tdRate < 0.35 && volumePg >= 8) tags.push('TD regression upside');

    players[key] = {
      key,
      playerName: bucket.playerName,
      team: bucket.team,
      games,
      fpPg: Number(fpPg.toFixed(1)),
      volumePg: Number(volumePg.toFixed(1)),
      efficiency: Number(efficiency.toFixed(2)),
      volatility: Number(volatility.toFixed(1)),
      sleeperTags: tags,
    };
  });

  const teamMap = new Map<string, {
    points: number[];
    attempts: number[];
    carries: number[];
    passEpa: number[];
    rushEpa: number[];
  }>();
  for (const row of teamRows) {
    const week = toNum(row.week);
    if (week < minRecentWeek) continue;
    const team = row.team;
    if (!team) continue;
    const bucket = teamMap.get(team) ?? {
      points: [],
      attempts: [],
      carries: [],
      passEpa: [],
      rushEpa: [],
    };
    bucket.points.push(toNum(row.points));
    bucket.attempts.push(toNum(row.attempts));
    bucket.carries.push(toNum(row.carries));
    bucket.passEpa.push(toNum(row.passing_epa));
    bucket.rushEpa.push(toNum(row.rushing_epa));
    teamMap.set(team, bucket);
  }

  const teams: Record<string, TeamAdvancedInsight> = {};
  teamMap.forEach((bucket, team) => {
    const attempts = avg(bucket.attempts);
    const carries = avg(bucket.carries);
    const playsPg = attempts + carries;
    const passRate = playsPg > 0 ? attempts / playsPg : 0;
    const passEpaPg = avg(bucket.passEpa);
    const rushEpaPg = avg(bucket.rushEpa);
    const pointsPg = avg(bucket.points);
    const tags: string[] = [];
    if (passRate > 0.6 && passEpaPg > 0) tags.push('Pass funnel upside');
    if (playsPg > 67) tags.push('Fast pace offense');
    if (passEpaPg > 0.2 || rushEpaPg > 0.1) tags.push('Efficient offense');
    if (passRate < 0.47 && rushEpaPg > 0) tags.push('Run-game sleeper environment');
    if (pointsPg < 20 && (passEpaPg > 0.1 || rushEpaPg > 0.05)) tags.push('Positive regression spot');

    teams[team] = {
      team,
      games: bucket.points.length,
      pointsPg: Number(pointsPg.toFixed(1)),
      passRate: Number((passRate * 100).toFixed(1)),
      playsPg: Number(playsPg.toFixed(1)),
      passEpaPg: Number(passEpaPg.toFixed(2)),
      rushEpaPg: Number(rushEpaPg.toFixed(2)),
      sleeperTags: tags,
    };
  });

  return { season, recentWeeks: [minRecentWeek, maxWeek], players, teams };
}
