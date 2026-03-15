"use server";

import { createClient } from "@/lib/supabase/server";
import type { Json } from "@/lib/database.types";

export async function makePick(leagueId: string, teamId: string) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    return { error: "Not authenticated" };
  }

  const { data, error } = await supabase.rpc("make_draft_pick", {
    p_league_id: leagueId,
    p_team_id: teamId,
    p_is_auto: false,
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true, data: data as unknown as Json };
}

export async function autoPickOnTimeout(leagueId: string) {
  const supabase = await createClient();

  const { data, error } = await supabase.rpc("auto_pick_on_timeout", {
    p_league_id: leagueId,
  });

  if (error) {
    return { error: error.message };
  }

  return { success: true, data: data as unknown as Json };
}
