'use client';

import { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Sparkles, MessageSquare, AlertTriangle, Star } from 'lucide-react';
import { POSITION_COLORS } from '@/lib/stadiums';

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
}

const POSITIONS = ['All', 'QB', 'RB', 'WR', 'TE'] as const;
type PositionFilter = (typeof POSITIONS)[number];

type SortOption = 'name' | 'position' | 'team';

const INJURY_CONFIG: Record<string, { label: string; className: string }> = {
  Out: { label: 'Out', className: 'bg-red-500/20 text-red-400 border-red-500/30' },
  Doubtful: { label: 'Doubtful', className: 'bg-red-400/20 text-red-300 border-red-400/30' },
  Questionable: {
    label: 'Questionable',
    className: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
  },
  'Injured Reserve': {
    label: 'IR',
    className: 'bg-red-700/20 text-red-300 border-red-700/30',
  },
};

function getInjuryConfig(status: string | null) {
  if (!status) return null;
  return (
    INJURY_CONFIG[status] ?? {
      label: status,
      className: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    }
  );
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
      <div className="w-16 h-16 rounded-full bg-white/10 flex items-center justify-center shrink-0">
        <span className="text-white/60 text-sm font-bold">{initials}</span>
      </div>
    );
  }

  return (
    <img
      src={`https://sleepercdn.com/content/nfl/players/thumb/${playerId}.jpg`}
      alt={name}
      className="w-16 h-16 rounded-full object-cover bg-white/10 shrink-0"
      onError={() => setErrored(true)}
    />
  );
}

function RookieCard({ player }: { player: SleeperPlayer }) {
  const name = player.full_name ?? `${player.first_name} ${player.last_name}`;
  const injury = getInjuryConfig(player.injury_status);
  const posClass = getPositionClass(player.position);

  return (
    <Card className="bg-[#111827] border border-white/10 hover:border-amber-500/30 transition-colors group">
      <CardContent className="p-4">
        {/* Top row: photo + rookie badge */}
        <div className="flex items-start justify-between mb-3">
          <PlayerPhoto playerId={player.player_id} name={name} />
          <div className="flex items-center gap-1 bg-amber-500/15 text-amber-400 border border-amber-500/30 text-[10px] font-bold px-2 py-1 rounded-full">
            <Star className="w-2.5 h-2.5 fill-amber-400" />
            ROOKIE
          </div>
        </div>

        {/* Name */}
        <h3 className="text-white font-semibold text-sm leading-tight mb-1.5">{name}</h3>

        {/* Position + Team */}
        <div className="flex items-center gap-2 mb-2 flex-wrap">
          <span
            className={`inline-block text-white text-[10px] font-bold px-1.5 py-0.5 rounded ${posClass}`}
          >
            {player.position}
          </span>
          {player.team ? (
            <span className="text-white/60 text-xs font-medium">{player.team}</span>
          ) : (
            <span className="text-white/30 text-xs italic">Free Agent</span>
          )}
        </div>

        {/* College */}
        {player.college && (
          <p className="text-white/40 text-xs truncate mb-1.5">{player.college}</p>
        )}

        {/* Age / Height / Weight */}
        <div className="flex items-center gap-2 text-white/30 text-[11px] flex-wrap mb-1.5">
          {player.age && <span>Age {player.age}</span>}
          {player.height && (
            <>
              {player.age && <span>·</span>}
              <span>{player.height}</span>
            </>
          )}
          {player.weight && (
            <>
              <span>·</span>
              <span>{player.weight} lbs</span>
            </>
          )}
        </div>

        {/* Depth chart */}
        {player.depth_chart_position && (
          <p className="text-white/30 text-[11px]">
            Depth:{' '}
            <span className="text-white/50">
              {player.depth_chart_position}
              {player.depth_chart_order ? ` #${player.depth_chart_order}` : ''}
            </span>
          </p>
        )}

        {/* Injury badge */}
        {injury && (
          <div className="mt-2">
            <Badge className={`text-[10px] border px-1.5 py-0 h-auto ${injury.className}`}>
              {injury.label}
              {player.injury_body_part ? ` · ${player.injury_body_part}` : ''}
            </Badge>
          </div>
        )}

        {/* Exp tag */}
        <div className="mt-2 pt-2 border-t border-white/5">
          <span className="text-white/20 text-[10px]">Years Exp: 0</span>
        </div>
      </CardContent>
    </Card>
  );
}

