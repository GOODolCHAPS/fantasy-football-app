import { NextResponse } from 'next/server';
import {
  getUser,
  getUserLeagues,
  getLeague,
  getLeagueRosters,
  getLeagueUsers,
  getLeagueMatchups,
  getLeagueTransactions,
  getLeagueState,
  getAllPlayers,
} from '@/lib/sleeper/api';
import type {
  SleeperLeague,
  SleeperRoster,
  SleeperUser,
  SleeperMatchup,
  SleeperPlayer,
  SleeperTransaction,
} from '@/lib/sleeper/types';

const DEFAULT_SLEEPER_USERNAME = process.env.SLEEPER_USERNAME ?? 'goodolchaps';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function playerName(id: string, players: Record<string, SleeperPlayer>): string {
  const p = players[id];
  if (!p) return `Player#${id}`;
  return p.full_name ?? `${p.first_name} ${p.last_name}`;
}

function playerLine(id: string, players: Record<string, SleeperPlayer>): string {
  const p = players[id];
  if (!p) return `Player#${id}`;
  const injury = p.injury_status ? ` [⚠️ ${p.injury_status}]` : '';
  const pos = p.position ?? '?';
  const team = p.team ?? 'FA';
  return `${p.full_name ?? `${p.first_name} ${p.last_name}`} (${pos}, ${team})${injury}`;
}

function formatPts(fpts: number, dec: number): string {
  const val = (fpts ?? 0) + (dec ?? 0) / 100;
  return isNaN(val) ? '0.00' : val.toFixed(2);
}

// ─── Scoring Rules Formatter ──────────────────────────────────────────────────

