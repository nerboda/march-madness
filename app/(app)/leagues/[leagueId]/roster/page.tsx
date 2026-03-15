import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { RosterView } from "@/components/league/roster-view";

export default async function RosterPage({
  params,
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const { leagueId } = await params;
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();

  if (!authData?.claims) {
    redirect("/auth/login");
  }

  const userId = authData.claims.sub as string;

  const { data: league } = await supabase
    .from("leagues")
    .select("*")
    .eq("id", leagueId)
    .single();

  if (!league) {
    redirect("/dashboard");
  }

  const [{ data: members }, { data: picks }, { data: teams }] =
    await Promise.all([
      supabase
        .from("league_members")
        .select("*, profiles(*)")
        .eq("league_id", leagueId)
        .order("draft_position", { ascending: true }),
      supabase
        .from("draft_picks")
        .select("*")
        .eq("league_id", leagueId)
        .order("pick_number", { ascending: true }),
      supabase
        .from("teams")
        .select("*")
        .eq("tournament_year", 2025)
        .order("seed", { ascending: true }),
    ]);

  const isCreator = league.creator_id === userId;

  return (
    <RosterView
      league={league}
      members={members ?? []}
      picks={picks ?? []}
      teams={teams ?? []}
      isCreator={isCreator}
    />
  );
}
