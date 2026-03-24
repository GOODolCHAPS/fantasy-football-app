'use client';

import { useState, useEffect, useCallback, use } from 'react';
import Image from 'next/image';
import {
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Users,
  TrendingUp,
  TrendingDown,
  ArrowLeftRight,
  Calendar,
  Zap,
} from 'lucide-react';
import Link from 'next/link';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { getAvatarUrl, getPlayerImageUrl } from '@/lib/sleeper/api';
import type {
  SleeperLeague,
  SleeperRoster,
  SleeperUser,
  SleeperMatchup,
  SleeperTransaction,
  SleeperDraft,
  SleeperDraftPick,
  SleeperLeagueState,
  SleeperPlayer,
} from '@/lib/sleeper/types';
import { useSleeperUsername } from '@/hooks/useSleeperUsername';

// ─── Types ────────────────────────────────────────────────────────────────────

interface LeagueApiResponse {
  league: SleeperLeague;
  rosters: SleeperRoster[];
  users: SleeperUser[];
  matchups: SleeperMatchup[];
  drafts: SleeperDraft[];
  transactions: SleeperTransaction[];
  currentWeek: number;
  state: SleeperLeagueState;
}

interface StandingsRow {
  rank: number;
  roster: SleeperRoster;
  user: SleeperUser | undefined;
  wins: number;
  losses: number;
  ties: number;
  pf: number;
  pa: number;
  streak: string;
}

