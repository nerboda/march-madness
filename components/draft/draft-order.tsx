"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getPickerForPick } from "@/lib/draft-utils";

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

interface DraftOrderProps {
  members: Member[];
  currentPickNumber: number;
  totalTeams: number;
}

export function DraftOrder({
  members,
  currentPickNumber,
  totalTeams,
}: DraftOrderProps) {
  const numPlayers = members.length;
  const membersByPosition = new Map(
    members.map((m) => [m.draft_position, m])
  );

  // Show a window of picks around the current pick
  const windowSize = 12;
  const startPick = Math.max(1, currentPickNumber - 2);
  const endPick = Math.min(totalTeams, startPick + windowSize - 1);

  const upcomingPicks = [];
  for (let pick = startPick; pick <= endPick; pick++) {
    const position = getPickerForPick(pick, numPlayers);
    const member = membersByPosition.get(position);
    const round = Math.floor((pick - 1) / numPlayers) + 1;

    upcomingPicks.push({
      pickNumber: pick,
      round,
      member,
      isCurrent: pick === currentPickNumber,
      isPast: pick < currentPickNumber,
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm">Draft Order</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <ScrollArea className="h-[300px]">
          <div className="flex flex-col">
            {upcomingPicks.map((pick) => (
              <div
                key={pick.pickNumber}
                className={`flex items-center gap-3 px-4 py-2 text-sm ${
                  pick.isCurrent
                    ? "bg-primary/10 border-l-2 border-primary font-semibold"
                    : pick.isPast
                      ? "opacity-50"
                      : ""
                }`}
              >
                <span className="text-muted-foreground w-6 text-right text-xs">
                  #{pick.pickNumber}
                </span>
                <span className="text-muted-foreground text-xs w-8">
                  R{pick.round}
                </span>
                <span className="truncate">
                  {pick.member?.profiles?.display_name ??
                    pick.member?.profiles?.email ??
                    "—"}
                </span>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
