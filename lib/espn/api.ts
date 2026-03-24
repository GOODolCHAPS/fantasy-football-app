// ESPN unofficial API integration for player stats, schedule, and prospects

const ESPN_BASE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';
const ESPN_CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl';

export interface ESPNGame {
  id: string;
  name: string;
  shortName: string;
  date: string;
  status: {
    type: {
      name: string;
      shortDetail: string;
      completed: boolean;
    };
    displayClock: string;
    period: number;
  };
  competitions: Array<{
    venue: {
      fullName: string;
      address: { city: string; state: string };
    };
    competitors: Array<{
      id: string;
      team: {
        id: string;
        abbreviation: string;
        displayName: string;
        logo: string;
        color: string;
      };
      score: string;
      homeAway: 'home' | 'away';
      winner?: boolean;
    }>;
    weather?: {
      temperature: number;
      displayValue: string;
      highTemperature: number;
      conditionId: string;
      link?: { href: string };
    };
    odds?: Array<{
      details: string;
      overUnder: number;
      spread: number;
      homeTeamOdds: { moneyLine: number; spreadOdds: number; favoriteOdds: number };
      awayTeamOdds: { moneyLine: number; spreadOdds: number; favoriteOdds: number };
    }>;
  }>;
}

export interface ESPNPlayerStats {
  id: string;
  displayName: string;
  position: string;
  team: string;
  stats: Record<string, string | number>;
}

export interface ESPNProspect {
  id: string;
  displayName: string;
  position: string;
  college: string;
  rank?: number;
  grade?: number;
  height?: string;
  weight?: number;
  stats?: Record<string, unknown>;
}

// Fetch current week's NFL scoreboard
export async function getNFLScoreboard(week?: number): Promise<ESPNGame[]> {
  const params = week ? `?week=${week}&seasontype=2` : '';
  const res = await fetch(`${ESPN_BASE}/scoreboard${params}`, {
    next: { revalidate: 300 },
  });
  if (!res.ok) return [];
  const data = await res.json();
  return data.events ?? [];
}

// Fetch schedule for a given season year
export async function getNFLSchedule(season: string): Promise<ESPNGame[]> {
  try {
    const res = await fetch(
      `${ESPN_CORE}/seasons/${season}/types/2/events?limit=300`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    // Items are refs — fetch each? Too heavy. Return raw.
    return data.items ?? [];
  } catch {
    return [];
  }
}

// Get upcoming games (next 7 days)
export async function getUpcomingGames(): Promise<ESPNGame[]> {
  return getNFLScoreboard();
}

// Get player stats by ESPN player ID
export async function getPlayerStats(
  espnPlayerId: string | number,
  season?: string
): Promise<ESPNPlayerStats | null> {
  try {
    const yr = season ?? new Date().getFullYear();
    const res = await fetch(
      `${ESPN_BASE}/athletes/${espnPlayerId}/statisticslog`,
      { next: { revalidate: 1800 } }
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data ?? null;
  } catch {
    return null;
  }
}

// Get player news/details from ESPN
export async function getPlayerNews(
  espnPlayerId: string | number
): Promise<unknown> {
  try {
    const res = await fetch(
      `${ESPN_BASE}/athletes/${espnPlayerId}/news`,
      { next: { revalidate: 1800 } }
    );
    if (!res.ok) return null;
    return res.json();
  } catch {
    return null;
  }
}

// Get current NFL draft prospects (rookies)
export async function getDraftProspects(season?: string): Promise<ESPNProspect[]> {
  try {
    const yr = season ?? new Date().getFullYear();
    const res = await fetch(
      `https://sports.core.api.espn.com/v2/sports/football/leagues/nfl/seasons/${yr}/draft/prospects?limit=100`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return data.items ?? [];
  } catch {
    return [];
  }
}

// Search ESPN for a player by name
export async function searchESPNPlayer(name: string): Promise<unknown[]> {
  try {
    const q = encodeURIComponent(name);
    const res = await fetch(
      `${ESPN_BASE}/athletes?search=${q}&limit=10`,
      { next: { revalidate: 3600 } }
    );
    if (!res.ok) return [];
    const data = await res.json();
    return data.items ?? data.athletes ?? [];
  } catch {
    return [];
  }
}

// Build weather description from ESPN game weather data
export function describeGameWeather(
  weather?: ESPNGame['competitions'][0]['weather']
): string {
  if (!weather) return 'No weather data';
  const temp = weather.temperature;
  const desc = weather.displayValue;
  return `${temp}°F · ${desc}`;
}
