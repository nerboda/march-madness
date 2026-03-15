import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { DraftBoard } from "@/components/draft/draft-board";

export default async function DraftPage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const { leagueId } = await params;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    redirect("/auth/login");
  }

  const userId = user.sub as string;

  // Fetch league
  const { data: league } = await supabase
    .from("leagues")
    .select("*")
    .eq("id", leagueId)
    .single();

  if (!league) {
    redirect("/dashboard");
  }

  if (league.draft_status === "pre_draft") {
    redirect(`/leagues/${leagueId}`);
  }

  if (league.draft_status === "complete") {
    redirect(`/leagues/${leagueId}/roster`);
  }

  // Fetch all needed data
  const [
    { data: draftState },
    { data: members },
    { data: teams },
    { data: picks },
  ] = await Promise.all([
    supabase
      .from("draft_state")
      .select("*")
      .eq("league_id", leagueId)
      .single(),
    supabase
      .from("league_members")
      .select("*, profiles(*)")
      .eq("league_id", leagueId)
      .order("draft_position", { ascending: true }),
    supabase
      .from("teams")
      .select("*")
      .eq("tournament_year", 2025)
      .order("seed", { ascending: true }),
    supabase
      .from("draft_picks")
      .select("*")
      .eq("league_id", leagueId)
      .order("pick_number", { ascending: true }),
  ]);

  const isCreator = league.creator_id === userId;

  return (
    <DraftBoard
      league={league}
      draftState={draftState!}
      members={members ?? []}
      teams={teams ?? []}
      picks={picks ?? []}
      userId={userId}
      isCreator={isCreator}
    />
  );
}
