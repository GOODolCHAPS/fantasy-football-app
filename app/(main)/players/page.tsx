'use client';

import { useEffect, useState, useMemo, useRef } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Search, TrendingUp, ChevronDown, ChevronUp, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { NFL_STADIUMS, NFL_TEAM_NAMES, POSITION_COLORS } from '@/lib/stadiums';
import {
  getCompareVerdict,
  getPlayerEdgeSignals,
  getReliabilityTier,
  getWaiverScore,
} from '@/lib/edge/scoring';
import type { FitProfile, PlayerDelta } from '@/lib/edge/types';
import { normalizeNameForMatching } from '@/lib/edge/udk';

interface SleeperPlayer {
  player_id: string;
  first_name: string;
  last_name: string;
  full_name?: string;
  position: string;
  team: string | null;
  status: string;
  injury_status: string | null;
  injury_body_part?: string | null;
  college?: string;
  age?: number;
  height?: string;
  weight?: string;
  years_exp?: number;
  depth_chart_position?: string | null;
  depth_chart_order?: number | null;
  active?: boolean;
  search_rank?: number;
}

interface TrendingPlayer {
  player_id: string;
  count: number;
}

interface TeamInsight {
  team: string;
  teamName: string;
  playerCount: number;
  healthyRate: number;
  avgExperience: number;
  dome: boolean;
  stadium: string;
  city: string;
}
interface PlayerAdvancedInsight {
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

interface TeamAdvancedInsight {
  team: string;
  games: number;
  pointsPg: number;
  passRate: number;
  playsPg: number;
  passEpaPg: number;
  rushEpaPg: number;
  sleeperTags: string[];
}

type PlayerDeltaWithPlayer = {
  player: SleeperPlayer;
  changes: string[];
};

interface UdkRow {
  rank?: number;
  playerName: string;
  normalizedName: string;
  team?: string;
  position?: string;
  tier?: string;
}

interface UdkPayload {
  updatedAt: string | null;
  rowCount: number;
  headers: string[];
  rows: UdkRow[];
}

const POSITIONS = ['All', 'QB', 'RB', 'WR', 'TE', 'K'] as const;
type Position = (typeof POSITIONS)[number];

const INJURY_CONFIG: Record<string, { label: string; className: string }> = {
  Out: { label: 'Out', className: 'bg-red-500/20 text-red-400 border-red-500/30' },
  Doubtful: { label: 'Doubtful', className: 'bg-red-400/20 text-red-300 border-red-400/30' },
  Questionable: { label: 'Questionable', className: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
  'Injured Reserve': { label: 'IR', className: 'bg-red-700/20 text-red-300 border-red-700/30' },
  'Physically Unable to Perform': { label: 'PUP', className: 'bg-orange-500/20 text-orange-400 border-orange-500/30' },
};

function getInjuryConfig(status: string | null) {
  if (!status) return null;
  return INJURY_CONFIG[status] ?? { label: status, className: 'bg-orange-500/20 text-orange-400 border-orange-500/30' };
}

function getPositionClass(pos: string): string {
  return POSITION_COLORS[pos] ?? 'bg-gray-500';
}

function PlayerPhoto({ playerId, name }: { playerId: string; name: string }) {
  const [errored, setErrored] = useState(false);
  const initials = name
    .split(' ')
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  if (errored) {
    return (
      <div className="w-12 h-12 rounded-full bg-white/10 flex items-center justify-center shrink-0">
        <span className="text-white/60 text-xs font-bold">{initials}</span>
      </div>
    );
  }

  return (
    <img
      src={`https://sleepercdn.com/content/nfl/players/thumb/${playerId}.jpg`}
      alt={name}
      className="w-12 h-12 rounded-full object-cover bg-white/10 shrink-0"
      onError={() => setErrored(true)}
    />
  );
}

function PlayerCard({
  player,
  trendingCount,
  advancedInsight,
}: {
  player: SleeperPlayer;
  trendingCount?: number;
  advancedInsight?: PlayerAdvancedInsight;
}) {
  const [expanded, setExpanded] = useState(false);
  const name = player.full_name ?? `${player.first_name} ${player.last_name}`;
  const injury = getInjuryConfig(player.injury_status);
  const posClass = getPositionClass(player.position);
  const edge = getPlayerEdgeSignals(player, trendingCount);
  const reliabilityTier = getReliabilityTier(edge.reliability);

  return (
    <Card className="bg-[#111827] border border-white/10 hover:border-white/20 transition-colors">
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <PlayerPhoto playerId={player.player_id} name={name} />

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-white font-semibold text-sm truncate">{name}</span>
              {trendingCount !== undefined && (
                <span className="inline-flex items-center gap-0.5 text-[10px] text-emerald-400 bg-emerald-400/10 px-1.5 py-0.5 rounded-full border border-emerald-400/20 shrink-0">
                  <TrendingUp className="w-2.5 h-2.5" />
                  +{trendingCount}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
              {/* Position badge */}
              <span
                className={`inline-block text-white text-[10px] font-bold px-1.5 py-0.5 rounded ${posClass}`}
              >
                {player.position}
              </span>

              {/* Team */}
              {player.team && (
                <span className="text-white/50 text-xs">{player.team}</span>
              )}

              {/* Status */}
              {player.status && player.status !== 'Active' && (
                <Badge className="text-[10px] bg-white/10 text-white/50 border-white/10 px-1.5 py-0 h-auto">
                  {player.status}
                </Badge>
              )}

              {/* Injury */}
              {injury && (
                <Badge
                  className={`text-[10px] border px-1.5 py-0 h-auto ${injury.className}`}
                >
                  {injury.label}
                </Badge>
              )}

              <Badge className="text-[10px] bg-indigo-500/15 text-indigo-300 border-indigo-500/30 px-1.5 py-0 h-auto">
                Conf {edge.confidence}
              </Badge>
              <Badge className="text-[10px] bg-white/10 text-white/70 border-white/20 px-1.5 py-0 h-auto">
                Upside {edge.upside}
              </Badge>
            </div>

            {/* College / Age / Experience */}
            <div className="flex items-center gap-2 mt-1 text-white/30 text-[11px] flex-wrap">
              {player.college && <span>{player.college}</span>}
              {player.age && (
                <>
                  {player.college && <span>·</span>}
                  <span>Age {player.age}</span>
                </>
              )}
              {player.years_exp !== undefined && (
                <>
                  <span>·</span>
                  <span>{player.years_exp === 0 ? 'Rookie' : `${player.years_exp}yr`}</span>
                </>
              )}
            </div>
          </div>

          {/* Expand toggle */}
          <button
            onClick={() => setExpanded((v) => !v)}
            className="text-white/30 hover:text-white/60 transition-colors p-1 shrink-0"
            aria-label={expanded ? 'Collapse' : 'Expand'}
          >
            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>
        </div>

        {/* Expanded details */}
        {expanded && (
          <div className="mt-3 pt-3 border-t border-white/10 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs">
            <div className="flex justify-between">
              <span className="text-white/40">Reliability</span>
              <span className={reliabilityTier.className}>
                {reliabilityTier.label} ({edge.reliability})
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-white/40">Edge Confidence</span>
              <span className="text-indigo-300">{edge.confidence}/100</span>
            </div>
            {player.height && (
              <div className="flex justify-between">
                <span className="text-white/40">Height</span>
                <span className="text-white/70">{player.height}</span>
              </div>
            )}
            {player.weight && (
              <div className="flex justify-between">
                <span className="text-white/40">Weight</span>
                <span className="text-white/70">{player.weight} lbs</span>
              </div>
            )}
            {player.depth_chart_position && (
              <div className="flex justify-between">
                <span className="text-white/40">Depth Chart</span>
                <span className="text-white/70">
                  {player.depth_chart_position}
                  {player.depth_chart_order ? ` #${player.depth_chart_order}` : ''}
                </span>
              </div>
            )}
            {player.years_exp !== undefined && (
              <div className="flex justify-between">
                <span className="text-white/40">Experience</span>
                <span className="text-white/70">
                  {player.years_exp === 0 ? 'Rookie' : `${player.years_exp} year${player.years_exp !== 1 ? 's' : ''}`}
                </span>
              </div>
            )}
            {player.status && (
              <div className="flex justify-between col-span-2">
                <span className="text-white/40">Status</span>
                <span className="text-white/70">{player.status}</span>
              </div>
            )}
            {player.injury_body_part && (
              <div className="flex justify-between col-span-2">
                <span className="text-white/40">Injury</span>
                <span className="text-orange-400">{player.injury_body_part}</span>
              </div>
            )}
            {advancedInsight && (
              <>
                <div className="flex justify-between col-span-2">
                  <span className="text-white/40">Recent FP / G</span>
                  <span className="text-white/70">{advancedInsight.fpPg}</span>
                </div>
                <div className="flex justify-between col-span-2">
                  <span className="text-white/40">Opportunity / G</span>
                  <span className="text-white/70">{advancedInsight.volumePg}</span>
                </div>
                <div className="flex justify-between col-span-2">
                  <span className="text-white/40">Efficiency</span>
                  <span className="text-white/70">{advancedInsight.efficiency} yds/touch</span>
                </div>
                <div className="flex justify-between col-span-2">
                  <span className="text-white/40">Volatility</span>
                  <span className="text-white/70">{advancedInsight.volatility}</span>
                </div>
                {advancedInsight.sleeperTags.length > 0 && (
                  <div className="col-span-2 flex items-start gap-2 flex-wrap pt-1">
                    <span className="text-white/40">Sleeper Signals</span>
                    {advancedInsight.sleeperTags.map((tag) => (
                      <Badge
                        key={tag}
                        className="text-[10px] bg-emerald-500/15 text-emerald-300 border-emerald-500/30 px-1.5 py-0 h-auto"
                      >
                        {tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PlayerSkeleton() {
  return (
    <Card className="bg-[#111827] border border-white/10">
      <CardContent className="p-4">
        <div className="flex items-center gap-3">
          <Skeleton className="w-12 h-12 rounded-full bg-white/10 shrink-0" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-32 bg-white/10" />
            <Skeleton className="h-3 w-24 bg-white/10" />
            <Skeleton className="h-3 w-40 bg-white/10" />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export default function PlayersPage() {
  const [allPlayers, setAllPlayers] = useState<SleeperPlayer[]>([]);
  const [trending, setTrending] = useState<TrendingPlayer[]>([]);
  const [loadingPlayers, setLoadingPlayers] = useState(true);
  const [loadingTrending, setLoadingTrending] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [positionFilter, setPositionFilter] = useState<Position>('All');
  const [deltas, setDeltas] = useState<PlayerDeltaWithPlayer[]>([]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareA, setCompareA] = useState<string>('');
  const [compareB, setCompareB] = useState<string>('');
  const [fitProfile, setFitProfile] = useState<FitProfile>('Balanced');
  const [udkData, setUdkData] = useState<UdkPayload>({
    updatedAt: null,
    rowCount: 0,
    headers: [],
    rows: [],
  });
  const [udkUploading, setUdkUploading] = useState(false);
  const [udkError, setUdkError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [advancedPlayers, setAdvancedPlayers] = useState<Record<string, PlayerAdvancedInsight>>({});
  const [advancedTeams, setAdvancedTeams] = useState<Record<string, TeamAdvancedInsight>>({});
  const [advancedRange, setAdvancedRange] = useState<string>('');
  const [selectedTeam, setSelectedTeam] = useState<TeamInsight | null>(null);

  // Fetch players
  useEffect(() => {
    async function load() {
      try {
        setLoadingPlayers(true);
        const res = await fetch('/api/sleeper/players');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: Record<string, SleeperPlayer> = await res.json();
        const players = Object.values(data).filter(
          (p) => p.active && ['QB', 'RB', 'WR', 'TE', 'K'].includes(p.position)
        );
        // Sort by search_rank ascending, fallback alphabetically
        players.sort((a, b) => {
          if (a.search_rank && b.search_rank) return a.search_rank - b.search_rank;
          if (a.search_rank) return -1;
          if (b.search_rank) return 1;
          const na = a.full_name ?? `${a.first_name} ${a.last_name}`;
          const nb = b.full_name ?? `${b.first_name} ${b.last_name}`;
          return na.localeCompare(nb);
        });
        setAllPlayers(players);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load players');
      } finally {
        setLoadingPlayers(false);
      }
    }
    load();
  }, []);

  useEffect(() => {
    async function loadAdvanced() {
      try {
        const res = await fetch('/api/edge/advanced-stats', { cache: 'no-store' });
        if (!res.ok) return;
        const data: {
          recentWeeks: [number, number];
          players: Record<string, PlayerAdvancedInsight>;
          teams: Record<string, TeamAdvancedInsight>;
        } = await res.json();
        setAdvancedPlayers(data.players);
        setAdvancedTeams(data.teams);
        setAdvancedRange(`Weeks ${data.recentWeeks[0]}-${data.recentWeeks[1]}`);
      } catch {
        // Best-effort free source enhancement.
      }
    }
    loadAdvanced();
  }, []);

  // Fetch trending
  useEffect(() => {
    async function load() {
      try {
        setLoadingTrending(true);
        const res = await fetch('/api/sleeper/players?type=trending&direction=add');
        if (!res.ok) return;
        const data: TrendingPlayer[] = await res.json();
        setTrending(data);
      } catch {
        // Trending is non-critical
      } finally {
        setLoadingTrending(false);
      }
    }
    load();
  }, []);

  const trendingMap = useMemo(() => {
    const map = new Map<string, number>();
    trending.forEach((t) => map.set(t.player_id, t.count));
    return map;
  }, [trending]);

  const reliabilityMetrics = useMemo(() => {
    if (allPlayers.length === 0) {
      return {
        activeRate: 0,
        healthyRate: 0,
        withTeamRate: 0,
        dataCompleteness: 0,
      };
    }
    const activeCount = allPlayers.filter((p) => p.active).length;
    const healthyCount = allPlayers.filter((p) => !p.injury_status && p.status === 'Active').length;
    const withTeamCount = allPlayers.filter((p) => Boolean(p.team)).length;
    const completeBioCount = allPlayers.filter((p) => p.age && p.height && p.weight).length;
    return {
      activeRate: Math.round((activeCount / allPlayers.length) * 100),
      healthyRate: Math.round((healthyCount / allPlayers.length) * 100),
      withTeamRate: Math.round((withTeamCount / allPlayers.length) * 100),
      dataCompleteness: Math.round((completeBioCount / allPlayers.length) * 100),
    };
  }, [allPlayers]);

  const teamInsights = useMemo(() => {
    const byTeam = new Map<string, SleeperPlayer[]>();
    allPlayers.forEach((player) => {
      if (!player.team) return;
      const teamPlayers = byTeam.get(player.team) ?? [];
      teamPlayers.push(player);
      byTeam.set(player.team, teamPlayers);
    });

    const insights: TeamInsight[] = [];
    byTeam.forEach((players, teamCode) => {
      const stadium = NFL_STADIUMS[teamCode];
      const healthyCount = players.filter((p) => !p.injury_status && p.status === 'Active').length;
      const expPlayers = players.filter((p) => p.years_exp !== undefined);
      const totalExp = expPlayers.reduce((sum, p) => sum + (p.years_exp ?? 0), 0);
      insights.push({
        team: teamCode,
        teamName: NFL_TEAM_NAMES[teamCode] ?? teamCode,
        playerCount: players.length,
        healthyRate: Math.round((healthyCount / players.length) * 100),
        avgExperience: expPlayers.length > 0 ? Number((totalExp / expPlayers.length).toFixed(1)) : 0,
        dome: stadium?.isDome ?? false,
        stadium: stadium?.name ?? 'Unknown stadium',
        city: stadium ? `${stadium.city}, ${stadium.state}` : 'Unknown location',
      });
    });

    return insights.sort((a, b) => {
      if (b.healthyRate !== a.healthyRate) return b.healthyRate - a.healthyRate;
      return b.playerCount - a.playerCount;
    });
  }, [allPlayers]);

  const comparePool = useMemo(() => {
    return allPlayers.slice(0, 120);
  }, [allPlayers]);

  const comparePlayerA = useMemo(() => {
    return comparePool.find((p) => p.player_id === compareA) ?? null;
  }, [comparePool, compareA]);

  const comparePlayerB = useMemo(() => {
    return comparePool.find((p) => p.player_id === compareB) ?? null;
  }, [comparePool, compareB]);

  const waiverBoard = useMemo(() => {
    const udkByName = new Map<string, UdkRow>();
    udkData.rows.forEach((row) => {
      udkByName.set(row.normalizedName, row);
    });
    return allPlayers
      .filter((p) => p.active && ['QB', 'RB', 'WR', 'TE', 'K'].includes(p.position))
      .map((p) => ({
        player: p,
        score: (() => {
          const baseScore = getWaiverScore(p, trendingMap.get(p.player_id), fitProfile);
          const fullName = p.full_name ?? `${p.first_name} ${p.last_name}`;
          const match = udkByName.get(normalizeNameForMatching(fullName));
          if (!match?.rank) return baseScore;
          const udkScore = Math.max(1, 100 - match.rank);
          return Math.round(baseScore * 0.72 + udkScore * 0.28);
        })(),
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);
  }, [allPlayers, trendingMap, fitProfile, udkData.rows]);

  useEffect(() => {
    async function loadUdk() {
      try {
        const res = await fetch('/api/edge/udk?namespace=players-default', { cache: 'no-store' });
        if (!res.ok) return;
        const data: UdkPayload = await res.json();
        setUdkData(data);
      } catch {
        // Non-critical enhancement.
      }
    }
    loadUdk();
  }, []);

  useEffect(() => {
    if (allPlayers.length === 0) return;
    async function loadChanges() {
      try {
        const res = await fetch('/api/edge/changes', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            namespace: 'players-default',
            players: allPlayers,
          }),
        });
        if (!res.ok) return;
        const data: { changes: PlayerDelta[] } = await res.json();
        const withPlayers = data.changes
          .map((change) => ({
            player: allPlayers.find((p) => p.player_id === change.player_id),
            changes: change.changes,
          }))
          .filter((item): item is PlayerDeltaWithPlayer => Boolean(item.player));
        setDeltas(withPlayers);
      } catch {
        // Non-critical edge feature.
      }
    }
    loadChanges();
  }, [allPlayers]);

  async function handleUdkFile(file: File) {
    setUdkUploading(true);
    setUdkError(null);
    try {
      const formData = new FormData();
      formData.append('namespace', 'players-default');
      formData.append('file', file);
      const res = await fetch('/api/edge/udk', { method: 'POST', body: formData });
      const data = await res.json();
      if (!res.ok) {
        setUdkError(data?.error ?? 'Failed to import UDK CSV');
        return;
      }
      setUdkData(data as UdkPayload);
    } catch {
      setUdkError('Failed to upload UDK CSV');
    } finally {
      setUdkUploading(false);
    }
  }

  useEffect(() => {
    if (compareA || compareB || comparePool.length === 0) return;
    setCompareA(comparePool[0]?.player_id ?? '');
    setCompareB(comparePool[1]?.player_id ?? '');
  }, [compareA, compareB, comparePool]);

  const trendingPlayers = useMemo(() => {
    return trending
      .slice(0, 10)
      .map((t) => allPlayers.find((p) => p.player_id === t.player_id))
      .filter((p): p is SleeperPlayer => p !== undefined);
  }, [trending, allPlayers]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const isSearching = query.length > 0;
    const isFiltering = positionFilter !== 'All';

    let result = allPlayers;

    if (isFiltering) {
      result = result.filter((p) => p.position === positionFilter);
    }

    if (isSearching) {
      result = result.filter((p) => {
        const name = (p.full_name ?? `${p.first_name} ${p.last_name}`).toLowerCase();
        return (
          name.includes(query) ||
          (p.team?.toLowerCase() ?? '').includes(query) ||
          (p.college?.toLowerCase() ?? '').includes(query)
        );
      });
    }

    // Default: show top 50; if searching/filtering show all matches
    if (!isSearching && !isFiltering) {
      return result.slice(0, 50);
    }

    return result;
  }, [allPlayers, search, positionFilter]);

  const isSearching = search.trim().length > 0 || positionFilter !== 'All';

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl md:text-3xl font-bold text-white">Players</h1>
        <p className="text-white/50 text-sm">NFL player stats, search, and fantasy insights</p>
      </div>

      {/* Search bar */}
      <div className="relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-white/30" />
        <input
          type="text"
          placeholder="Search players by name, team, or college…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full bg-[#111827] border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-white/30 focus:ring-0 transition-colors"
        />
        {search && (
          <button
            onClick={() => setSearch('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-white/30 hover:text-white/60 transition-colors text-lg leading-none"
          >
            ×
          </button>
        )}
      </div>

      {/* Position filter tabs */}
      <div className="flex gap-1 flex-wrap">
        {POSITIONS.map((pos) => (
          <button
            key={pos}
            onClick={() => setPositionFilter(pos)}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors ${
              positionFilter === pos
                ? pos === 'All'
                  ? 'bg-white/20 text-white'
                  : `${getPositionClass(pos)} text-white`
                : 'text-white/50 hover:text-white/70 hover:bg-white/5'
            }`}
          >
            {pos}
          </button>
        ))}
      </div>

      {/* Error state */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* Edge Hub */}
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-white font-semibold text-sm">Edge Hub</h2>
          <Badge className="bg-indigo-500/10 text-indigo-300 border-indigo-500/30 text-[10px]">
            Reliability + Team Intel
          </Badge>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Card className="bg-[#111827] border border-white/10">
            <CardContent className="p-3">
              <p className="text-white/40 text-[11px]">Active Player Rate</p>
              <p className="text-white text-lg font-semibold mt-1">{reliabilityMetrics.activeRate}%</p>
            </CardContent>
          </Card>
          <Card className="bg-[#111827] border border-white/10">
            <CardContent className="p-3">
              <p className="text-white/40 text-[11px]">Healthy Signal Rate</p>
              <p className="text-emerald-400 text-lg font-semibold mt-1">{reliabilityMetrics.healthyRate}%</p>
            </CardContent>
          </Card>
          <Card className="bg-[#111827] border border-white/10">
            <CardContent className="p-3">
              <p className="text-white/40 text-[11px]">Team Mapping Coverage</p>
              <p className="text-white text-lg font-semibold mt-1">{reliabilityMetrics.withTeamRate}%</p>
            </CardContent>
          </Card>
          <Card className="bg-[#111827] border border-white/10">
            <CardContent className="p-3">
              <p className="text-white/40 text-[11px]">Bio Completeness</p>
              <p className="text-white text-lg font-semibold mt-1">{reliabilityMetrics.dataCompleteness}%</p>
            </CardContent>
          </Card>
        </div>

        <Card className="bg-[#111827] border border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div>
                <h3 className="text-white text-sm font-semibold">UDK Semi-Auto Import</h3>
                <p className="text-white/40 text-xs mt-0.5">
                  Upload the latest UDK CSV, then scores update automatically.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleUdkFile(file);
                    e.currentTarget.value = '';
                  }}
                />
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white"
                  disabled={udkUploading}
                >
                  {udkUploading ? 'Importing...' : 'Import UDK CSV'}
                </Button>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 flex-wrap text-xs">
              <Badge className="bg-white/10 text-white/70 border-white/20">
                {udkData.rowCount} rows loaded
              </Badge>
              <Badge className="bg-white/10 text-white/70 border-white/20">
                Last update: {udkData.updatedAt ? new Date(udkData.updatedAt).toLocaleString() : 'Never'}
              </Badge>
            </div>
            {udkError && <p className="text-red-400 text-xs mt-2">{udkError}</p>}
          </CardContent>
        </Card>

        <Card className="bg-[#111827] border border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-white text-sm font-semibold">NFL Team Health + Environment</h3>
              <span className="text-white/40 text-xs">Top 8 by healthy rate</span>
            </div>
            <div className="space-y-2">
              {teamInsights.slice(0, 8).map((team) => (
                <div
                  key={team.team}
                  className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-white text-sm truncate">{team.teamName}</p>
                    <p className="text-white/40 text-[11px] truncate">
                      {team.city} · {team.stadium} · {team.dome ? 'Dome' : 'Outdoor'}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-emerald-400 text-sm font-semibold">{team.healthyRate}% healthy</p>
                    <p className="text-white/40 text-[11px]">
                      {team.playerCount} players · {team.avgExperience}y avg exp
                    </p>
                    {advancedTeams[team.team]?.sleeperTags?.length ? (
                      <p className="text-indigo-300/80 text-[11px] mt-0.5">
                        {advancedTeams[team.team].sleeperTags.slice(0, 2).join(' · ')}
                      </p>
                    ) : null}
                    <button
                      onClick={() => setSelectedTeam(team)}
                      className="text-[11px] text-indigo-300 hover:text-indigo-200 mt-1"
                    >
                      View advanced
                    </button>
                  </div>
                </div>
              ))}
            </div>
            {advancedRange && (
              <p className="text-white/30 text-[11px] mt-3">Advanced source: nflverse ({advancedRange})</p>
            )}
          </CardContent>
        </Card>

        <Card className="bg-[#111827] border border-white/10">
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-3 gap-2">
              <h3 className="text-white text-sm font-semibold">What Changed Since Last Visit</h3>
              <Badge className="bg-white/10 text-white/70 border-white/20 text-[10px]">
                Server snapshot
              </Badge>
            </div>
            {deltas.length === 0 ? (
              <p className="text-white/40 text-xs">
                No major deltas yet. Revisit after updates to track status, injury, and depth movement.
              </p>
            ) : (
              <div className="space-y-2">
                {deltas.map((delta) => {
                  const playerName = delta.player.full_name ?? `${delta.player.first_name} ${delta.player.last_name}`;
                  return (
                    <div
                      key={delta.player.player_id}
                      className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2"
                    >
                      <p className="text-white text-sm">{playerName}</p>
                      <p className="text-white/40 text-[11px] mt-0.5">{delta.changes.join(' · ')}</p>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Start/Sit Compare */}
      <Card className="bg-[#111827] border border-white/10">
        <CardContent className="p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-white font-semibold text-sm">Start/Sit Compare</h2>
              <p className="text-white/40 text-xs mt-0.5">Run a quick side-by-side recommendation.</p>
            </div>
            <Button
              onClick={() => setCompareOpen(true)}
              className="bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              Open Compare
            </Button>
          </div>
        </CardContent>
      </Card>

      {/* Waiver Board */}
      <Card className="bg-[#111827] border border-white/10">
        <CardContent className="p-4 space-y-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <div>
              <h2 className="text-white font-semibold text-sm">Waiver Priority Board</h2>
              <p className="text-white/40 text-xs mt-0.5">Score blends reliability, upside, trend, and fit.</p>
            </div>
            <div className="flex items-center gap-1 flex-wrap">
              {(['Balanced', 'Need RB', 'Need WR', 'Need QB', 'Upside Swing'] as FitProfile[]).map((profile) => (
                <button
                  key={profile}
                  onClick={() => setFitProfile(profile)}
                  className={`px-2.5 py-1 rounded-md text-xs transition-colors ${
                    fitProfile === profile
                      ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/30'
                      : 'bg-white/5 text-white/50 border border-white/10 hover:text-white/70'
                  }`}
                >
                  {profile}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            {waiverBoard.map(({ player, score }, idx) => {
              const name = player.full_name ?? `${player.first_name} ${player.last_name}`;
              return (
                <div
                  key={player.player_id}
                  className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-white text-sm truncate">
                      #{idx + 1} {name}
                    </p>
                    <p className="text-white/40 text-[11px]">
                      {player.position} · {player.team ?? 'FA'} · {player.years_exp === 0 ? 'Rookie' : `${player.years_exp ?? 0}y`}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-emerald-400 font-semibold text-sm">{score}</p>
                    <p className="text-white/40 text-[11px]">Waiver score</p>
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Trending section — only shown when not actively searching */}
      {!isSearching && (
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-emerald-400" />
            <h2 className="text-white font-semibold text-sm">Trending Add-Waiver</h2>
            <Badge className="bg-emerald-400/10 text-emerald-400 border-emerald-400/20 text-[10px]">
              Last 24h
            </Badge>
          </div>

          {loadingTrending ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <PlayerSkeleton key={i} />
              ))}
            </div>
          ) : trendingPlayers.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {trendingPlayers.map((player) => (
                (() => {
                  const fullName = player.full_name ?? `${player.first_name} ${player.last_name}`;
                  const key = `${normalizeNameForMatching(fullName)}_${player.team ?? ''}`;
                  return (
                <PlayerCard
                  key={player.player_id}
                  player={player}
                  trendingCount={trendingMap.get(player.player_id)}
                  advancedInsight={advancedPlayers[key]}
                />
                  );
                })()
              ))}
            </div>
          ) : null}
        </div>
      )}

      {/* Player list */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-white font-semibold text-sm">
            {isSearching ? `Results` : 'Top Players'}
          </h2>
          <span className="text-white/30 text-xs">
            {loadingPlayers ? '…' : `${filtered.length} player${filtered.length !== 1 ? 's' : ''}`}
            {!isSearching && allPlayers.length > 50 && ' (top 50)'}
          </span>
        </div>

        {loadingPlayers ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {Array.from({ length: 12 }).map((_, i) => (
              <PlayerSkeleton key={i} />
            ))}
          </div>
        ) : filtered.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {filtered.map((player) => (
              (() => {
                const fullName = player.full_name ?? `${player.first_name} ${player.last_name}`;
                const key = `${normalizeNameForMatching(fullName)}_${player.team ?? ''}`;
                return (
              <PlayerCard
                key={player.player_id}
                player={player}
                trendingCount={trendingMap.get(player.player_id)}
                advancedInsight={advancedPlayers[key]}
              />
                );
              })()
            ))}
          </div>
        ) : (
          <div className="text-center py-16">
            <p className="text-white/30 text-lg">No players found</p>
            {search && (
              <p className="text-white/20 text-sm mt-1">
                Try a different search term or clear the filter
              </p>
            )}
          </div>
        )}
      </div>

      <Dialog open={compareOpen} onOpenChange={setCompareOpen}>
        <DialogContent className="max-w-2xl bg-[#0f172a] border border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>Start/Sit Compare Tool</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="space-y-1">
                <label className="text-white/60 text-xs">Player A</label>
                <select
                  className="w-full bg-[#111827] border border-white/10 rounded-lg px-2 py-2 text-sm"
                  value={compareA}
                  onChange={(e) => setCompareA(e.target.value)}
                >
                  {comparePool.map((p) => {
                    const name = p.full_name ?? `${p.first_name} ${p.last_name}`;
                    return (
                      <option key={p.player_id} value={p.player_id}>
                        {name} ({p.position} - {p.team ?? 'FA'})
                      </option>
                    );
                  })}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-white/60 text-xs">Player B</label>
                <select
                  className="w-full bg-[#111827] border border-white/10 rounded-lg px-2 py-2 text-sm"
                  value={compareB}
                  onChange={(e) => setCompareB(e.target.value)}
                >
                  {comparePool.map((p) => {
                    const name = p.full_name ?? `${p.first_name} ${p.last_name}`;
                    return (
                      <option key={p.player_id} value={p.player_id}>
                        {name} ({p.position} - {p.team ?? 'FA'})
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {comparePlayerA && comparePlayerB && (() => {
              const aName = comparePlayerA.full_name ?? `${comparePlayerA.first_name} ${comparePlayerA.last_name}`;
              const bName = comparePlayerB.full_name ?? `${comparePlayerB.first_name} ${comparePlayerB.last_name}`;
              const aTrend = trendingMap.get(comparePlayerA.player_id);
              const bTrend = trendingMap.get(comparePlayerB.player_id);
              const aEdge = getPlayerEdgeSignals(comparePlayerA, aTrend);
              const bEdge = getPlayerEdgeSignals(comparePlayerB, bTrend);
              const verdict = getCompareVerdict(comparePlayerA, comparePlayerB, aTrend, bTrend);
              const udkByName = new Map<string, UdkRow>();
              udkData.rows.forEach((row) => udkByName.set(row.normalizedName, row));
              const aUdk = udkByName.get(normalizeNameForMatching(aName));
              const bUdk = udkByName.get(normalizeNameForMatching(bName));
              return (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
                    <p className="text-white text-sm font-semibold">{aName}</p>
                    <p className="text-white/40 text-xs mt-1">
                      Conf {aEdge.confidence} · Rel {aEdge.reliability} · Upside {aEdge.upside}
                    </p>
                    <p className="text-indigo-300/80 text-xs mt-1">
                      UDK rank: {aUdk?.rank ?? 'N/A'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-white/10 bg-white/[0.02] p-3">
                    <p className="text-white text-sm font-semibold">{bName}</p>
                    <p className="text-white/40 text-xs mt-1">
                      Conf {bEdge.confidence} · Rel {bEdge.reliability} · Upside {bEdge.upside}
                    </p>
                    <p className="text-indigo-300/80 text-xs mt-1">
                      UDK rank: {bUdk?.rank ?? 'N/A'}
                    </p>
                  </div>
                  <div className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 p-3 md:col-span-2">
                    <p className="text-indigo-200 text-sm font-semibold">{verdict.winner}</p>
                    <p className="text-indigo-200/80 text-xs mt-1">{verdict.reason}</p>
                  </div>
                </div>
              );
            })()}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(selectedTeam)} onOpenChange={(open) => !open && setSelectedTeam(null)}>
        <DialogContent className="max-w-xl bg-[#0f172a] border border-white/10 text-white">
          <DialogHeader>
            <DialogTitle>{selectedTeam ? selectedTeam.teamName : 'Team'} Advanced Profile</DialogTitle>
          </DialogHeader>
          {selectedTeam && (
            <div className="space-y-2 text-sm">
              {(() => {
                const stats = advancedTeams[selectedTeam.team];
                if (!stats) return <p className="text-white/50">No advanced stats available yet.</p>;
                return (
                  <>
                    <p className="text-white/70">Recent sample: {stats.games} games ({advancedRange || 'latest weeks'})</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="rounded-md border border-white/10 p-2">Points/G: <span className="text-emerald-300">{stats.pointsPg}</span></div>
                      <div className="rounded-md border border-white/10 p-2">Plays/G: <span className="text-emerald-300">{stats.playsPg}</span></div>
                      <div className="rounded-md border border-white/10 p-2">Pass Rate: <span className="text-emerald-300">{stats.passRate}%</span></div>
                      <div className="rounded-md border border-white/10 p-2">Pass EPA/G: <span className="text-emerald-300">{stats.passEpaPg}</span></div>
                      <div className="rounded-md border border-white/10 p-2">Rush EPA/G: <span className="text-emerald-300">{stats.rushEpaPg}</span></div>
                    </div>
                    {stats.sleeperTags.length > 0 && (
                      <div className="flex items-center gap-1.5 flex-wrap pt-1">
                        {stats.sleeperTags.map((tag) => (
                          <Badge key={tag} className="bg-indigo-500/15 text-indigo-300 border-indigo-500/30 text-[10px]">
                            {tag}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </>
                );
              })()}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
