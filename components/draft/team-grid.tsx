"use client";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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

interface TeamGridProps {
  teams: Team[];
  pickedTeamIds: Set<string>;
  picks: DraftPick[];
  members: Member[];
  onTeamClick: (team: Team) => void;
  isMyTurn: boolean;
}

const REGIONS = ["East", "West", "South", "Midwest"] as const;

export function TeamGrid({
  teams,
  pickedTeamIds,
  picks,
  members,
  onTeamClick,
  isMyTurn,
}: TeamGridProps) {
  const picksByTeamId = new Map(picks.map((p) => [p.team_id, p]));
  const membersByUserId = new Map(members.map((m) => [m.user_id, m]));

  return (
    <Tabs defaultValue="East">
      <TabsList className="grid w-full grid-cols-4">
        {REGIONS.map((region) => (
          <TabsTrigger key={region} value={region}>
            {region}
          </TabsTrigger>
        ))}
      </TabsList>
      {REGIONS.map((region) => {
        const regionTeams = teams
          .filter((t) => t.region === region)
          .sort((a, b) => a.seed - b.seed);

        return (
          <TabsContent key={region} value={region}>
            <Card>
              <CardHeader>
                <CardTitle>{region} Region</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {regionTeams.map((team) => {
                    const isPicked = pickedTeamIds.has(team.id);
                    const pick = picksByTeamId.get(team.id);
                    const picker = pick
                      ? membersByUserId.get(pick.user_id)
                      : null;

                    return (
                      <button
                        key={team.id}
                        onClick={() => onTeamClick(team)}
                        disabled={isPicked || !isMyTurn}
                        className={`relative rounded-lg border p-3 text-left transition-colors ${
                          isPicked
                            ? "bg-muted opacity-60 cursor-not-allowed"
                            : isMyTurn
                              ? "hover:border-primary hover:bg-primary/5 cursor-pointer"
                              : "cursor-default"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-secondary text-xs font-bold">
                            {team.seed}
                          </span>
                          <span className="text-sm font-medium truncate">
                            {team.name}
                          </span>
                        </div>
                        {isPicked && picker && (
                          <p className="mt-1 text-xs text-muted-foreground truncate">
                            {picker.profiles?.display_name ??
                              picker.profiles?.email}
                          </p>
                        )}
                      </button>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        );
      })}
    </Tabs>
  );
}
