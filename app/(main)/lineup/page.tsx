'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  ExternalLink,
  RefreshCw,
  Users,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { useSleeperUsername } from '@/hooks/useSleeperUsername';
import type {
  SleeperLeague,
  SleeperRoster,
  SleeperUser,
  SleeperPlayer,
  SleeperMatchup,
} from '@/lib/sleeper/types';

// ── Types ──────────────────────────────────────────────────────────────────

interface UserLeaguesResponse {
  leagues: SleeperLeague[];
  currentWeek: number;
}

interface LeagueDataResponse {
  league: SleeperLeague;
  rosters: SleeperRoster[];
  users: SleeperUser[];
  matchups: SleeperMatchup[];
  currentWeek: number;
}

interface EnrichedPlayer {
  player_id: string;
  name: string;
  position: string;
  team: string | null;
  injuryStatus: string | null;
  isStarter: boolean;
  isBench: boolean;
  starterSlot: string | null;
  imageUrl: string;
  points: number | null;
}

interface PlayersByPosition {
  starters: EnrichedPlayer[];
  bench: EnrichedPlayer[];
}

// ── Constants ──────────────────────────────────────────────────────────────

const POSITION_ORDER = ['QB', 'RB', 'WR', 'TE', 'FLEX', 'K', 'DEF', 'IDP', 'DL', 'LB', 'DB'];

const FLEX_SLOTS = new Set(['FLEX', 'SUPER_FLEX', 'REC_FLEX', 'WRRB_FLEX', 'OP']);

const INJURY_CONFIG: Record<string, { label: string; className: string }> = {
  Out: { label: 'OUT', className: 'bg-red-500/20 text-red-400 ring-red-500/30' },
  Doubtful: { label: 'D', className: 'bg-orange-500/20 text-orange-400 ring-orange-500/30' },
  Questionable: { label: 'Q', className: 'bg-yellow-500/20 text-yellow-400 ring-yellow-500/30' },
  IR: { label: 'IR', className: 'bg-red-500/20 text-red-400 ring-red-500/30' },
  PUP: { label: 'PUP', className: 'bg-purple-500/20 text-purple-400 ring-purple-500/30' },
};

function getSleeperPlayerImageUrl(playerId: string): string {
  return `https://sleepercdn.com/content/nfl/players/thumb/${playerId}.jpg`;
}

// ── Helpers ────────────────────────────────────────────────────────────────

function normalizeSlot(slot: string): string {
  if (FLEX_SLOTS.has(slot)) return 'FLEX';
  return slot;
}

function groupPlayersByPosition(players: EnrichedPlayer[]): Map<string, EnrichedPlayer[]> {
  const map = new Map<string, EnrichedPlayer[]>();
  for (const player of players) {
    const pos = player.position;
    if (!map.has(pos)) map.set(pos, []);
    map.get(pos)!.push(player);
  }
  // Sort by defined order
  const sorted = new Map<string, EnrichedPlayer[]>();
  for (const pos of POSITION_ORDER) {
    if (map.has(pos)) sorted.set(pos, map.get(pos)!);
  }
  // Any remaining positions not in order
  for (const [pos, ps] of map) {
    if (!sorted.has(pos)) sorted.set(pos, ps);
  }
  return sorted;
}

function buildRosterContext(
  starters: EnrichedPlayer[],
  bench: EnrichedPlayer[],
  week: number,
  leagueName: string
): string {
  const starterLines = starters
    .map((p) => {
      const injury = p.injuryStatus ? ` [${p.injuryStatus}]` : '';
      return `  ${p.starterSlot ?? p.position}: ${p.name} (${p.position}, ${p.team ?? 'FA'})${injury}`;
    })
    .join('\n');

  const benchLines = bench
    .map((p) => {
      const injury = p.injuryStatus ? ` [${p.injuryStatus}]` : '';
      return `  ${p.name} (${p.position}, ${p.team ?? 'FA'})${injury}`;
    })
    .join('\n');

  return (
    `League: ${leagueName} | Week ${week}\n\nCurrent Starters:\n${starterLines}\n\nBench:\n${benchLines}`
  );
}

