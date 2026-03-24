'use client';

import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Thermometer, Wind, Droplets, MapPin, Clock, AlertTriangle } from 'lucide-react';

interface GameWeather {
  gameId: string;
  gameName: string;
  gameDate: string;
  venue: string;
  homeTeam: string;
  awayTeam: string;
  homeTeamName: string;
  awayTeamName: string;
  stadium: {
    name: string;
    city: string;
    state: string;
    isDome: boolean;
    surface: string;
  } | null;
  weather: {
    temp: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;
    windDeg: number;
    windGust?: number;
    description: string;
    icon: string;
    clouds: number;
    precipitation?: number;
    isDome: boolean;
    fantasyImpact: string;
    impactLevel: 'none' | 'low' | 'moderate' | 'high' | 'severe';
  } | null;
  espnWeather?: {
    displayValue?: string;
    temperature?: number;
    conditionId?: string;
  } | null;
}

function getWindDirection(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(deg / 22.5) % 16;
  return dirs[idx];
}

function formatGameDate(dateStr: string): string {
  try {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    });
  } catch {
    return dateStr;
  }
}

const IMPACT_CONFIG: Record<
  string,
  { label: string; badgeClass: string; textClass: string; borderClass: string }
> = {
  none: {
    label: 'No Impact',
    badgeClass: 'bg-green-500/20 text-green-400 border-green-500/30',
    textClass: 'text-green-400',
    borderClass: 'border-green-500/20',
  },
  low: {
    label: 'Low Impact',
    badgeClass: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30',
    textClass: 'text-yellow-400',
    borderClass: 'border-yellow-500/20',
  },
  moderate: {
    label: 'Moderate Impact',
    badgeClass: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
    textClass: 'text-orange-400',
    borderClass: 'border-orange-500/20',
  },
  high: {
    label: 'High Impact',
    badgeClass: 'bg-red-500/20 text-red-400 border-red-500/30',
    textClass: 'text-red-400',
    borderClass: 'border-red-500/20',
  },
  severe: {
    label: 'SEVERE Impact',
    badgeClass: 'bg-red-900/40 text-red-300 border-red-700/50',
    textClass: 'text-red-300',
    borderClass: 'border-red-700/30',
  },
};