function buildScoringRules(league: SleeperLeague): string {
  const s = league.scoring_settings ?? {};
  const lines: string[] = [];

  // Reception scoring
  const rec = s.rec ?? 0;
  const recLabel = rec >= 1 ? 'Full PPR (1.0 pt/reception)' : rec >= 0.5 ? `Half-PPR (${rec} pt/reception)` : 'Standard (0 pts/reception)';
  lines.push(`  Reception: ${recLabel}`);

  // TE Premium
  if (s.bonus_rec_te) lines.push(`  TE Premium: +${s.bonus_rec_te} pts/reception for TE`);

  // Passing
  const passYdPts = s.pass_yd ? (1 / s.pass_yd).toFixed(3) : null;
  lines.push(`  Passing: ${passYdPts ? `${passYdPts} pts/passing yard` : 'N/A'} | TD: ${s.pass_td ?? 4} pts | INT: ${s.int ?? -1} pts`);
  if (s.pass_2pt) lines.push(`  Passing 2PT: ${s.pass_2pt} pts`);
  if (s.bonus_pass_yd_300) lines.push(`  300+ passing yard bonus: +${s.bonus_pass_yd_300} pts`);
  if (s.bonus_pass_yd_400) lines.push(`  400+ passing yard bonus: +${s.bonus_pass_yd_400} pts`);

  // Rushing
  const rushYdPts = s.rush_yd ? (1 / s.rush_yd).toFixed(3) : null;
  lines.push(`  Rushing: ${rushYdPts ? `${rushYdPts} pts/rushing yard` : 'N/A'} | TD: ${s.rush_td ?? 6} pts`);
  if (s.rush_2pt) lines.push(`  Rushing 2PT: ${s.rush_2pt} pts`);
  if (s.bonus_rush_yd_100) lines.push(`  100+ rushing yard bonus: +${s.bonus_rush_yd_100} pts`);
  if (s.bonus_rush_yd_200) lines.push(`  200+ rushing yard bonus: +${s.bonus_rush_yd_200} pts`);
  if (s.bonus_rush_att_20) lines.push(`  20+ rush attempt bonus: +${s.bonus_rush_att_20} pts`);

  // Receiving
  const recYdPts = s.rec_yd ? (1 / s.rec_yd).toFixed(3) : null;
  lines.push(`  Receiving: ${recYdPts ? `${recYdPts} pts/receiving yard` : 'N/A'} | TD: ${s.rec_td ?? 6} pts`);
  if (s.rec_2pt) lines.push(`  Receiving 2PT: ${s.rec_2pt} pts`);
  if (s.bonus_rec_yd_100) lines.push(`  100+ receiving yard bonus: +${s.bonus_rec_yd_100} pts`);
  if (s.bonus_rec_yd_200) lines.push(`  200+ receiving yard bonus: +${s.bonus_rec_yd_200} pts`);

  // Position-specific reception bonuses
  if (s.bonus_rec_rb) lines.push(`  RB reception bonus: +${s.bonus_rec_rb} pts/rec`);
  if (s.bonus_rec_wr) lines.push(`  WR reception bonus: +${s.bonus_rec_wr} pts/rec`);

  // Fumbles
  if (s.fum_lost !== undefined) lines.push(`  Fumble lost: ${s.fum_lost} pts`);
  if (s.fum !== undefined && s.fum !== 0) lines.push(`  Fumble (any): ${s.fum} pts`);

  // Kicker
  const kFields = ['xpm', 'xpa', 'fgm', 'fg_0_19', 'fg_20_29', 'fg_30_39', 'fg_40_49', 'fg_50p'];
  const kLines: string[] = [];
  if (s.xpm !== undefined) kLines.push(`XPM: ${s.xpm}`);
  if (s.fg_0_19 !== undefined) kLines.push(`FG 0-19: ${s.fg_0_19}`);
  if (s.fg_20_29 !== undefined) kLines.push(`FG 20-29: ${s.fg_20_29}`);
  if (s.fg_30_39 !== undefined) kLines.push(`FG 30-39: ${s.fg_30_39}`);
  if (s.fg_40_49 !== undefined) kLines.push(`FG 40-49: ${s.fg_40_49}`);
  if (s.fg_50p !== undefined) kLines.push(`FG 50+: ${s.fg_50p}`);
  if (kLines.length > 0) lines.push(`  Kicker: ${kLines.join(' | ')}`);

  // Defense / ST
  const defFields: [string, string][] = [
    ['def_st_td', 'DEF/ST TD'], ['def_td', 'DEF TD'], ['sack', 'Sack'],
    ['int', 'INT (DEF)'], ['safe', 'Safety'], ['blk_kick', 'Blocked Kick'],
    ['pts_allow_0', 'Pts Allowed 0'], ['pts_allow_1_6', 'Pts Allowed 1-6'],
    ['pts_allow_7_13', 'Pts Allowed 7-13'], ['pts_allow_14_20', 'Pts Allowed 14-20'],
    ['pts_allow_21_27', 'Pts Allowed 21-27'], ['pts_allow_28_34', 'Pts Allowed 28-34'],
    ['pts_allow_35p', 'Pts Allowed 35+'],
  ];
  const defLines = defFields
    .filter(([key]) => s[key] !== undefined && s[key] !== 0)
    .map(([key, label]) => `${label}: ${s[key]}`);
  if (defLines.length > 0) lines.push(`  Defense/ST: ${defLines.join(' | ')}`);

  return lines.join('\n');
}

// ─── Roster Slots Formatter ───────────────────────────────────────────────────

function buildRosterSlots(league: SleeperLeague): string {
  const positions = league.roster_positions ?? [];
  const counts: Record<string, number> = {};
  positions.forEach((pos) => { counts[pos] = (counts[pos] ?? 0) + 1; });

  const slotParts = Object.entries(counts).map(([pos, n]) => `${n}x ${pos}`);
  const lines: string[] = [`  Starting slots: ${slotParts.join(', ')}`];

  if (league.settings.reserve_slots) lines.push(`  IR slots: ${league.settings.reserve_slots}`);
  if (league.settings.type === 2) {
    // Dynasty-specific — taxi squad is in settings but varies
    lines.push(`  Format: Dynasty (multi-year rosters carry over)`);
  }
  return lines.join('\n');
}

