import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Button } from "@/components/ui/button";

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

  const teamsById = new Map((teams ?? []).map((t) => [t.id, t]));

  const REGIONS = ["East", "West", "South", "Midwest"] as const;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{league.name}</h1>
          <p className="text-muted-foreground">
            Draft Complete &middot; Rosters
          </p>
        </div>
        <Button asChild variant="outline">
          <Link href="/dashboard">Back to Leagues</Link>
        </Button>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {(members ?? []).map((member) => {
          const memberPicks = (picks ?? [])
            .filter((p) => p.user_id === member.user_id)
            .map((p) => ({
              ...p,
              team: teamsById.get(p.team_id),
            }));

          // Group by region
          const byRegion = new Map<string, typeof memberPicks>();
          for (const pick of memberPicks) {
            const region = pick.team?.region ?? "Unknown";
            if (!byRegion.has(region)) byRegion.set(region, []);
            byRegion.get(region)!.push(pick);
          }

          return (
            <Card key={member.id}>
              <CardHeader>
                <CardTitle>
                  {(member.profiles as { display_name?: string | null })
                    ?.display_name ??
                    (member.profiles as { email?: string | null })?.email ??
                    "Unknown"}
                </CardTitle>
                <p className="text-sm text-muted-foreground">
                  {memberPicks.length} teams drafted
                </p>
              </CardHeader>
              <CardContent>
                <div className="flex flex-col gap-3">
                  {REGIONS.map((region) => {
                    const regionPicks = byRegion.get(region) ?? [];
                    if (regionPicks.length === 0) return null;

                    return (
                      <div key={region}>
                        <p className="text-xs font-semibold text-muted-foreground mb-1">
                          {region}
                        </p>
                        <div className="flex flex-wrap gap-1">
                          {regionPicks
                            .sort(
                              (a, b) =>
                                (a.team?.seed ?? 99) - (b.team?.seed ?? 99)
                            )
                            .map((pick) => (
                              <Badge key={pick.id} variant="secondary">
                                #{pick.team?.seed} {pick.team?.name}
                              </Badge>
                            ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
