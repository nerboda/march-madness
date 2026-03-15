export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          display_name: string | null;
          email: string | null;
          created_at: string;
        };
        Insert: {
          id: string;
          display_name?: string | null;
          email?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          display_name?: string | null;
          email?: string | null;
          created_at?: string;
        };
      };
      leagues: {
        Row: {
          id: string;
          name: string;
          invite_code: string;
          creator_id: string;
          max_players: number;
          draft_status: "pre_draft" | "in_progress" | "complete";
          draft_start_time: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          invite_code?: string;
          creator_id: string;
          max_players?: number;
          draft_status?: "pre_draft" | "in_progress" | "complete";
          draft_start_time?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          invite_code?: string;
          creator_id?: string;
          max_players?: number;
          draft_status?: "pre_draft" | "in_progress" | "complete";
          draft_start_time?: string | null;
          created_at?: string;
        };
      };
      league_members: {
        Row: {
          id: string;
          league_id: string;
          user_id: string;
          team_name: string | null;
          draft_position: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          league_id: string;
          user_id: string;
          team_name?: string | null;
          draft_position?: number | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          league_id?: string;
          user_id?: string;
          team_name?: string | null;
          draft_position?: number | null;
          created_at?: string;
        };
      };
      teams: {
        Row: {
          id: string;
          name: string;
          seed: number;
          region: "East" | "West" | "South" | "Midwest";
          tournament_year: number;
          is_play_in: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          seed: number;
          region: "East" | "West" | "South" | "Midwest";
          tournament_year?: number;
          is_play_in?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          seed?: number;
          region?: "East" | "West" | "South" | "Midwest";
          tournament_year?: number;
          is_play_in?: boolean;
          created_at?: string;
        };
      };
      draft_picks: {
        Row: {
          id: string;
          league_id: string;
          user_id: string;
          team_id: string;
          pick_number: number;
          round: number;
          was_auto_pick: boolean;
          created_at: string;
        };
        Insert: {
          id?: string;
          league_id: string;
          user_id: string;
          team_id: string;
          pick_number: number;
          round: number;
          was_auto_pick?: boolean;
          created_at?: string;
        };
        Update: {
          id?: string;
          league_id?: string;
          user_id?: string;
          team_id?: string;
          pick_number?: number;
          round?: number;
          was_auto_pick?: boolean;
          created_at?: string;
        };
      };
      draft_state: {
        Row: {
          league_id: string;
          current_pick_number: number;
          current_picker_id: string | null;
          pick_deadline: string | null;
          is_paused: boolean;
          time_remaining_seconds: number | null;
          created_at: string;
        };
        Insert: {
          league_id: string;
          current_pick_number?: number;
          current_picker_id?: string | null;
          pick_deadline?: string | null;
          is_paused?: boolean;
          time_remaining_seconds?: number | null;
          created_at?: string;
        };
        Update: {
          league_id?: string;
          current_pick_number?: number;
          current_picker_id?: string | null;
          pick_deadline?: string | null;
          is_paused?: boolean;
          time_remaining_seconds?: number | null;
          created_at?: string;
        };
      };
    };
    Functions: {
      get_snake_position: {
        Args: { pick_num: number; num_players: number };
        Returns: number;
      };
      make_draft_pick: {
        Args: { p_league_id: string; p_team_id: string; p_is_auto?: boolean };
        Returns: Json;
      };
      auto_pick_on_timeout: {
        Args: { p_league_id: string };
        Returns: Json;
      };
      pause_draft: {
        Args: { p_league_id: string };
        Returns: Json;
      };
      resume_draft: {
        Args: { p_league_id: string };
        Returns: Json;
      };
      edit_draft_pick: {
        Args: { p_league_id: string; p_pick_id: string; p_new_team_id: string };
        Returns: Json;
      };
    };
  };
}