// ─── League Rules Summary ─────────────────────────────────────────────────────

function buildLeagueRules(league: SleeperLeague): string {
  const s = league.settings;
  const lines: string[] = [];

  const leagueType = s.type === 2 ? 'Dynasty' : s.type === 1 ? 'Keeper' : 'Redraft';
  const rec = league.scoring_settings?.rec ?? 0;
  const scoringLabel = rec >= 1 ? 'PPR' : rec >= 0.5 ? `Half-PPR (${rec}/rec)` : 'Standard';

  lines.push(`#### 📋 League Rules — ${league.name}`);
  lines.push(`**Type:** ${leagueType} | **Teams:** ${league.total_rosters} | **Season:** ${league.season}`);
  lines.push(`**Scoring:** ${scoringLabel}${league.scoring_settings?.bonus_rec_te ? ` + TE Premium (+${league.scoring_settings.bonus_rec_te}/rec)` : ''}`);
  lines.push('');
  lines.push('**Roster Slots:**');
  lines.push(buildRosterSlots(league));
  lines.push('');
  lines.push('**Detailed Scoring Settings:**');
  lines.push(buildScoringRules(league));
  lines.push('');
  lines.push('**League Settings:**');

  const waiverTypes: Record<number, string> = { 0: 'Free Agent (no waiver)', 1: 'FAAB', 2: 'Rolling Waiver Priority' };
  lines.push(`  Waiver type: ${waiverTypes[s.waiver_type] ?? `Type ${s.waiver_type}`}`);
  if (s.trade_deadline) lines.push(`  Trade deadline: Week ${s.trade_deadline}`);
  if (s.playoff_week_start) lines.push(`  Playoffs start: Week ${s.playoff_week_start}`);
  if (s.playoff_teams) lines.push(`  Playoff teams: ${s.playoff_teams}`);
  if (s.max_keepers) lines.push(`  Max keepers: ${s.max_keepers}`);

  return lines.join('\n');
}

// ─── Full League Context ──────────────────────────────────────────────────────

