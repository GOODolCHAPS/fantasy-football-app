'use client';

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import {
  Trophy,
  TrendingUp,
  CloudSun,
  Bot,
  Users,
  BarChart2,
  Flame,
  AlertCircle,
  Star,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { getAvatarUrl, getPlayerImageUrl } from '@/lib/sleeper/api';
import type { SleeperUser, SleeperLeague } from '@/lib/sleeper/types';
import { useSleeperUsername } from '@/hooks/useSleeperUsername';

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserApiResponse {
  user: SleeperUser;
  leagues: SleeperLeague[];
  season: string;
  currentWeek: number;
}

interface TrendingPlayer {
  player_id: string;
  count: number;
}

interface LeagueStats {
  totalWins: number;
  totalLosses: number;
  bestRecord: string;
  bestLeagueName: string;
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

function getLeagueTypeBadgeClass(type: 'Dynasty' | 'Keeper' | 'Redraft'): string {
  if (type === 'Dynasty') return 'bg-purple-500/20 text-purple-300 border-purple-500/30';
  if (type === 'Keeper') return 'bg-amber-500/20 text-amber-300 border-amber-500/30';
  return 'bg-blue-500/20 text-blue-300 border-blue-500/30';
}

function AvatarOrInitials({
  avatarId,
  displayName,
  size = 48,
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
        style={{ width: size, height: size, fontSize: size * 0.35 }}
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

// ─── Stat Card ────────────────────────────────────────────────────────────────

function StatCard({
  label,
  value,
  sub,
  icon: Icon,
  color,
}: {
  label: string;
  value: string | number;
  sub?: string;
  icon: React.ElementType;
  color: string;
}) {
  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-4 flex items-start gap-3">
      <div className={`p-2 rounded-lg ${color} shrink-0`}>
        <Icon size={18} />
      </div>
      <div className="min-w-0">
        <p className="text-slate-400 text-xs">{label}</p>
        <p className="text-white font-bold text-xl leading-tight">{value}</p>
        {sub && <p className="text-slate-500 text-xs truncate">{sub}</p>}
      </div>
    </div>
  );
}

// ─── Quick Access Card ────────────────────────────────────────────────────────

function QuickAccessCard({
  href,
  icon: Icon,
  label,
  description,
  color,
}: {
  href: string;
  icon: React.ElementType;
  label: string;
  description: string;
  color: string;
}) {
  return (
    <Link href={href}>
      <div className="bg-[#111827] border border-white/10 rounded-xl p-4 flex items-center gap-3 card-hover cursor-pointer h-full">
        <div className={`p-2.5 rounded-lg ${color} shrink-0`}>
          <Icon size={20} />
        </div>
        <div className="min-w-0">
          <p className="text-white font-medium text-sm">{label}</p>
          <p className="text-slate-500 text-xs truncate">{description}</p>
        </div>
      </div>
    </Link>
  );
}

// ─── Skeletons ─────────────────────────────────────────────────────────────────

function HeaderSkeleton() {
  return (
    <div className="flex items-center gap-4">
      <Skeleton className="w-16 h-16 rounded-full" />
      <div className="space-y-2">
        <Skeleton className="h-7 w-48" />
        <Skeleton className="h-4 w-32" />
      </div>
    </div>
  );
}

function StatCardSkeleton() {
  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-4 flex items-start gap-3">
      <Skeleton className="w-10 h-10 rounded-lg" />
      <div className="space-y-2 flex-1">
        <Skeleton className="h-3 w-20" />
        <Skeleton className="h-6 w-16" />
      </div>
    </div>
  );
}

function LeagueCardSkeleton() {
  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-4 space-y-3">
      <div className="flex items-center justify-between">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-5 w-16 rounded-full" />
      </div>
      <div className="flex gap-4">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-4 w-24" />
      </div>
    </div>
  );
}

function TrendingPlayerSkeleton() {
  return (
    <div className="flex items-center gap-3 py-2">
      <Skeleton className="w-10 h-10 rounded-full" />
      <div className="flex-1 space-y-1">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-16" />
      </div>
      <Skeleton className="h-5 w-14 rounded-full" />
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function DashboardPage() {
  const { username } = useSleeperUsername();
  const [userData, setUserData] = useState<UserApiResponse | null>(null);
  const [trending, setTrending] = useState<TrendingPlayer[]>([]);
  const [loadingUser, setLoadingUser] = useState(true);
  const [loadingTrending, setLoadingTrending] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchUserData = useCallback(async () => {
    try {
      const res = await fetch(`/api/sleeper/user?username=${encodeURIComponent(username)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: UserApiResponse = await res.json();
      if ('error' in data) throw new Error((data as { error: string }).error);
      setUserData(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load user data');
    } finally {
      setLoadingUser(false);
    }
  }, [username]);

  const fetchTrending = useCallback(async () => {
    try {
      const res = await fetch('/api/sleeper/players?type=trending&direction=add');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data: TrendingPlayer[] = await res.json();
      setTrending(data.slice(0, 8));
    } catch {
      // Trending is non-critical; silently fail
    } finally {
      setLoadingTrending(false);
    }
  }, []);

  useEffect(() => {
    fetchUserData();
    fetchTrending();
  }, [fetchUserData, fetchTrending]);

  // Compute aggregate stats from leagues
  const leagueStats: LeagueStats = (() => {
    if (!userData) return { totalWins: 0, totalLosses: 0, bestRecord: '—', bestLeagueName: '' };
    // We don't have individual roster records here without fetching each league.
    // Show league count and current week instead; record data requires league detail calls.
    return { totalWins: 0, totalLosses: 0, bestRecord: '—', bestLeagueName: '' };
  })();

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[40vh] gap-4">
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-6 max-w-md w-full text-center">
          <AlertCircle className="mx-auto mb-3 text-red-400" size={32} />
          <h2 className="text-white font-semibold mb-1">Failed to load dashboard</h2>
          <p className="text-slate-400 text-sm">{error}</p>
          <button
            onClick={() => { setError(null); setLoadingUser(true); fetchUserData(); }}
            className="mt-4 px-4 py-2 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 rounded-lg text-sm transition"
          >
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">

      {/* ── Header ── */}
      <section>
        {loadingUser ? (
          <HeaderSkeleton />
        ) : userData ? (
          <div className="flex items-center gap-4">
            <AvatarOrInitials
              avatarId={userData.user.avatar}
              displayName={userData.user.display_name}
              size={64}
            />
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-white">
                Welcome back,{' '}
                <span className="gradient-text">{userData.user.display_name}</span>
              </h1>
              <p className="text-slate-400 text-sm mt-0.5">
                {userData.season} Season &middot; Week {userData.currentWeek}
              </p>
            </div>
          </div>
        ) : null}
      </section>

      {/* ── Stat Cards ── */}
      <section>
        <h2 className="text-slate-400 text-xs uppercase tracking-wider font-semibold mb-3">
          Overview
        </h2>
        {loadingUser ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {Array.from({ length: 4 }).map((_, i) => <StatCardSkeleton key={i} />)}
          </div>
        ) : userData ? (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            <StatCard
              label="Active Leagues"
              value={userData.leagues.length}
              sub={`${userData.season} season`}
              icon={Trophy}
              color="bg-blue-500/20 text-blue-400"
            />
            <StatCard
              label="Current Week"
              value={userData.currentWeek}
              sub="NFL regular season"
              icon={Star}
              color="bg-amber-500/20 text-amber-400"
            />
            <StatCard
              label="Dynasty Leagues"
              value={userData.leagues.filter((l) => l.settings.type === 2).length}
              sub="multi-year rosters"
              icon={TrendingUp}
              color="bg-purple-500/20 text-purple-400"
            />
            <StatCard
              label="Redraft Leagues"
              value={userData.leagues.filter((l) => l.settings.type === 0).length}
              sub="season leagues"
              icon={BarChart2}
              color="bg-green-500/20 text-green-400"
            />
          </div>
        ) : null}
      </section>

      {/* ── Quick Access ── */}
      <section>
        <h2 className="text-slate-400 text-xs uppercase tracking-wider font-semibold mb-3">
          Quick Access
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <QuickAccessCard
            href="/weather"
            icon={CloudSun}
            label="Weather"
            description="Game-day forecasts"
            color="bg-sky-500/20 text-sky-400"
          />
          <QuickAccessCard
            href="/assistant"
            icon={Bot}
            label="AI Expert"
            description="Fantasy advice & analysis"
            color="bg-violet-500/20 text-violet-400"
          />
          <QuickAccessCard
            href="/players"
            icon={BarChart2}
            label="Players"
            description="Stats & rankings"
            color="bg-emerald-500/20 text-emerald-400"
          />
          <QuickAccessCard
            href="/rookies"
            icon={Users}
            label="Rookies"
            description="Incoming class overview"
            color="bg-orange-500/20 text-orange-400"
          />
        </div>
      </section>

      {/* ── My Leagues ── */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-slate-400 text-xs uppercase tracking-wider font-semibold">
            My Leagues
          </h2>
          <Link
            href="/leagues"
            className="text-blue-400 hover:text-blue-300 text-xs font-medium transition"
          >
            View all &rarr;
          </Link>
        </div>

        {loadingUser ? (
          <div className="space-y-3">
            {Array.from({ length: 3 }).map((_, i) => <LeagueCardSkeleton key={i} />)}
          </div>
        ) : userData && userData.leagues.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {userData.leagues.map((league) => {
              const type = getLeagueType(league);
              const scoring = getScoringLabel(league);
              return (
                <Link key={league.league_id} href={`/leagues/${league.league_id}`}>
                  <div className="bg-[#111827] border border-white/10 rounded-xl p-4 card-hover cursor-pointer h-full">
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <AvatarOrInitials
                          avatarId={league.avatar}
                          displayName={league.name}
                          size={36}
                        />
                        <p className="text-white font-medium text-sm leading-tight truncate">
                          {league.name}
                        </p>
                      </div>
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full border font-medium shrink-0 ${getLeagueTypeBadgeClass(type)}`}
                      >
                        {type}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="text-slate-500 text-xs">
                        {league.total_rosters} teams
                      </span>
                      <span className="text-slate-700 text-xs">&bull;</span>
                      <span className="text-slate-500 text-xs">{scoring}</span>
                      <span className="text-slate-700 text-xs">&bull;</span>
                      <span className="text-slate-500 text-xs">{league.season}</span>
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : userData && userData.leagues.length === 0 ? (
          <div className="bg-[#111827] border border-white/10 rounded-xl p-6 text-center">
            <Trophy className="mx-auto mb-2 text-slate-600" size={32} />
            <p className="text-slate-400 text-sm">No leagues found for {userData.season}</p>
          </div>
        ) : null}
      </section>

      {/* ── Trending Players ── */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <Flame size={16} className="text-orange-400" />
          <h2 className="text-slate-400 text-xs uppercase tracking-wider font-semibold">
            Trending Add/Drops (24h)
          </h2>
        </div>

        <div className="bg-[#111827] border border-white/10 rounded-xl divide-y divide-white/5">
          {loadingTrending ? (
            <div className="p-4 space-y-1">
              {Array.from({ length: 6 }).map((_, i) => (
                <TrendingPlayerSkeleton key={i} />
              ))}
            </div>
          ) : trending.length > 0 ? (
            trending.map((t, idx) => (
              <TrendingPlayerRow key={t.player_id} player={t} rank={idx + 1} />
            ))
          ) : (
            <div className="p-6 text-center text-slate-500 text-sm">
              No trending data available
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

// ─── Trending Player Row ──────────────────────────────────────────────────────

function TrendingPlayerRow({ player, rank }: { player: TrendingPlayer; rank: number }) {
  const [imgError, setImgError] = useState(false);
  const imgUrl = getPlayerImageUrl(player.player_id);

  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <span className="text-slate-600 text-xs w-5 text-right shrink-0">{rank}</span>
      {imgError ? (
        <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center shrink-0">
          <Users size={16} className="text-slate-600" />
        </div>
      ) : (
        <Image
          src={imgUrl}
          alt={`Player ${player.player_id}`}
          width={40}
          height={40}
          className="rounded-full object-cover shrink-0 bg-slate-800"
          onError={() => setImgError(true)}
          unoptimized
        />
      )}
      <div className="flex-1 min-w-0">
        <p className="text-white text-sm font-medium truncate">Player #{player.player_id}</p>
        <p className="text-slate-500 text-xs">NFL</p>
      </div>
      <span className="text-xs bg-green-500/15 text-green-400 border border-green-500/20 px-2 py-0.5 rounded-full shrink-0 font-medium">
        +{player.count.toLocaleString()}
      </span>
    </div>
  );
}
