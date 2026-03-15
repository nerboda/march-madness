import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { LeagueLobby } from "@/components/league/league-lobby";

export default async function LeaguePage({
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

  // Fetch league with members and profiles
  const { data: league, error } = await supabase
    .from("leagues")
    .select("*")
    .eq("id", leagueId)
    .single();

  if (error || !league) {
    redirect("/dashboard");
  }

  // Redirect to draft if in progress
  if (league.draft_status === "in_progress") {
    redirect(`/leagues/${leagueId}/draft`);
  }

  // Redirect to roster if complete
  if (league.draft_status === "complete") {
    redirect(`/leagues/${leagueId}/roster`);
  }

  const { data: members } = await supabase
    .from("league_members")
    .select("*, profiles(*)")
    .eq("league_id", leagueId)
    .order("draft_position", { ascending: true, nullsFirst: false });

  const isCreator = league.creator_id === userId;

  return (
    <LeagueLobby
      league={league}
      members={members ?? []}
      isCreator={isCreator}
      userId={userId}
    />
  );
}
