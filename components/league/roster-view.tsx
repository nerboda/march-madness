"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import Link from "next/link";
import { PencilIcon } from "lucide-react";
import { editDraftPick } from "@/lib/actions/draft-actions";
import type { Database } from "@/lib/database.types";

type League = Database["public"]["Tables"]["leagues"]["Row"];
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

interface RosterViewProps {
  league: League;
  members: Member[];
  picks: DraftPick[];
  teams: Team[];
  isCreator: boolean;
}

const REGIONS = ["East", "West", "South", "Midwest"] as const;

export function RosterView({
  league,
  members,
  picks,
  teams,
  isCreator,
}: RosterViewProps) {
  const [editingPick, setEditingPick] = useState<DraftPick | null>(null);
  const [newTeamId, setNewTeamId] = useState<string>("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const teamsById = new Map(teams.map((t) => [t.id, t]));

  const handleEditPick = (pick: DraftPick) => {
    setEditingPick(pick);
    setNewTeamId(pick.team_id);
    setError(null);
  };

  const handleConfirmEdit = () => {
    if (!editingPick || !newTeamId) return;
    startTransition(async () => {
      setError(null);
      const result = await editDraftPick(league.id, editingPick.id, newTeamId);
      if (result.error) {
        setError(result.error);
      } else {
        setEditingPick(null);
        router.refresh();
      }
    });
  };

  const editingTeam = editingPick ? teamsById.get(editingPick.team_id) : null;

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
        {members.map((member) => {
          const memberPicks = picks
            .filter((p) => p.user_id === member.user_id)
            .map((p) => ({
              ...p,
              team: teamsById.get(p.team_id),
            }));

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
                  {member.profiles?.display_name ??
                    member.profiles?.email ??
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
                              <span
                                key={pick.id}
                                className="inline-flex items-center gap-1"
                              >
                                <Badge variant="secondary">
                                  #{pick.team?.seed} {pick.team?.name}
                                </Badge>
                                {isCreator && (
                                  <button
                                    onClick={() => handleEditPick(pick)}
                                    className="text-muted-foreground hover:text-foreground transition-colors"
                                  >
                                    <PencilIcon className="h-3 w-3" />
                                  </button>
                                )}
                              </span>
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

      {/* Edit Pick Dialog */}
      <Dialog
        open={!!editingPick}
        onOpenChange={(open) => !open && setEditingPick(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit Pick</DialogTitle>
            <DialogDescription>
              Change the team for this pick. If the new team is already assigned
              to another player, they will swap.
            </DialogDescription>
          </DialogHeader>
          {editingPick && (
            <div className="flex flex-col gap-4">
              <div>
                <p className="text-sm text-muted-foreground mb-1">
                  Current team
                </p>
                <p className="font-medium">
                  {editingTeam
                    ? `${editingTeam.region} #${editingTeam.seed} — ${editingTeam.name}`
                    : "Unknown"}
                </p>
              </div>
              <div>
                <p className="text-sm text-muted-foreground mb-1">
                  New team
                </p>
                <Select value={newTeamId} onValueChange={setNewTeamId}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select a team" />
                  </SelectTrigger>
                  <SelectContent>
                    {teams.map((team) => (
                      <SelectItem key={team.id} value={team.id}>
                        {team.region} #{team.seed} — {team.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              {error && <p className="text-sm text-red-500">{error}</p>}
            </div>
          )}
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setEditingPick(null)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              onClick={handleConfirmEdit}
              disabled={isPending || newTeamId === editingPick?.team_id}
            >
              {isPending ? "Saving..." : "Save Change"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