async function buildLeagueContext(
  leagueId: string,
  davidUserId: string,
  players: Record<string, SleeperPlayer>
): Promise<string> {
  const [league, rosters, users, state] = await Promise.all([
    getLeague(leagueId),
    getLeagueRosters(leagueId),
    getLeagueUsers(leagueId),
    getLeagueState(),
  ]);

  const week = state.week;
  const matchups = await getLeagueMatchups(leagueId, Math.max(1, week)).catch(() => [] as SleeperMatchup[]);
  const transactions = await getLeagueTransactions(leagueId, Math.max(1, week - 1)).catch(() => [] as SleeperTransaction[]);

  const userMap = new Map<string, SleeperUser>(users.map((u) => [u.user_id, u]));
  const rosterUserMap = new Map<number, SleeperUser>();
  rosters.forEach((r) => {
    const u = userMap.get(r.owner_id);
    if (u) rosterUserMap.set(r.roster_id, u);
  });

  const davidRoster = rosters.find((r) => r.owner_id === davidUserId);
  const positions = league.roster_positions ?? [];

  const lines: string[] = [];

  // ── League rules & scoring ──
  lines.push(buildLeagueRules(league));

  // ── David's Roster ──
  if (davidRoster) {
    const davidUser = rosterUserMap.get(davidRoster.roster_id);
    const teamName = davidUser?.metadata?.team_name ?? davidUser?.display_name ?? 'David';
    const record = `${davidRoster.settings.wins}-${davidRoster.settings.losses}`;
    const pf = formatPts(davidRoster.settings.fpts, davidRoster.settings.fpts_decimal);
    const pa = formatPts(davidRoster.settings.fpts_against, davidRoster.settings.fpts_against_decimal ?? 0);

    lines.push(`#### 🏈 David's Team: ${teamName} — ${record} | ${pf} PF | ${pa} PA`);

    const starterIds = davidRoster.starters ?? [];
    const benchIds = (davidRoster.players ?? []).filter(
      (id) => !starterIds.includes(id) && !(davidRoster.taxi ?? []).includes(id) && !(davidRoster.reserve ?? []).includes(id)
    );
    const taxiIds = davidRoster.taxi ?? [];
    const irIds = davidRoster.reserve ?? [];

    lines.push('**Starters:**');
    starterIds.forEach((pid, i) => {
      const slot = positions[i] ?? '?';
      lines.push(`  [${slot}] ${playerLine(pid, players)}`);
    });

    if (benchIds.length > 0) {
      lines.push('**Bench:**');
      benchIds.forEach((pid) => lines.push(`  ${playerLine(pid, players)}`));
    }
    if (taxiIds.length > 0) {
      lines.push('**Taxi Squad:**');
      taxiIds.forEach((pid) => lines.push(`  ${playerLine(pid, players)}`));
    }
    if (irIds.length > 0) {
      lines.push('**IR/Reserve:**');
      irIds.forEach((pid) => lines.push(`  ${playerLine(pid, players)}`));
    }
    lines.push('');

    // ── Current matchup ──
    const davidMatchup = matchups.find((m) => m.roster_id === davidRoster.roster_id);
    if (davidMatchup) {
      const oppMatchup = matchups.find(
        (m) => m.matchup_id === davidMatchup.matchup_id && m.roster_id !== davidRoster.roster_id
      );
      if (oppMatchup) {
        const oppUser = rosterUserMap.get(oppMatchup.roster_id);
        const oppRoster = rosters.find((r) => r.roster_id === oppMatchup.roster_id);
        const oppRecord = oppRoster ? `${oppRoster.settings.wins}-${oppRoster.settings.losses}` : '?';
        const oppName = oppUser?.metadata?.team_name ?? oppUser?.display_name ?? 'Opponent';
        lines.push(`#### ⚔️ Week ${week} Matchup`);
        lines.push(`**David (${record})** ${davidMatchup.points.toFixed(2)} pts  vs  **${oppName} (${oppRecord})** ${oppMatchup.points.toFixed(2)} pts`);

        // Opponent starters
        if (oppMatchup.starters?.length > 0) {
          lines.push(`**Opponent (${oppName}) lineup:**`);
          oppMatchup.starters.forEach((pid, i) => {
            const pts = oppMatchup.starters_points?.[i] ?? 0;
            const slot = positions[i] ?? '?';
            lines.push(`  [${slot}] ${playerName(pid, players)} — ${pts.toFixed(2)} pts`);
          });
        }
        lines.push('');
      }
    }
  }

  // ── Standings ──
  const sorted = [...rosters].sort((a, b) => {
    if (b.settings.wins !== a.settings.wins) return b.settings.wins - a.settings.wins;
    return (b.settings.fpts + (b.settings.fpts_decimal ?? 0) / 100) -
           (a.settings.fpts + (a.settings.fpts_decimal ?? 0) / 100);
  });

  lines.push('#### 🏆 League Standings');
  sorted.forEach((r, i) => {
    const u = rosterUserMap.get(r.roster_id);
    const name = u?.metadata?.team_name ?? u?.display_name ?? `Team ${r.roster_id}`;
    const pf = formatPts(r.settings.fpts, r.settings.fpts_decimal);
    const isMe = r.owner_id === davidUserId ? ' ← DAVID' : '';
    lines.push(`  ${i + 1}. ${name} ${r.settings.wins}-${r.settings.losses} | ${pf} PF${isMe}`);
  });
  lines.push('');

  // ── Recent transactions ──
  const completedTx = transactions.filter((t) => t.status === 'complete').slice(0, 10);
  if (completedTx.length > 0) {
    lines.push('#### 🔄 Recent Transactions');
    completedTx.forEach((tx) => {
      const adds = tx.adds ? Object.keys(tx.adds).map((id) => `+${playerName(id, players)}`).join(', ') : '';
      const drops = tx.drops ? Object.keys(tx.drops).map((id) => `-${playerName(id, players)}`).join(', ') : '';
      const type = tx.type === 'trade' ? '🔁 Trade' : tx.type === 'waiver' ? '📋 Waiver' : '➕ FA';
      const parts = [adds, drops].filter(Boolean).join(' | ');
      if (parts) lines.push(`  ${type}: ${parts}`);
    });
    lines.push('');
  }

  return lines.join('\n');
}

