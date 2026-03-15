"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Badge } from "@/components/ui/badge";
import type { Database } from "@/lib/database.types";

type Team = Database["public"]["Tables"]["teams"]["Row"];
type DraftPick = Database["public"]["Tables"]["draft_picks"]["Row"];

interface Member {
  id: string;
  user_id: string;
  draft_position: number | null;
  profiles: {
    id: string;
    display_name: string | null;
    email: string | null;
  } | null;
}

interface PickedTeamsProps {
  members: Member[];
  picks: DraftPick[];
  teams: Team[];
}

export function PickedTeams({ members, picks, teams }: PickedTeamsProps) {
  const teamsById = new Map(teams.map((t) => [t.id, t]));

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Rosters</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[400px]">
          <div className="flex flex-col gap-4 px-4 pb-4">
            {members.map((member) => {
              const memberPicks = picks
                .filter((p) => p.user_id === member.user_id)
                .map((p) => ({
                  ...p,
                  team: teamsById.get(p.team_id),
                }))
                .sort(
                  (a, b) => (a.team?.seed ?? 99) - (b.team?.seed ?? 99)
                );

              return (
                <div key={member.id}>
                  <p className="text-sm font-semibold mb-1">
                    {member.profiles?.display_name ??
                      member.profiles?.email ??
                      "Unknown"}
                    <span className="ml-2 text-muted-foreground font-normal">
                      ({memberPicks.length})
                    </span>
                  </p>
                  <div className="flex flex-wrap gap-1">
                    {memberPicks.length === 0 ? (
                      <span className="text-xs text-muted-foreground">
                        No picks yet
                      </span>
                    ) : (
                      memberPicks.map((pick) => (
                        <Badge
                          key={pick.id}
                          variant="secondary"
                          className="text-xs"
                        >
                          {pick.team
                            ? `${pick.team.region} ${pick.team.seed}`
                            : "?"}
                        </Badge>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