function RookieSkeleton() {
  return (
    <Card className="bg-[#111827] border border-white/10">
      <CardContent className="p-4 space-y-3">
        <div className="flex justify-between">
          <Skeleton className="w-16 h-16 rounded-full bg-white/10" />
          <Skeleton className="w-16 h-5 rounded-full bg-white/10" />
        </div>
        <Skeleton className="h-4 w-28 bg-white/10" />
        <div className="flex gap-2">
          <Skeleton className="h-4 w-8 bg-white/10" />
          <Skeleton className="h-4 w-10 bg-white/10" />
        </div>
        <Skeleton className="h-3 w-24 bg-white/10" />
        <Skeleton className="h-3 w-32 bg-white/10" />
      </CardContent>
    </Card>
  );
}

function DraftInsightsSidebar() {
  return (
    <Card className="bg-gradient-to-br from-amber-500/10 to-orange-500/5 border border-amber-500/20 sticky top-6">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-amber-400" />
          <h2 className="text-white font-semibold text-base">Rookie Draft Insights</h2>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="text-white/60 text-sm leading-relaxed">
          Dynasty rookie drafts are high-stakes decisions that shape your roster for years. Get
          personalized advice from our AI expert on:
        </p>

        <ul className="space-y-2">
          {[
            'Best value picks by ADP',
            'Positional scarcity strategy',
            'Landing spot analysis',
            'Breakout candidate rankings',
            'Stash vs start decisions',
          ].map((item) => (
            <li key={item} className="flex items-center gap-2 text-xs text-white/70">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />
              {item}
            </li>
          ))}
        </ul>

        <div className="bg-amber-500/10 rounded-lg p-3 border border-amber-500/20">
          <p className="text-amber-400/80 text-xs leading-relaxed">
            <strong className="text-amber-400">Pro tip:</strong> Ask about specific rookies
            with their team context — scheme fit and depth chart situation matter more than
            college production alone.
          </p>
        </div>

        <Link href="/assistant">
          <button className="w-full flex items-center justify-center gap-2 bg-amber-500 hover:bg-amber-400 text-black font-semibold text-sm py-2.5 px-4 rounded-xl transition-colors">
            <MessageSquare className="w-4 h-4" />
            Ask AI Expert about rookies
          </button>
        </Link>
      </CardContent>
    </Card>
  );
}