interface MatchupPair {
  matchupId: number;
  home: SleeperMatchup;
  away: SleeperMatchup;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getLeagueType(league: SleeperLeague): 'Dynasty' | 'Keeper' | 'Redraft' {
  if (league.settings.type === 2) return 'Dynasty';
  if (league.settings.type === 1) return 'Keeper';
  return 'Redraft';
}

function getScoringLabel(league: SleeperLeague): string {
  const rec = league.scoring_settings?.rec ?? 0;
  if (rec >= 1) return 'PPR';
  if (rec >= 0.5) return 'Half-PPR';
  return 'Standard';
}

function formatPoints(fpts: number, decimal: number): string {
  return (fpts + decimal / 100).toFixed(2);
}

function getStreakColor(streak: string): string {
  if (!streak) return 'text-slate-400';
  if (streak.startsWith('W')) return 'text-green-400';
  if (streak.startsWith('L')) return 'text-red-400';
  return 'text-slate-400';
}

function getInjuryBadgeColor(status: string | null): string {
  if (!status) return '';
  const s = status.toLowerCase();
  if (s === 'out') return 'bg-red-500/20 text-red-400 border-red-500/30';
  if (s === 'doubtful') return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
  if (s === 'questionable') return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
  if (s === 'ir') return 'bg-red-800/20 text-red-300 border-red-800/30';
  return 'bg-slate-500/20 text-slate-400 border-slate-500/30';
}

function getPositionColor(pos: string): string {
  switch (pos) {
    case 'QB': return 'bg-red-500/20 text-red-300';
    case 'RB': return 'bg-blue-500/20 text-blue-300';
    case 'WR': return 'bg-green-500/20 text-green-300';
    case 'TE': return 'bg-orange-500/20 text-orange-300';
    case 'K': return 'bg-yellow-500/20 text-yellow-300';
    case 'DEF': return 'bg-slate-500/20 text-slate-300';
    default: return 'bg-slate-700/40 text-slate-400';
  }
}

function buildStandings(
  rosters: SleeperRoster[],
  users: SleeperUser[]
): StandingsRow[] {
  const userMap = new Map(users.map((u) => [u.user_id, u]));

  return rosters
    .map((roster) => ({
      rank: 0,
      roster,
      user: userMap.get(roster.owner_id),
      wins: roster.settings?.wins ?? 0,
      losses: roster.settings?.losses ?? 0,
      ties: roster.settings?.ties ?? 0,
      pf: parseFloat(
        formatPoints(roster.settings?.fpts ?? 0, roster.settings?.fpts_decimal ?? 0)
      ),
      pa: parseFloat(
        formatPoints(
          roster.settings?.fpts_against ?? 0,
          roster.settings?.fpts_against_decimal ?? 0
        )
      ),
      streak: roster.metadata?.streak ?? '',
    }))
    .sort((a, b) => {
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.pf - a.pf;
    })
    .map((row, idx) => ({ ...row, rank: idx + 1 }));
}

function buildMatchupPairs(matchups: SleeperMatchup[]): MatchupPair[] {
  const byMatchupId = new Map<number, SleeperMatchup[]>();
  for (const m of matchups) {
    const arr = byMatchupId.get(m.matchup_id) ?? [];
    arr.push(m);
    byMatchupId.set(m.matchup_id, arr);
  }
  const pairs: MatchupPair[] = [];
  for (const [id, pair] of byMatchupId.entries()) {
    if (pair.length === 2) {
      pairs.push({ matchupId: id, home: pair[0], away: pair[1] });
    }
  }
  return pairs.sort((a, b) => a.matchupId - b.matchupId);
}

// ─── Avatar component ─────────────────────────────────────────────────────────

function UserAvatar({
  avatarId,
  displayName,
  size = 36,
}: {
  avatarId: string | null | undefined;
  displayName: string;
  size?: number;
}) {
  const [imgError, setImgError] = useState(false);
  const url = avatarId ? getAvatarUrl(avatarId, true) : '';

  if (!url || imgError) {
    const initials = displayName
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    return (
      <div
        className="rounded-full bg-blue-500/20 flex items-center justify-center text-blue-300 font-bold shrink-0"
        style={{ width: size, height: size, fontSize: size * 0.34 }}
      >
        {initials}
      </div>
    );
  }
  return (
    <Image
      src={url}
      alt={displayName}
      width={size}
      height={size}
      className="rounded-full object-cover shrink-0"
      onError={() => setImgError(true)}
      unoptimized
    />
  );
}

// ─── Standings Tab ────────────────────────────────────────────────────────────

function StandingsTab({ standings }: { standings: StandingsRow[] }) {
  if (standings.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">No standings data available.</div>
    );
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-white/10">
            <th className="text-left text-slate-500 text-xs font-medium py-2 pr-3 w-8">#</th>
            <th className="text-left text-slate-500 text-xs font-medium py-2 pr-3">Team</th>
            <th className="text-center text-slate-500 text-xs font-medium py-2 px-2">W-L-T</th>
            <th className="text-right text-slate-500 text-xs font-medium py-2 px-2">PF</th>
            <th className="text-right text-slate-500 text-xs font-medium py-2 px-2">PA</th>
            <th className="text-center text-slate-500 text-xs font-medium py-2 pl-2">Streak</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/5">
          {standings.map((row) => {
            const teamName =
              row.user?.metadata?.team_name ??
              row.user?.display_name ??
              `Team ${row.roster.roster_id}`;
            const rankColors = ['text-amber-400', 'text-slate-300', 'text-amber-700'];
            return (
              <tr
                key={row.roster.roster_id}
                className="hover:bg-white/3 transition"
              >
                <td className="py-3 pr-3">
                  <span className={`font-bold text-sm ${rankColors[row.rank - 1] ?? 'text-slate-500'}`}>
                    {row.rank}
                  </span>
                </td>
                <td className="py-3 pr-3">
                  <div className="flex items-center gap-2">
                    <UserAvatar
                      avatarId={row.user?.avatar}
                      displayName={teamName}
                      size={30}
                    />
                    <div className="min-w-0">
                      <p className="text-white font-medium truncate max-w-[130px]">{teamName}</p>
                      {row.user && (
                        <p className="text-slate-600 text-xs truncate max-w-[130px]">
                          {row.user.display_name}
                        </p>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-3 px-2 text-center text-slate-300 font-mono text-xs">
                  {row.wins}-{row.losses}{row.ties > 0 ? `-${row.ties}` : ''}
                </td>
                <td className="py-3 px-2 text-right text-slate-300 font-mono text-xs">
                  {row.pf.toFixed(2)}
                </td>
                <td className="py-3 px-2 text-right text-slate-500 font-mono text-xs">
                  {row.pa.toFixed(2)}
                </td>
                <td className="py-3 pl-2 text-center">
                  <span className={`font-bold text-xs ${getStreakColor(row.streak)}`}>
                    {row.streak || '—'}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Matchups Tab ─────────────────────────────────────────────────────────────

function MatchupScore({
  matchup,
  rosterMap,
  userMap,
}: {
  matchup: SleeperMatchup;
  rosterMap: Map<number, SleeperRoster>;
  userMap: Map<string, SleeperUser>;
}) {
  const roster = rosterMap.get(matchup.roster_id);
  const user = roster ? userMap.get(roster.owner_id) : undefined;
  const teamName =
    user?.metadata?.team_name ?? user?.display_name ?? `Roster ${matchup.roster_id}`;

  return (
    <div className="flex items-center gap-3 flex-1 min-w-0">
      <UserAvatar avatarId={user?.avatar} displayName={teamName} size={36} />
      <div className="min-w-0 flex-1">
        <p className="text-white font-medium text-sm truncate">{teamName}</p>
      </div>
      <p className="text-white font-bold text-lg font-mono shrink-0">
        {matchup.points?.toFixed(2) ?? '0.00'}
      </p>
    </div>
  );
}

function MatchupsTab({
  leagueId,
  currentWeek,
  rosters,
  users,
}: {
  leagueId: string;
  currentWeek: number;
  rosters: SleeperRoster[];
  users: SleeperUser[];
}) {
  const [selectedWeek, setSelectedWeek] = useState(Math.max(1, currentWeek));
  const [matchups, setMatchups] = useState<SleeperMatchup[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rosterMap = new Map(rosters.map((r) => [r.roster_id, r]));
  const userMap = new Map(users.map((u) => [u.user_id, u]));

  const fetchMatchups = useCallback(async (week: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/sleeper/league?league_id=${leagueId}&week=${week}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: LeagueApiResponse = await res.json();
      setMatchups(data.matchups ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load matchups');
    } finally {
      setLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    fetchMatchups(selectedWeek);
  }, [fetchMatchups, selectedWeek]);

  const pairs = buildMatchupPairs(matchups);

  return (
    <div className="space-y-4">
      {/* Week selector */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setSelectedWeek((w) => Math.max(1, w - 1))}
          disabled={selectedWeek <= 1}
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition text-slate-300"
        >
          <ChevronLeft size={16} />
        </button>
        <div className="flex items-center gap-2">
          <Calendar size={14} className="text-slate-500" />
          <span className="text-white font-medium text-sm w-16 text-center">
            Week {selectedWeek}
          </span>
        </div>
        <button
          onClick={() => setSelectedWeek((w) => Math.min(18, w + 1))}
          disabled={selectedWeek >= 18}
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition text-slate-300"
        >
          <ChevronRight size={16} />
        </button>
        {/* Quick week buttons for mobile */}
        <div className="flex gap-1 ml-2 overflow-x-auto">
          {Array.from({ length: 18 }, (_, i) => i + 1).map((w) => (
            <button
              key={w}
              onClick={() => setSelectedWeek(w)}
              className={`shrink-0 w-7 h-7 rounded text-xs font-medium transition ${
                w === selectedWeek
                  ? 'bg-blue-500/30 text-blue-300 border border-blue-500/40'
                  : 'text-slate-500 hover:text-slate-300 hover:bg-white/5'
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      {/* Error */}
      {error && (
        <p className="text-red-400 text-sm text-center py-4">{error}</p>
      )}

      {/* Loading */}
      {loading && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="bg-[#111827] border border-white/10 rounded-xl p-4">
              <Skeleton className="h-12 w-full" />
            </div>
          ))}
        </div>
      )}

      {/* Matchup pairs */}
      {!loading && !error && pairs.length > 0 && (
        <div className="space-y-3">
          {pairs.map((pair) => {
            const homeWon = pair.home.points > pair.away.points;
            const awayWon = pair.away.points > pair.home.points;
            return (
              <div
                key={pair.matchupId}
                className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden"
              >
                <div className={`flex flex-col divide-y divide-white/5`}>
                  <div className={`px-4 py-3 flex items-center gap-3 ${homeWon ? 'bg-green-500/5' : ''}`}>
                    <MatchupScore matchup={pair.home} rosterMap={rosterMap} userMap={userMap} />
                    {homeWon && (
                      <span className="text-xs text-green-400 font-medium shrink-0">W</span>
                    )}
                  </div>
                  <div className="relative">
                    <div className="absolute left-1/2 -translate-x-1/2 -translate-y-1/2 top-0 bg-[#0a0e1a] border border-white/10 rounded-full px-2 py-0.5 text-xs text-slate-600 z-10">
                      vs
                    </div>
                  </div>
                  <div className={`px-4 py-3 flex items-center gap-3 ${awayWon ? 'bg-green-500/5' : ''}`}>
                    <MatchupScore matchup={pair.away} rosterMap={rosterMap} userMap={userMap} />
                    {awayWon && (
                      <span className="text-xs text-green-400 font-medium shrink-0">W</span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Empty */}
      {!loading && !error && pairs.length === 0 && (
        <div className="text-center py-12 text-slate-500">
          No matchup data for Week {selectedWeek}.
        </div>
      )}
    </div>
  );
}

// ─── Roster Tab ───────────────────────────────────────────────────────────────

interface PlayerWithRoster {
  player_id: string;
  playerInfo: SleeperPlayer | undefined;
  isStarter: boolean;
}

function PlayerRow({ player }: { player: PlayerWithRoster }) {
  const [imgError, setImgError] = useState(false);
  const info = player.playerInfo;
  const imgUrl = getPlayerImageUrl(player.player_id);
  const pos = info?.position ?? '?';
  const nameRaw = `${info?.first_name ?? ''} ${info?.last_name ?? ''}`.trim();
  const name = info?.full_name ?? (nameRaw || `#${player.player_id}`);
  const team = info?.team ?? 'FA';
  const injuryStatus = info?.injury_status ?? null;

  return (
    <div className={`flex items-center gap-3 px-4 py-3 ${player.isStarter ? '' : 'opacity-70'}`}>
      {/* Player image */}
      {imgError ? (
        <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center shrink-0">
          <Users size={14} className="text-slate-600" />
        </div>
      ) : (
        <Image
          src={imgUrl}
          alt={name}
          width={40}
          height={40}
          className="rounded-full object-cover shrink-0 bg-slate-800"
          onError={() => setImgError(true)}
          unoptimized
        />
      )}

      {/* Position badge */}
      <span
        className={`text-xs font-bold px-1.5 py-0.5 rounded shrink-0 ${getPositionColor(pos)}`}
      >
        {pos}
      </span>

      {/* Name + team */}
      <div className="flex-1 min-w-0">
        <p className="text-white text-sm font-medium truncate">{name}</p>
        <p className="text-slate-500 text-xs">{team}</p>
      </div>

      {/* Starter badge */}
      {player.isStarter && (
        <span className="text-xs bg-blue-500/15 text-blue-400 border border-blue-500/20 px-2 py-0.5 rounded-full shrink-0">
          Starter
        </span>
      )}

      {/* Injury badge */}
      {injuryStatus && (
        <span
          className={`text-xs px-2 py-0.5 rounded-full border font-medium shrink-0 ${getInjuryBadgeColor(injuryStatus)}`}
        >
          {injuryStatus}
        </span>
      )}
    </div>
  );
}

function RosterTab({
  leagueId,
  myRoster,
  playerCache,
}: {
  leagueId: string;
  myRoster: SleeperRoster | undefined;
  playerCache: Record<string, SleeperPlayer> | null;
}) {
  const [players, setPlayers] = useState<Record<string, SleeperPlayer> | null>(playerCache);
  const [loading, setLoading] = useState(!playerCache);

  useEffect(() => {
    if (playerCache) {
      setPlayers(playerCache);
      return;
    }
    // Fetch a subset if needed — we already have all data from the league endpoint
    setLoading(false);
  }, [playerCache]);

  if (!myRoster) {
    return (
      <div className="text-center py-12">
        <Users className="mx-auto mb-3 text-slate-700" size={36} />
        <p className="text-slate-400">Could not find your roster in this league.</p>
      </div>
    );
  }

  const starters = new Set(myRoster.starters ?? []);
  const allPlayerIds = myRoster.players ?? [];

  // Sort: starters first, then by position order
  const posOrder = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'];
  const sorted = [...allPlayerIds].sort((a, b) => {
    const aStarter = starters.has(a) ? 0 : 1;
    const bStarter = starters.has(b) ? 0 : 1;
    if (aStarter !== bStarter) return aStarter - bStarter;
    const aPos = players?.[a]?.position ?? 'ZZZ';
    const bPos = players?.[b]?.position ?? 'ZZZ';
    return (posOrder.indexOf(aPos) ?? 99) - (posOrder.indexOf(bPos) ?? 99);
  });

  const reserve = myRoster.reserve ?? [];
  const taxi = myRoster.taxi ?? [];

  return (
    <div className="space-y-4">
      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 10 }).map((_, i) => (
            <Skeleton key={i} className="h-14 w-full rounded-xl" />
          ))}
        </div>
      )}

      {!loading && (
        <>
          {/* Active roster */}
          <div className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
            <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="text-slate-400 text-xs uppercase tracking-wider font-semibold">
                Active Roster
              </span>
              <span className="text-slate-500 text-xs">{sorted.length} players</span>
            </div>
            <div className="divide-y divide-white/5">
              {sorted.map((pid) => (
                <PlayerRow
                  key={pid}
                  player={{
                    player_id: pid,
                    playerInfo: players?.[pid],
                    isStarter: starters.has(pid),
                  }}
                />
              ))}
              {sorted.length === 0 && (
                <p className="text-slate-500 text-sm text-center py-6">No players on roster</p>
              )}
            </div>
          </div>

          {/* IR / Reserve */}
          {reserve.length > 0 && (
            <div className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/10">
                <span className="text-slate-400 text-xs uppercase tracking-wider font-semibold">
                  IR / Reserve ({reserve.length})
                </span>
              </div>
              <div className="divide-y divide-white/5">
                {reserve.map((pid) => (
                  <PlayerRow
                    key={pid}
                    player={{ player_id: pid, playerInfo: players?.[pid], isStarter: false }}
                  />
                ))}
              </div>
            </div>
          )}

          {/* Taxi squad */}
          {taxi.length > 0 && (
            <div className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
              <div className="px-4 py-2.5 border-b border-white/10">
                <span className="text-slate-400 text-xs uppercase tracking-wider font-semibold">
                  Taxi Squad ({taxi.length})
                </span>
              </div>
              <div className="divide-y divide-white/5">
                {taxi.map((pid) => (
                  <PlayerRow
                    key={pid}
                    player={{ player_id: pid, playerInfo: players?.[pid], isStarter: false }}
                  />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ─── Transactions Tab ─────────────────────────────────────────────────────────

function TransactionRow({
  tx,
  userMap,
  rosterMap,
  playerCache,
}: {
  tx: SleeperTransaction;
  userMap: Map<string, SleeperUser>;
  rosterMap: Map<number, SleeperRoster>;
  playerCache: Record<string, SleeperPlayer> | null;
}) {
  const date = new Date(tx.status_updated ?? tx.created);
  const dateStr = date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const addedPlayers = Object.keys(tx.adds ?? {});
  const droppedPlayers = Object.keys(tx.drops ?? {});
  const isTrade = tx.type === 'trade';

  const getRosterUser = (rosterId: number) => {
    const roster = rosterMap.get(rosterId);
    if (!roster) return `Roster ${rosterId}`;
    const user = userMap.get(roster.owner_id);
    return user?.display_name ?? `Roster ${rosterId}`;
  };

  const getPlayerName = (pid: string) => {
    const p = playerCache?.[pid];
    if (!p) return `#${pid}`;
    return p.full_name ?? `${p.first_name} ${p.last_name}`;
  };

  if (isTrade) {
    return (
      <div className="px-4 py-4 border-b border-white/5 last:border-0">
        <div className="flex items-start gap-3">
          <div className="p-1.5 bg-purple-500/15 rounded-lg shrink-0 mt-0.5">
            <ArrowLeftRight size={14} className="text-purple-400" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="text-white font-medium text-sm">Trade</span>
              <span className="text-slate-600 text-xs">{dateStr}</span>
            </div>
            <p className="text-slate-400 text-xs mt-0.5">
              {tx.roster_ids.map((id) => getRosterUser(id)).join(' \u2194 ')}
            </p>
            {addedPlayers.length > 0 && (
              <div className="mt-1.5 flex flex-wrap gap-1">
                {addedPlayers.map((pid) => (
                  <span key={pid} className="text-xs bg-blue-500/15 text-blue-300 border border-blue-500/20 px-2 py-0.5 rounded-full">
                    {getPlayerName(pid)}
                  </span>
                ))}
              </div>
            )}
            {tx.draft_picks.length > 0 && (
              <div className="mt-1 flex flex-wrap gap-1">
                {tx.draft_picks.map((dp, i) => (
                  <span key={i} className="text-xs bg-amber-500/15 text-amber-300 border border-amber-500/20 px-2 py-0.5 rounded-full">
                    {dp.season} Rd {dp.round} pick
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="px-4 py-4 border-b border-white/5 last:border-0">
      <div className="flex items-start gap-3">
        <div className="space-y-1.5 flex-1 min-w-0">
          {addedPlayers.map((pid) => {
            const rId = tx.adds?.[pid] ?? 0;
            return (
              <div key={pid} className="flex items-center gap-2">
                <div className="p-1 bg-green-500/15 rounded shrink-0">
                  <TrendingUp size={12} className="text-green-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-white text-sm">{getPlayerName(pid)}</span>
                  <span className="text-slate-500 text-xs ml-1.5">
                    added by {getRosterUser(rId)}
                    {tx.type === 'waiver' && tx.settings?.waiver_bid != null
                      ? ` ($${tx.settings.waiver_bid})`
                      : ''}
                  </span>
                </div>
                <span className="text-slate-600 text-xs shrink-0">{dateStr}</span>
              </div>
            );
          })}
          {droppedPlayers.map((pid) => {
            const rId = tx.drops?.[pid] ?? 0;
            return (
              <div key={pid} className="flex items-center gap-2">
                <div className="p-1 bg-red-500/15 rounded shrink-0">
                  <TrendingDown size={12} className="text-red-400" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-slate-400 text-sm">{getPlayerName(pid)}</span>
                  <span className="text-slate-500 text-xs ml-1.5">
                    dropped by {getRosterUser(rId)}
                  </span>
                </div>
                {addedPlayers.length === 0 && (
                  <span className="text-slate-600 text-xs shrink-0">{dateStr}</span>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function TransactionsTab({
  leagueId,
  currentWeek,
  rosters,
  users,
  initialTransactions,
  playerCache,
}: {
  leagueId: string;
  currentWeek: number;
  rosters: SleeperRoster[];
  users: SleeperUser[];
  initialTransactions: SleeperTransaction[];
  playerCache: Record<string, SleeperPlayer> | null;
}) {
  const [selectedWeek, setSelectedWeek] = useState(Math.max(1, currentWeek));
  const [transactions, setTransactions] = useState<SleeperTransaction[]>(initialTransactions);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const rosterMap = new Map(rosters.map((r) => [r.roster_id, r]));
  const userMap = new Map(users.map((u) => [u.user_id, u]));

  const fetchTransactions = useCallback(async (week: number) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/sleeper/league?league_id=${leagueId}&week=${week}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: LeagueApiResponse = await res.json();
      setTransactions(data.transactions ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load transactions');
    } finally {
      setLoading(false);
    }
  }, [leagueId]);

  useEffect(() => {
    fetchTransactions(selectedWeek);
  }, [fetchTransactions, selectedWeek]);

  const completed = transactions
    .filter((t) => t.status === 'complete')
    .sort((a, b) => (b.status_updated ?? b.created) - (a.status_updated ?? a.created));

  return (
    <div className="space-y-4">
      {/* Week selector */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setSelectedWeek((w) => Math.max(1, w - 1))}
          disabled={selectedWeek <= 1}
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition text-slate-300"
        >
          <ChevronLeft size={16} />
        </button>
        <span className="text-white text-sm font-medium w-16 text-center">
          Week {selectedWeek}
        </span>
        <button
          onClick={() => setSelectedWeek((w) => Math.min(18, w + 1))}
          disabled={selectedWeek >= 18}
          className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition text-slate-300"
        >
          <ChevronRight size={16} />
        </button>
      </div>

      {error && <p className="text-red-400 text-sm">{error}</p>}

      {loading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      ) : completed.length > 0 ? (
        <div className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
          {completed.map((tx) => (
            <TransactionRow
              key={tx.transaction_id}
              tx={tx}
              userMap={userMap}
              rosterMap={rosterMap}
              playerCache={playerCache}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 text-slate-500 text-sm">
          No transactions for Week {selectedWeek}.
        </div>
      )}
    </div>
  );
}

// ─── Draft Tab ────────────────────────────────────────────────────────────────

function DraftTab({
  drafts,
  leagueId,
  playerCache,
}: {
  drafts: SleeperDraft[];
  leagueId: string;
  playerCache: Record<string, SleeperPlayer> | null;
}) {
  const [picks, setPicks] = useState<SleeperDraftPick[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activeDraft, setActiveDraft] = useState<SleeperDraft | null>(
    drafts.find((d) => d.status === 'complete') ?? drafts[0] ?? null
  );

  const fetchPicks = useCallback(async (draftId: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`https://api.sleeper.app/v1/draft/${draftId}/picks`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: SleeperDraftPick[] = await res.json();
      setPicks(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load picks');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeDraft?.status === 'complete') {
      fetchPicks(activeDraft.draft_id);
    } else {
      setPicks([]);
    }
  }, [activeDraft, fetchPicks]);

  if (drafts.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">No draft found for this league.</div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Draft selector if multiple */}
      {drafts.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {drafts.map((d) => (
            <button
              key={d.draft_id}
              onClick={() => setActiveDraft(d)}
              className={`px-3 py-1.5 rounded-lg text-sm font-medium transition ${
                activeDraft?.draft_id === d.draft_id
                  ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                  : 'bg-white/5 text-slate-400 hover:text-white'
              }`}
            >
              {d.metadata?.name ?? d.type} ({d.season})
            </button>
          ))}
        </div>
      )}

      {/* Draft info */}
      {activeDraft && (
        <div className="flex flex-wrap gap-3">
          <span className="text-xs bg-white/5 text-slate-400 px-2.5 py-1 rounded-full capitalize">
            {activeDraft.type} draft
          </span>
          <span
            className={`text-xs px-2.5 py-1 rounded-full capitalize ${
              activeDraft.status === 'complete'
                ? 'bg-green-500/15 text-green-400'
                : activeDraft.status === 'drafting'
                ? 'bg-amber-500/15 text-amber-400'
                : 'bg-slate-500/15 text-slate-400'
            }`}
          >
            {activeDraft.status}
          </span>
          <span className="text-xs bg-white/5 text-slate-400 px-2.5 py-1 rounded-full">
            {activeDraft.settings.rounds} rounds
          </span>
        </div>
      )}

      {activeDraft?.status !== 'complete' && (
        <div className="text-center py-12 text-slate-500 text-sm">
          Draft not completed yet.
        </div>
      )}

      {error && <p className="text-red-400 text-sm">{error}</p>}

      {loading && (
        <div className="space-y-2">
          {Array.from({ length: 8 }).map((_, i) => (
            <Skeleton key={i} className="h-12 w-full rounded-xl" />
          ))}
        </div>
      )}

      {!loading && !error && picks.length > 0 && (
        <div className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-white/10">
                  <th className="text-left text-slate-500 text-xs font-medium py-2 px-4 w-12">Pick</th>
                  <th className="text-left text-slate-500 text-xs font-medium py-2 px-2 w-12">Rd</th>
                  <th className="text-left text-slate-500 text-xs font-medium py-2 px-2">Player</th>
                  <th className="text-left text-slate-500 text-xs font-medium py-2 px-2">Pos</th>
                  <th className="text-left text-slate-500 text-xs font-medium py-2 px-2">Team</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5">
                {picks.map((pick) => {
                  const isRookie =
                    playerCache?.[pick.player_id]?.years_exp === 0 ||
                    pick.metadata?.years_exp === '0';
                  const pos = pick.metadata?.position ?? playerCache?.[pick.player_id]?.position ?? '?';
                  const team = pick.metadata?.team ?? playerCache?.[pick.player_id]?.team ?? '—';
                  const metaName =
                    `${pick.metadata?.first_name ?? ''} ${pick.metadata?.last_name ?? ''}`.trim();
                  const name =
                    metaName ||
                    (playerCache?.[pick.player_id]?.full_name ?? `#${pick.player_id}`);

                  return (
                    <tr key={pick.pick_no} className="hover:bg-white/3 transition">
                      <td className="py-2.5 px-4 text-slate-400 text-xs font-mono">
                        {pick.pick_no}
                      </td>
                      <td className="py-2.5 px-2 text-slate-500 text-xs font-mono">
                        {pick.round}
                      </td>
                      <td className="py-2.5 px-2">
                        <div className="flex items-center gap-2">
                          <span className="text-white text-sm font-medium">{name}</span>
                          {isRookie && (
                            <span className="text-xs bg-yellow-500/20 text-yellow-300 border border-yellow-500/30 px-1.5 py-0.5 rounded-full flex items-center gap-1">
                              <Zap size={10} />
                              Rookie
                            </span>
                          )}
                          {pick.is_keeper && (
                            <span className="text-xs bg-amber-500/20 text-amber-300 border border-amber-500/30 px-1.5 py-0.5 rounded-full">
                              Keeper
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-2.5 px-2">
                        <span className={`text-xs font-bold px-1.5 py-0.5 rounded ${getPositionColor(pos)}`}>
                          {pos}
                        </span>
                      </td>
                      <td className="py-2.5 px-2 text-slate-500 text-xs">{team}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function LeaguePage({
  params,
}: {
  params: Promise<{ league_id: string }>;
}) {
  const { league_id } = use(params);
  const { username } = useSleeperUsername();

  const [data, setData] = useState<LeagueApiResponse | null>(null);
  const [playerCache, setPlayerCache] = useState<Record<string, SleeperPlayer> | null>(null);
  const [myUserId, setMyUserId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchLeagueData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [leagueRes, userRes] = await Promise.all([
        fetch(`/api/sleeper/league?league_id=${league_id}&week=1`),
        fetch(`/api/sleeper/user?username=${encodeURIComponent(username)}`),
      ]);
      if (!leagueRes.ok) throw new Error(`League API error: HTTP ${leagueRes.status}`);
      if (!userRes.ok) throw new Error(`User API error: HTTP ${userRes.status}`);

      const leagueData: LeagueApiResponse = await leagueRes.json();
      const userData: { user: SleeperUser } = await userRes.json();

      if ('error' in leagueData) throw new Error((leagueData as { error: string }).error);

      setData(leagueData);
      setMyUserId(userData.user.user_id);

      // Fetch player data in background for roster tab
      fetch('/api/sleeper/players?type=all')
        .then((r) => r.json())
        .then((players: Record<string, SleeperPlayer>) => setPlayerCache(players))
        .catch(() => {/* non-critical */});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load league data');
    } finally {
      setLoading(false);
    }
  }, [league_id, username]);

  useEffect(() => {
    fetchLeagueData();
  }, [fetchLeagueData]);

  if (loading) {
    return (
      <div className="space-y-6">
        {/* Header skeleton */}
        <div className="space-y-2">
          <Skeleton className="h-8 w-64" />
          <div className="flex gap-2">
            <Skeleton className="h-5 w-20 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
        </div>
        {/* Tabs skeleton */}
        <Skeleton className="h-10 w-full rounded-lg" />
        {/* Content skeleton */}
        <div className="space-y-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-16 w-full rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-6 max-w-md w-full text-center">
          <AlertCircle className="mx-auto mb-3 text-red-400" size={32} />
          <h2 className="text-white font-semibold mb-1">Failed to load league</h2>
          <p className="text-slate-400 text-sm">{error}</p>
          <button
            onClick={fetchLeagueData}
            className="mt-4 px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 rounded-lg text-sm transition"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const { league, rosters, users, matchups, drafts, transactions, currentWeek } = data;
  const leagueType = getLeagueType(league);
  const scoring = getScoringLabel(league);
  const standings = buildStandings(rosters, users);

  // Find MY roster
  const myRoster = myUserId
    ? rosters.find((r) => r.owner_id === myUserId)
    : undefined;

  const typeBadgeColors: Record<string, string> = {
    Dynasty: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
    Keeper: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
    Redraft: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
  };

  return (
    <div className="space-y-6">
      {/* Back link + Header */}
      <div>
        <Link
          href="/leagues"
          className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-300 text-sm mb-4 transition"
        >
          <ChevronLeft size={15} />
          All Leagues
        </Link>
        <div className="flex items-start gap-4">
          <UserAvatar
            avatarId={league.avatar}
            displayName={league.name}
            size={52}
          />
          <div className="flex-1 min-w-0">
            <h1 className="text-xl md:text-2xl font-bold text-white leading-tight truncate">
              {league.name}
            </h1>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full border font-medium ${typeBadgeColors[leagueType]}`}
              >
                {leagueType}
              </span>
              <span className="text-xs bg-white/5 text-slate-400 border border-white/10 px-2.5 py-0.5 rounded-full">
                {scoring}
              </span>
              <span className="text-xs bg-white/5 text-slate-400 border border-white/10 px-2.5 py-0.5 rounded-full">
                {league.total_rosters} teams
              </span>
              <span className="text-xs bg-white/5 text-slate-400 border border-white/10 px-2.5 py-0.5 rounded-full">
                {league.season}
              </span>
              <span className="text-xs bg-white/5 text-slate-400 border border-white/10 px-2.5 py-0.5 rounded-full capitalize">
                {league.status}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <Tabs defaultValue="standings">
        <TabsList className="w-full justify-start overflow-x-auto flex-nowrap">
          <TabsTrigger value="standings">Standings</TabsTrigger>
          <TabsTrigger value="matchups">Matchups</TabsTrigger>
          <TabsTrigger value="roster">My Roster</TabsTrigger>
          <TabsTrigger value="transactions">Transactions</TabsTrigger>
          <TabsTrigger value="draft">Draft</TabsTrigger>
        </TabsList>

        {/* Standings */}
        <TabsContent value="standings" className="mt-4">
          <div className="bg-[#111827] border border-white/10 rounded-xl overflow-hidden p-4">
            <StandingsTab standings={standings} />
          </div>
        </TabsContent>

        {/* Matchups */}
        <TabsContent value="matchups" className="mt-4">
          <MatchupsTab
            leagueId={league_id}
            currentWeek={currentWeek}
            rosters={rosters}
            users={users}
          />
        </TabsContent>

        {/* Roster */}
        <TabsContent value="roster" className="mt-4">
          <RosterTab
            leagueId={league_id}
            myRoster={myRoster}
            playerCache={playerCache}
          />
        </TabsContent>

        {/* Transactions */}
        <TabsContent value="transactions" className="mt-4">
          <TransactionsTab
            leagueId={league_id}
            currentWeek={currentWeek}
            rosters={rosters}
            users={users}
            initialTransactions={transactions}
            playerCache={playerCache}
          />
        </TabsContent>

        {/* Draft */}
        <TabsContent value="draft" className="mt-4">
          <DraftTab
            drafts={drafts}
            leagueId={league_id}
            playerCache={playerCache}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