// ── Sub-components ─────────────────────────────────────────────────────────

function InjuryBadge({ status }: { status: string | null }) {
  if (!status) return null;
  const config = INJURY_CONFIG[status];
  if (!config) return null;
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-full px-1.5 py-0.5 text-[10px] font-bold ring-1',
        config.className
      )}
    >
      {config.label}
    </span>
  );
}

function PlayerRow({
  player,
  showSlot = false,
}: {
  player: EnrichedPlayer;
  showSlot?: boolean;
}) {
  const [imgError, setImgError] = useState(false);

  const hasInjuryConcern =
    player.injuryStatus === 'Out' || player.injuryStatus === 'IR' || player.injuryStatus === 'PUP';

  return (
    <div
      className={cn(
        'flex items-center gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-white/5',
        hasInjuryConcern && 'opacity-60'
      )}
    >
      {/* Player image */}
      <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-full bg-white/10 ring-1 ring-white/10">
        {!imgError ? (
          <Image
            src={player.imageUrl}
            alt={player.name}
            fill
            className="object-cover object-top"
            onError={() => setImgError(true)}
            unoptimized
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center text-xs font-bold text-slate-500">
            {player.position}
          </div>
        )}
      </div>

      {/* Info */}
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <div className="flex items-center gap-1.5">
          <span className="truncate text-sm font-medium text-white">{player.name}</span>
          <InjuryBadge status={player.injuryStatus} />
        </div>
        <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
          {showSlot && player.starterSlot && (
            <>
              <span className="font-medium text-blue-400">{player.starterSlot}</span>
              <span>·</span>
            </>
          )}
          <span>{player.position}</span>
          {player.team && (
            <>
              <span>·</span>
              <span className="uppercase">{player.team}</span>
            </>
          )}
        </div>
      </div>

      {/* Points (if available) */}
      {player.points !== null && (
        <div className="shrink-0 text-right">
          <span className="text-sm font-semibold text-slate-200">
            {player.points.toFixed(1)}
          </span>
          <span className="ml-0.5 text-[10px] text-slate-500">pts</span>
        </div>
      )}
    </div>
  );
}