export default function RookiesPage() {
  const [rookies, setRookies] = useState<SleeperPlayer[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [positionFilter, setPositionFilter] = useState<PositionFilter>('All');
  const [sortBy, setSortBy] = useState<SortOption>('name');

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch('/api/sleeper/players?type=rookies');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: SleeperPlayer[] = await res.json();
        setRookies(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load rookies');
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const filtered = useMemo(() => {
    let result =
      positionFilter === 'All'
        ? rookies
        : rookies.filter((r) => r.position === positionFilter);

    result = [...result].sort((a, b) => {
      if (sortBy === 'name') {
        const na = a.full_name ?? `${a.first_name} ${a.last_name}`;
        const nb = b.full_name ?? `${b.first_name} ${b.last_name}`;
        return na.localeCompare(nb);
      }
      if (sortBy === 'position') {
        const posOrder: Record<string, number> = { QB: 0, RB: 1, WR: 2, TE: 3, K: 4 };
        const pa = posOrder[a.position] ?? 99;
        const pb = posOrder[b.position] ?? 99;
        if (pa !== pb) return pa - pb;
        const na = a.full_name ?? `${a.first_name} ${a.last_name}`;
        const nb = b.full_name ?? `${b.first_name} ${b.last_name}`;
        return na.localeCompare(nb);
      }
      if (sortBy === 'team') {
        const ta = a.team ?? 'ZZZ';
        const tb = b.team ?? 'ZZZ';
        if (ta !== tb) return ta.localeCompare(tb);
        const na = a.full_name ?? `${a.first_name} ${a.last_name}`;
        const nb = b.full_name ?? `${b.first_name} ${b.last_name}`;
        return na.localeCompare(nb);
      }
      return 0;
    });

    return result;
  }, [rookies, positionFilter, sortBy]);

  const positionCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    rookies.forEach((r) => {
      counts[r.position] = (counts[r.position] ?? 0) + 1;
    });
    return counts;
  }, [rookies]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="space-y-1">
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl md:text-3xl font-bold text-white">2025 NFL Rookies</h1>
            {!loading && (
              <Badge className="bg-amber-500/20 text-amber-400 border border-amber-500/30 text-sm px-2.5 py-0.5">
                {rookies.length} rookies
              </Badge>
            )}
          </div>
          <p className="text-white/50 text-sm">
            First-year players entering the NFL this season
          </p>
        </div>
      </div>

      {/* Error state */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <p className="text-red-400 text-sm">{error}</p>
        </div>
      )}

      <div className="flex gap-6 items-start">
        {/* Left: main content */}
        <div className="flex-1 min-w-0 space-y-5">
          {/* Controls row */}
          <div className="flex flex-col sm:flex-row gap-3 sm:items-center sm:justify-between">
            {/* Position filter */}
            <div className="flex gap-1 flex-wrap">
              {POSITIONS.map((pos) => {
                const count =
                  pos === 'All'
                    ? rookies.length
                    : (positionCounts[pos] ?? 0);
                const posClass = getPositionClass(pos);
                return (
                  <button
                    key={pos}
                    onClick={() => setPositionFilter(pos)}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-colors flex items-center gap-1.5 ${
                      positionFilter === pos
                        ? pos === 'All'
                          ? 'bg-white/20 text-white'
                          : `${posClass} text-white`
                        : 'text-white/50 hover:text-white/70 hover:bg-white/5'
                    }`}
                  >
                    {pos}
                    {!loading && (
                      <span
                        className={`text-[10px] ${
                          positionFilter === pos ? 'text-white/70' : 'text-white/30'
                        }`}
                      >
                        {count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Sort options */}
            <div className="flex items-center gap-2">
              <span className="text-white/30 text-xs shrink-0">Sort by:</span>
              <div className="flex gap-1">
                {(['name', 'position', 'team'] as SortOption[]).map((opt) => (
                  <button
                    key={opt}
                    onClick={() => setSortBy(opt)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors capitalize ${
                      sortBy === opt
                        ? 'bg-white/15 text-white'
                        : 'text-white/40 hover:text-white/60 hover:bg-white/5'
                    }`}
                  >
                    {opt === 'name' ? 'Name' : opt === 'position' ? 'Position' : 'Team'}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Results count */}
          {!loading && (
            <p className="text-white/30 text-xs">
              Showing {filtered.length} of {rookies.length} rookies
              {positionFilter !== 'All' ? ` · ${positionFilter}` : ''}
            </p>
          )}

          {/* Rookie grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {Array.from({ length: 12 }).map((_, i) => (
                <RookieSkeleton key={i} />
              ))}
            </div>
          ) : filtered.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {filtered.map((player) => (
                <RookieCard key={player.player_id} player={player} />
              ))}
            </div>
          ) : (
            <div className="text-center py-16">
              <p className="text-white/30 text-lg">No rookies found</p>
              <p className="text-white/20 text-sm mt-1">
                {positionFilter !== 'All'
                  ? `No ${positionFilter} rookies in the database`
                  : 'Rookie data may not be available yet'}
              </p>
            </div>
          )}
        </div>

        {/* Right: insights sidebar — hidden on mobile, shown on lg+ */}
        <div className="hidden lg:block w-72 shrink-0">
          <DraftInsightsSidebar />
        </div>
      </div>

      {/* Mobile: draft insights below grid */}
      <div className="lg:hidden">
        <DraftInsightsSidebar />
      </div>
    </div>
  );
}
