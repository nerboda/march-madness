"use server";

import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";

export async function createLeague(formData: FormData) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    redirect("/auth/login");
  }

  const name = formData.get("name") as string;
  const maxPlayers = parseInt(formData.get("maxPlayers") as string) || 4;

  if (!name || name.trim().length === 0) {
    return { error: "League name is required" };
  }

  if (maxPlayers < 2 || maxPlayers > 16) {
    return { error: "Max players must be between 2 and 16" };
  }

  const userId = user.sub as string;

  // Create league
  const { data: league, error: leagueError } = await supabase
    .from("leagues")
    .insert({
      name: name.trim(),
      creator_id: userId,
      max_players: maxPlayers,
    })
    .select()
    .single();

  if (leagueError) {
    return { error: leagueError.message };
  }

  // Add creator as first member
  const { error: memberError } = await supabase
    .from("league_members")
    .insert({
      league_id: league.id,
      user_id: userId,
    });

  if (memberError) {
    return { error: memberError.message };
  }

  redirect(`/leagues/${league.id}`);
}

export async function joinLeague(formData: FormData) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    redirect("/auth/login");
  }

  const inviteCode = formData.get("inviteCode") as string;

  if (!inviteCode || inviteCode.trim().length === 0) {
    return { error: "Invite code is required" };
  }

  const userId = user.sub as string;

  // Find league by invite code
  const { data: league, error: leagueError } = await supabase
    .from("leagues")
    .select("*, league_members(count)")
    .eq("invite_code", inviteCode.trim())
    .single();

  if (leagueError || !league) {
    return { error: "Invalid invite code" };
  }

  // Check if already a member
  const { data: existing } = await supabase
    .from("league_members")
    .select("id")
    .eq("league_id", league.id)
    .eq("user_id", userId)
    .single();

  if (existing) {
    redirect(`/leagues/${league.id}`);
  }

  // Check if league is full
  const memberCount = (league.league_members as unknown as { count: number }[])?.[0]?.count ?? 0;
  if (memberCount >= league.max_players) {
    return { error: "League is full" };
  }

  if (league.draft_status !== "pre_draft") {
    return { error: "Draft has already started" };
  }

  // Join league
  const { error: joinError } = await supabase
    .from("league_members")
    .insert({
      league_id: league.id,
      user_id: userId,
    });

  if (joinError) {
    return { error: joinError.message };
  }

  redirect(`/leagues/${league.id}`);
}

export async function setDisplayName(displayName: string) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    return { error: "Not authenticated" };
  }

  const trimmed = displayName.trim();
  if (!trimmed) {
    return { error: "Display name cannot be empty" };
  }

  const { error } = await supabase
    .from("profiles")
    .update({ display_name: trimmed })
    .eq("id", user.sub as string);

  if (error) {
    return { error: error.message };
  }

  return { success: true };
}

export async function setTeamName(leagueId: string, teamName: string) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    return { error: "Not authenticated" };
  }

  const trimmed = teamName.trim();
  if (!trimmed) {
    return { error: "Team name cannot be empty" };
  }

  const { error } = await supabase
    .from("league_members")
    .update({ team_name: trimmed })
    .eq("league_id", leagueId)
    .eq("user_id", user.sub as string);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/leagues/${leagueId}`);
  return { success: true };
}

export async function setDraftTime(leagueId: string, draftTime: string) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    return { error: "Not authenticated" };
  }

  const { error } = await supabase
    .from("leagues")
    .update({ draft_start_time: draftTime })
    .eq("id", leagueId)
    .eq("creator_id", user.sub as string);

  if (error) {
    return { error: error.message };
  }

  revalidatePath(`/leagues/${leagueId}`);
  return { success: true };
}

export async function randomizeDraftOrder(leagueId: string) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    return { error: "Not authenticated" };
  }

  // Verify creator
  const { data: league } = await supabase
    .from("leagues")
    .select("creator_id")
    .eq("id", leagueId)
    .single();

  if (!league || league.creator_id !== (user.sub as string)) {
    return { error: "Only the league creator can randomize draft order" };
  }

  // Get members
  const { data: members } = await supabase
    .from("league_members")
    .select("id")
    .eq("league_id", leagueId);

  if (!members || members.length < 2) {
    return { error: "Need at least 2 members to randomize" };
  }

  // Shuffle positions
  const positions = Array.from({ length: members.length }, (_, i) => i + 1);
  for (let i = positions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [positions[i], positions[j]] = [positions[j], positions[i]];
  }

  // Update each member's position
  for (let i = 0; i < members.length; i++) {
    await supabase
      .from("league_members")
      .update({ draft_position: positions[i] })
      .eq("id", members[i].id);
  }

  revalidatePath(`/leagues/${leagueId}`);
  return { success: true };
}

export async function startDraft(leagueId: string) {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    return { error: "Not authenticated" };
  }

  // Verify creator
  const { data: league } = await supabase
    .from("leagues")
    .select("*")
    .eq("id", leagueId)
    .single();

  if (!league || league.creator_id !== (user.sub as string)) {
    return { error: "Only the league creator can start the draft" };
  }

  if (league.draft_status !== "pre_draft") {
    return { error: "Draft has already started" };
  }

  // Ensure all members have positions
  const { data: members } = await supabase
    .from("league_members")
    .select("*")
    .eq("league_id", leagueId);

  if (!members || members.length < 2) {
    return { error: "Need at least 2 members to start" };
  }

  const unpositioned = members.filter((m) => m.draft_position === null);
  if (unpositioned.length > 0) {
    return { error: "Randomize draft order first" };
  }

  // Find first picker (position 1)
  const firstPicker = members.find((m) => m.draft_position === 1);
  if (!firstPicker) {
    return { error: "No player at position 1" };
  }

  // Create draft state
  const { error: stateError } = await supabase.from("draft_state").insert({
    league_id: leagueId,
    current_pick_number: 1,
    current_picker_id: firstPicker.user_id,
    pick_deadline: new Date(Date.now() + 3 * 60 * 1000).toISOString(),
  });

  if (stateError) {
    return { error: stateError.message };
  }

  // Update league status
  const { error: leagueError } = await supabase
    .from("leagues")
    .update({ draft_status: "in_progress" })
    .eq("id", leagueId);

  if (leagueError) {
    return { error: leagueError.message };
  }

  revalidatePath(`/leagues/${leagueId}`);
  return { success: true };
}
