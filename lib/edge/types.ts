export interface EdgePlayerLike {
  player_id: string;
  first_name: string;
  last_name: string;
  full_name?: string;
  position: string;
  team: string | null;
  status: string;
  injury_status: string | null;
  years_exp?: number;
  depth_chart_order?: number | null;
  active?: boolean;
  search_rank?: number;
}

export interface PlayerSnapshot {
  player_id: string;
  status: string;
  injury_status: string | null;
  team: string | null;
  depth_chart_order?: number | null;
  search_rank?: number;
}

export interface PlayerDelta {
  player_id: string;
  changes: string[];
}

export type FitProfile = 'Balanced' | 'Need RB' | 'Need WR' | 'Need QB' | 'Upside Swing';