// ─── Route Handler ─────────────────────────────────────────────────────────────

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const leagueId = searchParams.get('league_id');
  const username = searchParams.get('username')?.trim() || DEFAULT_SLEEPER_USERNAME;

  try {
    const [user, state, players] = await Promise.all([
      getUser(username),
      getLeagueState(),
      getAllPlayers('nfl'),
    ]);

    const season = state.season;
    const week = state.week;

    const lines: string[] = [];
    lines.push(`## Fantasy HQ — Live Data for Sleeper user (${username})`);
    lines.push(`**NFL ${season} Season | Week ${week} | ${state.season_type}**`);
    lines.push('');

    const leagues = await getUserLeagues(user.user_id, season).catch(() => []);
    lines.push(`David is active in **${leagues.length} leagues** this season: ${leagues.map((l) => l.name).join(', ')}`);
    lines.push('');

    // ── Specific league deep-dive ──
    if (leagueId) {
      const leagueContext = await buildLeagueContext(leagueId, user.user_id, players);
      lines.push(leagueContext);
    } else {
      // ── All leagues summary with scoring rules ──
      lines.push('---');
      for (const league of leagues) {
        try {
          const [rosters, fullLeague] = await Promise.all([
            getLeagueRosters(league.league_id),
            getLeague(league.league_id), // get full scoring_settings
          ]);
          const davidRoster = rosters.find((r) => r.owner_id === user.user_id);

          lines.push(buildLeagueRules(fullLeague));

          if (davidRoster) {
            const record = `${davidRoster.settings.wins}-${davidRoster.settings.losses}`;
            const pf = formatPts(davidRoster.settings.fpts, davidRoster.settings.fpts_decimal);
            lines.push(`**David's record:** ${record} | **Points For:** ${pf}`);
          }
          lines.push('---');
        } catch {
          lines.push(`**${league.name}** — data temporarily unavailable`);
          lines.push('---');
        }
      }
    }

    // ── Weather alerts ──
    try {
      const weatherRes = await fetch(
        `${process.env.NEXT_PUBLIC_BASE_URL ?? 'https://fantasy-football-app-rosy.vercel.app'}/api/weather`,
        { next: { revalidate: 1800 } }
      );
      if (weatherRes.ok) {
        const games = await weatherRes.json();
        const impactGames = games.filter(
          (g: { weather?: { impactLevel?: string; isDome?: boolean } }) =>
            g.weather && !g.weather.isDome &&
            ['moderate', 'high', 'severe'].includes(g.weather.impactLevel ?? '')
        );
        if (impactGames.length > 0) {
          lines.push('#### 🌤️ Weather Alerts This Week');
          impactGames.forEach((g: {
            awayTeam?: string; homeTeam?: string;
            weather?: { temp?: number; windSpeed?: number; description?: string; impactLevel?: string; fantasyImpact?: string };
          }) => {
            const impact = g.weather?.impactLevel?.toUpperCase() ?? '';
            lines.push(`  [${impact}] ${g.awayTeam} @ ${g.homeTeam} — ${g.weather?.temp}°F, ${g.weather?.windSpeed}mph winds, ${g.weather?.description}`);
            if (g.weather?.fantasyImpact) lines.push(`    → ${g.weather.fantasyImpact}`);
          });
        }
      }
    } catch { /* non-critical */ }

    return NextResponse.json({ context: lines.join('\n') });
  } catch (err) {
    console.error('Context build error:', err);
    return NextResponse.json({ context: '', error: String(err) }, { status: 500 });
  }
}
