import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data: authData } = await supabase.auth.getClaims();
  const user = authData?.claims;

  if (!user) {
    redirect("/auth/login");
  }

  const userId = user.sub as string;

  // Fetch league IDs the user is a member of
  const { data: memberships } = await supabase
    .from("league_members")
    .select("league_id, draft_position")
    .eq("user_id", userId);

  const leagueIds = (memberships ?? []).map((m) => m.league_id);

  const { data: leagueRows } = leagueIds.length > 0
    ? await supabase.from("leagues").select("*").in("id", leagueIds)
    : { data: [] as never[] };

  const positionMap = new Map(
    (memberships ?? []).map((m) => [m.league_id, m.draft_position])
  );

  const leagues = (leagueRows ?? []).map((l) => ({
    ...l,
    draft_position: positionMap.get(l.id) ?? null,
  }));

  return (
    <div className="flex flex-col gap-8">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold">My Leagues</h1>
        <div className="flex gap-3">
          <Button asChild variant="outline">
            <Link href="/leagues/join">Join League</Link>
          </Button>
          <Button asChild>
            <Link href="/leagues/new">Create League</Link>
          </Button>
        </div>
      </div>

      {leagues.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-4 py-12">
            <p className="text-muted-foreground text-lg">
              You haven&apos;t joined any leagues yet.
            </p>
            <div className="flex gap-3">
              <Button asChild variant="outline">
                <Link href="/leagues/join">Join with Code</Link>
              </Button>
              <Button asChild>
                <Link href="/leagues/new">Create a League</Link>
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {leagues.map((league) => (
            <Link key={league.id as string} href={`/leagues/${league.id}`}>
              <Card className="hover:border-primary/50 transition-colors cursor-pointer">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <CardTitle>{league.name as string}</CardTitle>
                    <StatusBadge status={league.draft_status as string} />
                  </div>
                  <CardDescription>
                    {league.draft_position
                      ? `Draft position: #${league.draft_position}`
                      : "Draft order not set"}
                  </CardDescription>
                </CardHeader>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  switch (status) {
    case "pre_draft":
      return <Badge variant="secondary">Pre-Draft</Badge>;
    case "in_progress":
      return <Badge variant="default">Drafting</Badge>;
    case "complete":
      return <Badge variant="outline">Complete</Badge>;
    default:
      return null;
  }
}
