// Sleeper API Types

export interface SleeperUser {
  user_id: string;
  username: string;
  display_name: string;
  avatar: string | null;
  metadata?: {
    team_name?: string;
  };
}

export interface SleeperLeague {
  league_id: string;
  name: string;
  season: string;
  sport: string;
  status: string;
  draft_id: string;
  settings: {
    num_teams: number;
    playoff_week_start: number;
    playoff_teams: number;
    type: number; // 0=redraft, 2=dynasty
    waiver_type: number;
    trade_deadline: number;
    max_keepers?: number;
    reserve_slots?: number;
  };
  scoring_settings: Record<string, number>;
  roster_positions: string[];
  avatar: string | null;
  total_rosters: number;
  previous_league_id?: string;
}

export interface SleeperRoster {
  roster_id: number;
  owner_id: string;
  league_id: string;
  players: string[];
  starters: string[];
  reserve: string[] | null;
  taxi: string[] | null;
  settings: {
    wins: number;
    losses: number;
    ties: number;
    fpts: number;
    fpts_decimal: number;
    fpts_against: number;
    fpts_against_decimal: number;
    waiver_priority?: number;
    waiver_budget_used?: number;
    total_moves?: number;
    streak?: string;
    rank?: number;
  };
  metadata?: {
    streak?: string;
    record?: string;
  };
}

export interface SleeperMatchup {
  matchup_id: number;
  roster_id: number;
  points: number;
  starters: string[];
  starters_points: number[];
  players: string[];
  players_points: Record<string, number>;
  custom_points: null | number;
}

export interface SleeperPlayer {
  player_id: string;
  first_name: string;
  last_name: string;
  full_name?: string;
  position: string;
  team: string | null;
  status: string;
  injury_status: string | null;
  injury_body_part?: string | null;
  injury_start_date?: string | null;
  injury_notes?: string | null;
  number?: number;
  depth_chart_position?: string | null;
  depth_chart_order?: number | null;
  college?: string;
  age?: number;
  height?: string;
  weight?: string;
  years_exp?: number;
  birth_date?: string;
  espn_id?: number;
  yahoo_id?: number;
  fantasy_data_id?: number;
  sport: string;
  active?: boolean;
  search_rank?: number;
  search_full_name?: string;
}

export interface SleeperDraft {
  draft_id: string;
  league_id: string;
  season: string;
  type: string; // snake, auction, linear
  status: string; // pre_draft, drafting, complete
  sport: string;
  season_type: string;
  settings: {
    teams: number;
    slots_wr: number;
    slots_rb: number;
    slots_qb: number;
    slots_te: number;
    slots_flex: number;
    slots_k: number;
    slots_def: number;
    rounds: number;
    pick_timer?: number;
    reversal_round?: number;
    cpu_autopick?: number;
  };
  draft_order: Record<string, number> | null;
  pick_order: string[] | null;
  slot_to_roster_id?: Record<string, number>;
  metadata: {
    scoring_type?: string;
    name?: string;
    description?: string;
  };
  created: number;
  start_time: number;
  last_picked?: number;
}

export interface SleeperDraftPick {
  pick_no: number;
  round: number;
  roster_id: number;
  player_id: string;
  picked_by: string;
  metadata: {
    first_name: string;
    last_name: string;
    position: string;
    team: string;
    sport?: string;
    slot_name?: string;
    years_exp?: string;
    injury_status?: string;
    number?: string;
    news_updated?: string;
  };
  is_keeper?: boolean | null;
  draft_id: string;
}

export interface SleeperTransaction {
  transaction_id: string;
  type: 'trade' | 'free_agent' | 'waiver' | 'waiver_failed';
  status: 'complete' | 'failed';
  leg?: number;
  roster_ids: number[];
  consenter_ids: number[];
  adds: Record<string, number> | null; // player_id -> roster_id
  drops: Record<string, number> | null; // player_id -> roster_id
  draft_picks: Array<{
    round: number;
    season: string;
    roster_id: number;
    previous_owner_id: number;
    owner_id: number;
  }>;
  waiver_budget: Array<{
    sender: number;
    receiver: number;
    amount: number;
  }>;
  created: number;
  status_updated: number;
  settings?: {
    waiver_bid?: number;
    priority?: number;
    seq?: number;
  };
  metadata?: {
    notes?: string;
  };
}

export interface SleeperLeagueState {
  season: string;
  season_type: string;
  week: number;
  display_week: number;
  leg: number;
  previous_season: string;
}

export interface SleeperTradedPick {
  season: string;
  round: number;
  roster_id: number;
  previous_owner_id: number;
  owner_id: number;
}

export interface ProcessedLeagueData {
  league: SleeperLeague;
  rosters: SleeperRoster[];
  users: SleeperUser[];
  matchups?: SleeperMatchup[][];
  currentWeek: number;
}
