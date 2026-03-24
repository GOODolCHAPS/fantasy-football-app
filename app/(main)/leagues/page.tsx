'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import {
  Trophy,
  Users,
  AlertCircle,
  ChevronRight,
  Medal,
} from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { getAvatarUrl } from '@/lib/sleeper/api';
import type { SleeperUser, SleeperLeague } from '@/lib/sleeper/types';
import { useSleeperUsername } from '@/hooks/useSleeperUsername';

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserApiResponse {
  user: SleeperUser;
  leagues: SleeperLeague[];
  season: string;
  currentWeek: number;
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

function getLeagueTypeBadge(type: 'Dynasty' | 'Keeper' | 'Redraft') {
  if (type === 'Dynasty')
    return 'bg-purple-500/20 text-purple-300 border border-purple-500/30';
  if (type === 'Keeper')
    return 'bg-amber-500/20 text-amber-300 border border-amber-500/30';
  return 'bg-blue-500/20 text-blue-300 border border-blue-500/30';
}

function LeagueAvatar({
  avatarId,
  name,
  size = 48,
}: {
  avatarId: string | null | undefined;
  name: string;
  size?: number;
}) {
  const [imgError, setImgError] = useState(false);
  const url = avatarId ? getAvatarUrl(avatarId, true) : '';

  if (!url || imgError) {
    const initials = name
      .split(' ')
      .map((w) => w[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const colors = [
      'bg-blue-500/20 text-blue-300',
      'bg-purple-500/20 text-purple-300',
      'bg-green-500/20 text-green-300',
      'bg-orange-500/20 text-orange-300',
      'bg-pink-500/20 text-pink-300',
    ];
    const colorClass = colors[name.charCodeAt(0) % colors.length];
    return (
      <div
        className={`rounded-xl ${colorClass} flex items-center justify-center font-bold shrink-0`}
        style={{ width: size, height: size, fontSize: size * 0.32 }}
      >
        {initials}
      </div>
    );
  }

  return (
    <Image
      src={url}
      alt={name}
      width={size}
      height={size}
      className="rounded-xl object-cover shrink-0"
      onError={() => setImgError(true)}
      unoptimized
    />
  );
}

// ─── League Card ──────────────────────────────────────────────────────────────

function LeagueCard({ league, onClick }: { league: SleeperLeague; onClick: () => void }) {
  const type = getLeagueType(league);
  const scoring = getScoringLabel(league);
  const playoffWeekStart = league.settings.playoff_week_start ?? '—';
  const playoffTeams = league.settings.playoff_teams ?? '—';

  return (
    <button
      onClick={onClick}
      className="w-full text-left bg-[#111827] border border-white/10 rounded-xl p-5 card-hover transition group"
    >
      <div className="flex items-start gap-4">
        <LeagueAvatar avatarId={league.avatar} name={league.name} size={52} />

        <div className="flex-1 min-w-0">
          <div className="flex items-start justify-between gap-2 mb-1">
            <h3 className="text-white font-semibold text-base leading-tight truncate pr-2">
              {league.name}
            </h3>
            <span
              className={`text-xs px-2.5 py-0.5 rounded-full font-medium shrink-0 ${getLeagueTypeBadge(type)}`}
            >
              {type}
            </span>
          </div>

          {/* Season & teams row */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="text-slate-400 text-sm font-medium">{league.season}</span>
            <span className="text-slate-700 text-xs">&bull;</span>
            <span className="flex items-center gap-1 text-slate-400 text-sm">
              <Users size={13} />
              {league.total_rosters} teams
            </span>
            <span className="text-slate-700 text-xs">&bull;</span>
            <span className="text-slate-400 text-sm">{scoring}</span>
          </div>

          {/* Details grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-1">
            <div>
              <p className="text-slate-600 text-xs uppercase tracking-wider">Status</p>
              <p className="text-slate-300 text-sm capitalize">{league.status}</p>
            </div>
            <div>
              <p className="text-slate-600 text-xs uppercase tracking-wider">Playoff Start</p>
              <p className="text-slate-300 text-sm">Week {playoffWeekStart}</p>
            </div>
            <div>
              <p className="text-slate-600 text-xs uppercase tracking-wider">Playoff Teams</p>
              <p className="text-slate-300 text-sm">{playoffTeams}</p>
            </div>
          </div>
        </div>

        <ChevronRight
          size={18}
          className="text-slate-600 group-hover:text-blue-400 transition shrink-0 mt-1"
        />
      </div>
    </button>
  );
}

// ─── Skeletons ─────────────────────────────────────────────────────────────────

function LeagueCardSkeleton() {
  return (
    <div className="bg-[#111827] border border-white/10 rounded-xl p-5">
      <div className="flex items-start gap-4">
        <Skeleton className="w-[52px] h-[52px] rounded-xl shrink-0" />
        <div className="flex-1 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="flex gap-2">
            <Skeleton className="h-4 w-12" />
            <Skeleton className="h-4 w-20" />
            <Skeleton className="h-4 w-16" />
          </div>
          <div className="grid grid-cols-3 gap-4 pt-1">
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
            <Skeleton className="h-8 w-full" />
          </div>
        </div>
      </div>
    </div>
  );
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function LeaguesPage() {
  const router = useRouter();
  const { username } = useSleeperUsername();
  const [data, setData] = useState<UserApiResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/sleeper/user?username=${encodeURIComponent(username)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json: UserApiResponse = await res.json();
      if ('error' in json) throw new Error((json as { error: string }).error);
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load leagues');
    } finally {
      setLoading(false);
    }
  }, [username]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // Group leagues by type for display
  const dynastyLeagues = data?.leagues.filter((l) => l.settings.type === 2) ?? [];
  const keeperLeagues = data?.leagues.filter((l) => l.settings.type === 1) ?? [];
  const redraftLeagues = data?.leagues.filter((l) => l.settings.type === 0) ?? [];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-3 mb-1">
          <div className="p-2 bg-blue-500/20 rounded-lg">
            <Trophy size={20} className="text-blue-400" />
          </div>
          <h1 className="text-2xl font-bold text-white">My Leagues</h1>
        </div>
        {data && (
          <p className="text-slate-400 text-sm ml-12">
            {data.leagues.length} league{data.leagues.length !== 1 ? 's' : ''} in {data.season}
          </p>
        )}
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-5 flex items-start gap-3">
          <AlertCircle size={20} className="text-red-400 shrink-0 mt-0.5" />
          <div>
            <p className="text-white font-medium">Failed to load leagues</p>
            <p className="text-slate-400 text-sm mt-0.5">{error}</p>
            <button
              onClick={fetchData}
              className="mt-3 px-4 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 rounded-lg text-sm transition"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Loading skeletons */}
      {loading && (
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <LeagueCardSkeleton key={i} />
          ))}
        </div>
      )}

      {/* League groups */}
      {!loading && data && (
        <>
          {/* Dynasty */}
          {dynastyLeagues.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Medal size={14} className="text-purple-400" />
                <h2 className="text-slate-400 text-xs uppercase tracking-wider font-semibold">
                  Dynasty ({dynastyLeagues.length})
                </h2>
              </div>
              {dynastyLeagues.map((league) => (
                <LeagueCard
                  key={league.league_id}
                  league={league}
                  onClick={() => router.push(`/leagues/${league.league_id}`)}
                />
              ))}
            </section>
          )}

          {/* Keeper */}
          {keeperLeagues.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Medal size={14} className="text-amber-400" />
                <h2 className="text-slate-400 text-xs uppercase tracking-wider font-semibold">
                  Keeper ({keeperLeagues.length})
                </h2>
              </div>
              {keeperLeagues.map((league) => (
                <LeagueCard
                  key={league.league_id}
                  league={league}
                  onClick={() => router.push(`/leagues/${league.league_id}`)}
                />
              ))}
            </section>
          )}

          {/* Redraft */}
          {redraftLeagues.length > 0 && (
            <section className="space-y-3">
              <div className="flex items-center gap-2">
                <Medal size={14} className="text-blue-400" />
                <h2 className="text-slate-400 text-xs uppercase tracking-wider font-semibold">
                  Redraft ({redraftLeagues.length})
                </h2>
              </div>
              {redraftLeagues.map((league) => (
                <LeagueCard
                  key={league.league_id}
                  league={league}
                  onClick={() => router.push(`/leagues/${league.league_id}`)}
                />
              ))}
            </section>
          )}

          {/* Empty state */}
          {data.leagues.length === 0 && (
            <div className="bg-[#111827] border border-white/10 rounded-xl p-10 text-center">
              <Trophy className="mx-auto mb-3 text-slate-700" size={40} />
              <p className="text-white font-medium mb-1">No leagues found</p>
              <p className="text-slate-500 text-sm">
                No leagues for the {data.season} season are linked to your account.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