function GameWeatherCard({ game }: { game: GameWeather }) {
  const isDome = game.stadium?.isDome || game.weather?.isDome;
  const impactLevel = game.weather?.impactLevel ?? 'none';
  const impact = IMPACT_CONFIG[impactLevel] ?? IMPACT_CONFIG.none;

  return (
    <Card
      className={`bg-[#111827] border border-white/10 ${
        impactLevel === 'severe'
          ? 'border-red-700/40 shadow-red-900/20 shadow-lg'
          : impactLevel === 'high'
          ? 'border-red-500/20'
          : ''
      } flex flex-col h-full`}
    >
      <CardHeader className="pb-3 space-y-2">
        {/* Matchup */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-white font-bold text-lg truncate">
              {game.awayTeam ?? '?'}{' '}
              <span className="text-white/40 font-normal text-sm">@</span>{' '}
              {game.homeTeam ?? '?'}
            </span>
          </div>
          <Badge
            className={`text-xs border shrink-0 ${impact.badgeClass}`}
          >
            {impactLevel === 'severe' && <AlertTriangle className="w-3 h-3 mr-1" />}
            {impact.label}
          </Badge>
        </div>

        {/* Game time */}
        <div className="flex items-center gap-1.5 text-white/50 text-xs">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate">{formatGameDate(game.gameDate)}</span>
        </div>

        {/* Venue */}
        {(game.stadium || game.venue) && (
          <div className="flex items-center gap-1.5 text-white/50 text-xs">
            <MapPin className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              {game.stadium?.name ?? game.venue}
              {game.stadium?.city ? ` · ${game.stadium.city}, ${game.stadium.state}` : ''}
            </span>
          </div>
        )}
      </CardHeader>

      <CardContent className="flex-1 space-y-3">
        {isDome ? (
          /* Dome stadium */
          <div className="flex items-start gap-2 bg-green-500/10 rounded-lg p-3 border border-green-500/20">
            <span className="text-2xl leading-none mt-0.5">🏟️</span>
            <div>
              <p className="text-green-400 font-semibold text-sm">Indoor Stadium</p>
              <p className="text-green-400/80 text-xs mt-0.5">No Weather Impact</p>
            </div>
          </div>
        ) : game.weather ? (
          <>
            {/* Weather icon + description */}
            <div className="flex items-center gap-3">
              <span className="text-3xl leading-none">{game.weather.icon}</span>
              <div>
                <p className="text-white text-sm font-medium capitalize">
                  {game.weather.description}
                </p>
                <p className="text-white/50 text-xs">
                  {game.stadium?.surface ?? 'Grass'}
                </p>
              </div>
            </div>

            {/* Weather stats grid */}
            <div className="grid grid-cols-3 gap-2">
              <div className="bg-white/5 rounded-lg p-2 flex flex-col items-center gap-1">
                <Thermometer className="w-4 h-4 text-orange-400" />
                <span className="text-white font-bold text-sm">{game.weather.temp}°F</span>
                <span className="text-white/40 text-[10px]">Temp</span>
              </div>
              <div className="bg-white/5 rounded-lg p-2 flex flex-col items-center gap-1">
                <Wind className="w-4 h-4 text-blue-400" />
                <span className="text-white font-bold text-sm">
                  {game.weather.windSpeed} mph
                </span>
                <span className="text-white/40 text-[10px]">
                  {getWindDirection(game.weather.windDeg)}
                </span>
              </div>
              <div className="bg-white/5 rounded-lg p-2 flex flex-col items-center gap-1">
                <Droplets className="w-4 h-4 text-cyan-400" />
                <span className="text-white font-bold text-sm">
                  {game.weather.humidity}%
                </span>
                <span className="text-white/40 text-[10px]">Humidity</span>
              </div>
            </div>

            {/* Wind gust */}
            {game.weather.windGust && game.weather.windGust > game.weather.windSpeed + 5 && (
              <p className="text-white/50 text-xs">
                Gusts up to{' '}
                <span className="text-orange-400 font-medium">
                  {game.weather.windGust} mph
                </span>
              </p>
            )}

            {/* Fantasy impact description */}
            <div className={`rounded-lg p-2.5 bg-white/5 border ${impact.borderClass}`}>
              <p className={`text-xs ${impact.textClass} leading-relaxed`}>
                {game.weather.fantasyImpact}
              </p>
            </div>
          </>
        ) : game.espnWeather ? (
          /* ESPN fallback */
          <div className="space-y-2">
            {game.espnWeather.temperature && (
              <div className="flex items-center gap-2">
                <Thermometer className="w-4 h-4 text-orange-400" />
                <span className="text-white text-sm">
                  {game.espnWeather.temperature}°F
                </span>
              </div>
            )}
            {game.espnWeather.displayValue && (
              <p className="text-white/60 text-xs capitalize">
                {game.espnWeather.displayValue}
              </p>
            )}
            <p className="text-white/30 text-xs italic">Source: ESPN</p>
          </div>
        ) : (
          <div className="flex items-center justify-center h-20">
            <p className="text-white/30 text-sm">Weather data unavailable</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function WeatherCardSkeleton() {
  return (
    <Card className="bg-[#111827] border border-white/10">
      <CardHeader className="space-y-2 pb-3">
        <div className="flex items-center justify-between">
          <Skeleton className="h-6 w-28 bg-white/10" />
          <Skeleton className="h-5 w-20 bg-white/10" />
        </div>
        <Skeleton className="h-4 w-40 bg-white/10" />
        <Skeleton className="h-4 w-36 bg-white/10" />
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex items-center gap-3">
          <Skeleton className="h-8 w-8 rounded bg-white/10" />
          <Skeleton className="h-5 w-24 bg-white/10" />
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-16 w-full rounded-lg bg-white/10" />
          ))}
        </div>
        <Skeleton className="h-14 w-full rounded-lg bg-white/10" />
      </CardContent>
    </Card>
  );
}

function sortGames(games: GameWeather[]): GameWeather[] {
  const impactOrder: Record<string, number> = { severe: 0, high: 1, moderate: 2, low: 3, none: 4 };

  return [...games].sort((a, b) => {
    const aDome = a.stadium?.isDome || a.weather?.isDome;
    const bDome = b.stadium?.isDome || b.weather?.isDome;

    // Outdoor games first
    if (!aDome && bDome) return -1;
    if (aDome && !bDome) return 1;

    // Among outdoor, sort by impact severity
    const aLevel = a.weather?.impactLevel ?? 'none';
    const bLevel = b.weather?.impactLevel ?? 'none';
    const aOrder = impactOrder[aLevel] ?? 4;
    const bOrder = impactOrder[bLevel] ?? 4;

    if (aOrder !== bOrder) return aOrder - bOrder;

    // Same impact: sort by date
    return new Date(a.gameDate).getTime() - new Date(b.gameDate).getTime();
  });
}

export default function WeatherPage() {
  const [games, setGames] = useState<GameWeather[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchWeather() {
      try {
        setLoading(true);
        setError(null);
        const res = await fetch('/api/weather');
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data: GameWeather[] = await res.json();
        setGames(sortGames(data));
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load weather data');
      } finally {
        setLoading(false);
      }
    }

    fetchWeather();
  }, []);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl md:text-3xl font-bold text-white">Game Weather</h1>
        <p className="text-white/50 text-sm">
          Fantasy-relevant weather conditions for upcoming NFL games
        </p>
      </div>

      {/* Error state */}
      {error && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-xl p-4 flex items-center gap-3">
          <AlertTriangle className="w-5 h-5 text-red-400 shrink-0" />
          <div>
            <p className="text-red-400 font-medium text-sm">Failed to load weather data</p>
            <p className="text-red-400/70 text-xs mt-0.5">{error}</p>
          </div>
        </div>
      )}

      {/* OWM key activating notice */}
      {!loading && !error && games.length > 0 && games.every(g => !g.weather || g.weather.isDome) && (
        <div className="bg-yellow-500/10 border border-yellow-500/30 rounded-xl p-4 flex items-start gap-3">
          <span className="text-yellow-400 text-lg shrink-0">⏳</span>
          <div>
            <p className="text-yellow-400 font-medium text-sm">Weather API key activating</p>
            <p className="text-yellow-400/70 text-xs mt-0.5">
              OpenWeatherMap keys take up to 2 hours to activate after signup. ESPN weather data is being used as a fallback in the meantime. Full detailed weather will appear automatically once the key is active.
            </p>
          </div>
        </div>
      )}

      {/* Impact legend */}
      {!loading && !error && games.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {Object.entries(IMPACT_CONFIG).map(([level, cfg]) => (
            <span
              key={level}
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs border ${cfg.badgeClass}`}
            >
              {level === 'severe' && <AlertTriangle className="w-3 h-3" />}
              {cfg.label}
            </span>
          ))}
        </div>
      )}

      {/* Game grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <WeatherCardSkeleton key={i} />)
          : games.length > 0
          ? games.map((game) => <GameWeatherCard key={game.gameId} game={game} />)
          : !error && (
              <div className="col-span-full text-center py-16">
                <p className="text-white/30 text-lg">No upcoming games found</p>
                <p className="text-white/20 text-sm mt-1">Check back closer to game day</p>
              </div>
            )}
      </div>

      {/* Footer note */}
      {!loading && games.length > 0 && (
        <p className="text-white/30 text-xs text-center pb-2">
          Weather updates every 30 minutes · Outdoor games only
        </p>
      )}
    </div>
  );
}
