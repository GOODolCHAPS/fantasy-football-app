import {
  SleeperUser,
  SleeperLeague,
  SleeperRoster,
  SleeperMatchup,
  SleeperPlayer,
  SleeperDraft,
  SleeperDraftPick,
  SleeperTransaction,
  SleeperLeagueState,
  SleeperTradedPick,
} from './types';

const BASE_URL = 'https://api.sleeper.app/v1';

async function fetchSleeper<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    next: { revalidate: 60 }, // cache 60s
  });
  if (!res.ok) {
    throw new Error(`Sleeper API error: ${res.status} for ${path}`);
  }
  return res.json();
}

// ─── User ───────────────────────────────────────────────────────────────────

export async function getUser(usernameOrId: string): Promise<SleeperUser> {
  return fetchSleeper<SleeperUser>(`/user/${usernameOrId}`);
}

// ─── Leagues ─────────────────────────────────────────────────────────────────

export async function getUserLeagues(
  userId: string,
  season: string,
  sport = 'nfl'
): Promise<SleeperLeague[]> {
  return fetchSleeper<SleeperLeague[]>(`/user/${userId}/leagues/${sport}/${season}`);
}

export async function getLeague(leagueId: string): Promise<SleeperLeague> {
  return fetchSleeper<SleeperLeague>(`/league/${leagueId}`);
}

export async function getLeagueRosters(leagueId: string): Promise<SleeperRoster[]> {
  return fetchSleeper<SleeperRoster[]>(`/league/${leagueId}/rosters`);
}

export async function getLeagueUsers(leagueId: string): Promise<SleeperUser[]> {
  return fetchSleeper<SleeperUser[]>(`/league/${leagueId}/users`);
}

export async function getLeagueMatchups(
  leagueId: string,
  week: number
): Promise<SleeperMatchup[]> {
  return fetchSleeper<SleeperMatchup[]>(`/league/${leagueId}/matchups/${week}`);
}

export async function getLeagueTransactions(
  leagueId: string,
  week: number
): Promise<SleeperTransaction[]> {
  return fetchSleeper<SleeperTransaction[]>(`/league/${leagueId}/transactions/${week}`);
}

export async function getLeagueTradedPicks(leagueId: string): Promise<SleeperTradedPick[]> {
  return fetchSleeper<SleeperTradedPick[]>(`/league/${leagueId}/traded_picks`);
}

// ─── Drafts ──────────────────────────────────────────────────────────────────

export async function getLeagueDrafts(leagueId: string): Promise<SleeperDraft[]> {
  return fetchSleeper<SleeperDraft[]>(`/league/${leagueId}/drafts`);
}

export async function getDraft(draftId: string): Promise<SleeperDraft> {
  return fetchSleeper<SleeperDraft>(`/draft/${draftId}`);
}

export async function getDraftPicks(draftId: string): Promise<SleeperDraftPick[]> {
  return fetchSleeper<SleeperDraftPick[]>(`/draft/${draftId}/picks`);
}

export async function getUserDrafts(
  userId: string,
  season: string,
  sport = 'nfl'
): Promise<SleeperDraft[]> {
  return fetchSleeper<SleeperDraft[]>(`/user/${userId}/drafts/${sport}/${season}`);
}

// ─── Players ─────────────────────────────────────────────────────────────────

let playerCache: Record<string, SleeperPlayer> | null = null;
let playerCacheTime = 0;
const PLAYER_CACHE_TTL = 6 * 60 * 60 * 1000; // 6 hours

export async function getAllPlayers(sport = 'nfl'): Promise<Record<string, SleeperPlayer>> {
  const now = Date.now();
  if (playerCache && now - playerCacheTime < PLAYER_CACHE_TTL) {
    return playerCache;
  }
  // Always fetch fresh from API in server context
  const res = await fetch(`${BASE_URL}/players/${sport}`, {
    next: { revalidate: 21600 }, // 6 hours
  });
  if (!res.ok) throw new Error('Failed to fetch players');
  const data = await res.json();
  playerCache = data;
  playerCacheTime = now;
  return data;
}

export async function getTrendingPlayers(
  sport = 'nfl',
  type: 'add' | 'drop' = 'add',
  lookbackHours = 24,
  limit = 25
): Promise<Array<{ player_id: string; count: number }>> {
  return fetchSleeper(
    `/players/${sport}/trending/${type}?lookback_hours=${lookbackHours}&limit=${limit}`
  );
}

// ─── League State ─────────────────────────────────────────────────────────────

export async function getLeagueState(sport = 'nfl'): Promise<SleeperLeagueState> {
  return fetchSleeper<SleeperLeagueState>(`/state/${sport}`);
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

export function getAvatarUrl(avatarId: string | null | undefined, thumb = false): string {
  if (!avatarId) return '';
  if (thumb) {
    return `https://sleepercdn.com/avatars/thumbs/${avatarId}`;
  }
  return `https://sleepercdn.com/avatars/${avatarId}`;
}

export function getPlayerImageUrl(playerId: string): string {
  return `https://sleepercdn.com/content/nfl/players/thumb/${playerId}.jpg`;
}

export function getTeamLogoUrl(team: string): string {
  return `https://sleepercdn.com/images/team_logos/nfl/${team?.toLowerCase()}.png`;
}

// Get all weeks of matchups for a league
export async function getAllMatchups(
  leagueId: string,
  maxWeek: number
): Promise<SleeperMatchup[][]> {
  const weeks = Array.from({ length: maxWeek }, (_, i) => i + 1);
  const results = await Promise.all(
    weeks.map((week) => getLeagueMatchups(leagueId, week).catch(() => []))
  );
  return results;
}

// Build a map of roster_id -> user
export function buildRosterUserMap(
  rosters: import('./types').SleeperRoster[],
  users: SleeperUser[]
): Map<number, SleeperUser> {
  const userMap = new Map(users.map((u) => [u.user_id, u]));
  const rosterUserMap = new Map<number, SleeperUser>();
  for (const roster of rosters) {
    const user = userMap.get(roster.owner_id);
    if (user) {
      rosterUserMap.set(roster.roster_id, user);
    }
  }
  return rosterUserMap;
}

// Get current NFL season year
export function getCurrentSeason(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  // NFL season starts in September; before March use previous year's season
  if (month < 3) return String(year - 1);
  return String(year);
}