function PositionSection({
  title,
  players,
  showSlots = false,
}: {
  title: string;
  players: EnrichedPlayer[];
  showSlots?: boolean;
}) {
  return (
    <div>
      <div className="mb-1 flex items-center gap-2 px-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </span>
        <div className="h-px flex-1 bg-white/5" />
      </div>
      {players.map((player) => (
        <PlayerRow key={player.player_id} player={player} showSlot={showSlots} />
      ))}
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function LineupPage() {
  const router = useRouter();
  const { username } = useSleeperUsername();

  const [leagues, setLeagues] = useState<SleeperLeague[]>([]);
  const [leaguesLoading, setLeaguesLoading] = useState(true);
  const [selectedLeagueId, setSelectedLeagueId] = useState<string>('');
  const [leagueSelectOpen, setLeagueSelectOpen] = useState(false);

  const [week, setWeek] = useState(1);
  const [maxWeek, setMaxWeek] = useState(18);

  const [rosterData, setRosterData] = useState<PlayersByPosition | null>(null);
  const [leagueName, setLeagueName] = useState('');
  const [rosterLoading, setRosterLoading] = useState(false);
  const [rosterError, setRosterError] = useState<string | null>(null);

  // Fetch leagues
  useEffect(() => {
    async function fetchLeagues() {
      try {
        const res = await fetch(`/api/sleeper/user?username=${encodeURIComponent(username)}`);
        if (!res.ok) throw new Error('Failed');
        const data: UserLeaguesResponse = await res.json();
        setLeagues(data.leagues ?? []);
        setWeek(data.currentWeek ?? 1);
        setMaxWeek(data.currentWeek ?? 18);
      } catch {
        // ignore
      } finally {
        setLeaguesLoading(false);
      }
    }
    fetchLeagues();
  }, [username]);

  // Fetch roster when league/week changes
  const fetchRoster = useCallback(async () => {
    if (!selectedLeagueId) return;
    setRosterLoading(true);
    setRosterError(null);

    try {
      const [leagueRes, playersRes] = await Promise.all([
        fetch(`/api/sleeper/league?league_id=${selectedLeagueId}&week=${week}`),
        fetch('/api/sleeper/players'),
      ]);

      if (!leagueRes.ok) throw new Error('Failed to fetch league data');

      const leagueData: LeagueDataResponse = await leagueRes.json();
      const allPlayers: Record<string, SleeperPlayer> = playersRes.ok
        ? await playersRes.json()
        : {};

      const selectedUser = leagueData.users.find(
        (u) => u.username?.toLowerCase() === username.toLowerCase()
      );

      const davidsRoster = selectedUser
        ? leagueData.rosters.find((r) => r.owner_id === selectedUser.user_id)
        : leagueData.rosters[0]; // fallback to first roster

      if (!davidsRoster) {
        setRosterError('Could not find your roster in this league.');
        return;
      }

      setLeagueName(leagueData.league.name);

      // Build matchup points map for this week
      const pointsMap = new Map<string, number>();
      const davidsMatchup = leagueData.matchups?.find(
        (m: SleeperMatchup) => m.roster_id === davidsRoster.roster_id
      );
      if (davidsMatchup?.players_points) {
        for (const [pid, pts] of Object.entries(davidsMatchup.players_points)) {
          pointsMap.set(pid, pts);
        }
      }

      const starterSet = new Set(davidsRoster.starters ?? []);
      const rosterSlots = leagueData.league.roster_positions ?? [];

      // Build slot assignment: map player_id -> slot label
      const slotMap = new Map<string, string>();
      const starterIds = davidsRoster.starters ?? [];
      for (let i = 0; i < starterIds.length; i++) {
        const pid = starterIds[i];
        const slot = rosterSlots[i] ?? '';
        if (pid && pid !== '0') {
          slotMap.set(pid, normalizeSlot(slot));
        }
      }

      const allPlayerIds = [
        ...(davidsRoster.players ?? []),
        ...(davidsRoster.reserve ?? []),
        ...(davidsRoster.taxi ?? []),
      ].filter((id, idx, arr) => id && arr.indexOf(id) === idx);

      const enriched: EnrichedPlayer[] = allPlayerIds.map((pid) => {
        const p = allPlayers[pid];
        const isStarter = starterSet.has(pid);
        return {
          player_id: pid,
          name: p ? (p.full_name ?? `${p.first_name} ${p.last_name}`) : `Player ${pid}`,
          position: p?.position ?? 'N/A',
          team: p?.team ?? null,
          injuryStatus: p?.injury_status ?? null,
          isStarter,
          isBench: !isStarter,
          starterSlot: slotMap.get(pid) ?? null,
          imageUrl: getSleeperPlayerImageUrl(pid),
          points: pointsMap.has(pid) ? pointsMap.get(pid)! : null,
        };
      });

      const starters = enriched
        .filter((p) => p.isStarter)
        .sort((a, b) => {
          const ai = POSITION_ORDER.indexOf(a.starterSlot ?? a.position);
          const bi = POSITION_ORDER.indexOf(b.starterSlot ?? b.position);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });

      const bench = enriched
        .filter((p) => p.isBench)
        .sort((a, b) => {
          const ai = POSITION_ORDER.indexOf(a.position);
          const bi = POSITION_ORDER.indexOf(b.position);
          return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
        });

      setRosterData({ starters, bench });
    } catch (err) {
      setRosterError(err instanceof Error ? err.message : 'Failed to load roster');
    } finally {
      setRosterLoading(false);
    }
  }, [selectedLeagueId, week, username]);

  useEffect(() => {
    if (selectedLeagueId) fetchRoster();
  }, [selectedLeagueId, week, fetchRoster]);

  function handleAskAI() {
    if (!rosterData || !selectedLeagueId) return;
    const context = buildRosterContext(
      rosterData.starters,
      rosterData.bench,
      week,
      leagueName
    );
    const prompt = `Please optimize my lineup for Week ${week}. Here are my players:\n\n${context}`;
    // Navigate to assistant with the prompt encoded in search params
    router.push(`/assistant?prompt=${encodeURIComponent(prompt)}`);
  }

  const selectedLeague = leagues.find((l) => l.league_id === selectedLeagueId);

  const startersByPosition = rosterData
    ? groupPlayersByPosition(rosterData.starters)
    : new Map<string, EnrichedPlayer[]>();

  const benchByPosition = rosterData
    ? groupPlayersByPosition(rosterData.bench)
    : new Map<string, EnrichedPlayer[]>();

  // Total starters points
  const totalPoints =
    rosterData?.starters.reduce((sum, p) => sum + (p.points ?? 0), 0) ?? 0;

  const hasPoints = rosterData?.starters.some((p) => p.points !== null) ?? false;

  return (
    <div className="space-y-6">
      {/* ── Page header ── */}
      <div className="flex flex-col gap-1">
        <h1 className="text-xl font-bold text-white">Lineup Optimizer</h1>
        <p className="text-sm text-slate-500">Manage your weekly starters with AI insights</p>
      </div>

      {/* ── Controls row ── */}
      <div className="flex flex-wrap items-center gap-3">
        {/* League selector */}
        <div className="relative">
          <button
            onClick={() => setLeagueSelectOpen((o) => !o)}
            className={cn(
              'flex items-center gap-2 rounded-xl border px-3 py-2 text-sm transition-colors',
              selectedLeague
                ? 'border-blue-500/40 bg-blue-500/10 text-blue-300 hover:bg-blue-500/20'
                : 'border-white/10 bg-[#111827] text-slate-400 hover:bg-white/5 hover:text-slate-300'
            )}
          >
            <Users size={15} />
            {leaguesLoading ? (
              <Skeleton className="h-4 w-24" />
            ) : (
              <>
                <span className="max-w-[160px] truncate">
                  {selectedLeague ? selectedLeague.name : 'Select a league'}
                </span>
                <ChevronDown
                  size={14}
                  className={cn('text-slate-500 transition-transform', leagueSelectOpen && 'rotate-180')}
                />
              </>
            )}
          </button>

          {leagueSelectOpen && !leaguesLoading && (
            <div className="absolute left-0 top-full z-50 mt-1 w-64 overflow-hidden rounded-xl border border-white/10 bg-[#111827] shadow-xl">
              {leagues.length === 0 ? (
                <p className="px-3 py-3 text-xs text-slate-500">No leagues found</p>
              ) : (
                leagues.map((league) => (
                  <button
                    key={league.league_id}
                    onClick={() => {
                      setSelectedLeagueId(league.league_id);
                      setLeagueSelectOpen(false);
                    }}
                    className={cn(
                      'flex w-full flex-col gap-0.5 px-3 py-2.5 text-left text-sm transition-colors hover:bg-white/5',
                      selectedLeagueId === league.league_id
                        ? 'text-blue-400'
                        : 'text-slate-300'
                    )}
                  >
                    <span className="truncate font-medium">{league.name}</span>
                    <span className="text-[11px] text-slate-500">
                      {league.settings.type === 2 ? 'Dynasty' : 'Redraft'} · {league.total_rosters} teams
                    </span>
                  </button>
                ))
              )}
            </div>
          )}
        </div>

        {/* Week selector */}
        <div className="flex items-center gap-1 rounded-xl border border-white/10 bg-[#111827]">
          <button
            onClick={() => setWeek((w) => Math.max(1, w - 1))}
            disabled={week <= 1}
            className="flex h-9 w-9 items-center justify-center rounded-l-xl text-slate-400 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-30"
          >
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-[70px] text-center text-sm font-medium text-slate-200">
            Week {week}
          </span>
          <button
            onClick={() => setWeek((w) => Math.min(maxWeek, w + 1))}
            disabled={week >= maxWeek}
            className="flex h-9 w-9 items-center justify-center rounded-r-xl text-slate-400 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-30"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Refresh */}
        {selectedLeagueId && (
          <button
            onClick={fetchRoster}
            disabled={rosterLoading}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-[#111827] text-slate-400 transition-colors hover:bg-white/5 hover:text-white disabled:opacity-40"
            title="Refresh"
          >
            <RefreshCw size={15} className={cn(rosterLoading && 'animate-spin')} />
          </button>
        )}
      </div>

      {/* ── Empty / loading / error states ── */}
      {!selectedLeagueId && (
        <div className="flex flex-col items-center justify-center gap-3 rounded-2xl border border-white/10 bg-[#111827] py-16 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/10 text-2xl ring-1 ring-blue-500/20">
            🏈
          </div>
          <div>
            <p className="font-medium text-slate-300">Select a league to get started</p>
            <p className="mt-1 text-sm text-slate-500">
              Your roster and starters will appear here
            </p>
          </div>
        </div>
      )}

      {selectedLeagueId && rosterLoading && (
        <div className="space-y-3">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 px-3 py-2.5">
              <Skeleton className="h-10 w-10 rounded-full" />
              <div className="flex-1 space-y-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedLeagueId && rosterError && (
        <div className="rounded-2xl border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400">
          {rosterError}
        </div>
      )}

      {/* ── Roster display ── */}
      {selectedLeagueId && rosterData && !rosterLoading && (
        <div className="space-y-4">
          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-3">
            <Button
              onClick={handleAskAI}
              className="flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-500"
            >
              <Sparkles size={15} />
              Ask AI to Optimize
            </Button>
            <Button
              variant="outline"
              onClick={() => router.push('/assistant')}
              className="flex items-center gap-2 border-white/10 bg-transparent text-slate-300 hover:bg-white/5 hover:text-white"
            >
              <ExternalLink size={14} />
              View in AI Expert
            </Button>

            {hasPoints && (
              <div className="ml-auto text-right">
                <p className="text-xs text-slate-500">Projected</p>
                <p className="text-lg font-bold text-blue-400">{totalPoints.toFixed(1)} pts</p>
              </div>
            )}
          </div>

          {/* Starters */}
          <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111827]">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
              <h2 className="text-sm font-semibold text-white">Starting Lineup</h2>
              <Badge variant="outline" className="border-blue-500/30 text-blue-400">
                {rosterData.starters.length} starters
              </Badge>
            </div>
            <div className="py-2">
              {/* Show injury warnings first */}
              {rosterData.starters.some(
                (p) => p.injuryStatus === 'Out' || p.injuryStatus === 'IR'
              ) && (
                <div className="mx-3 mb-3 flex items-center gap-2 rounded-lg bg-red-500/10 px-3 py-2 text-xs text-red-400 ring-1 ring-red-500/20">
                  <span>⚠️</span>
                  <span>
                    You have injured starters — check your lineup before kickoff!
                  </span>
                </div>
              )}

              {Array.from(startersByPosition.entries()).map(([pos, players]) => (
                <PositionSection
                  key={pos}
                  title={pos}
                  players={players}
                  showSlots
                />
              ))}

              {rosterData.starters.length === 0 && (
                <p className="px-4 py-6 text-center text-sm text-slate-500">
                  No starters found for this week
                </p>
              )}
            </div>
          </div>

          {/* Bench */}
          {rosterData.bench.length > 0 && (
            <div className="overflow-hidden rounded-2xl border border-white/10 bg-[#111827]">
              <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
                <h2 className="text-sm font-semibold text-white">Bench</h2>
                <Badge variant="outline" className="border-white/20 text-slate-400">
                  {rosterData.bench.length} players
                </Badge>
              </div>
              <div className="py-2">
                {Array.from(benchByPosition.entries()).map(([pos, players]) => (
                  <PositionSection key={pos} title={pos} players={players} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
