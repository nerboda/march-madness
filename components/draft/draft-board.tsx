"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { PickTimer } from "./pick-timer";
import { TeamGrid } from "./team-grid";
import { DraftOrder } from "./draft-order";
import { PickedTeams } from "./picked-teams";
import { PickConfirmationDialog } from "./pick-confirmation-dialog";
import { makePick, autoPickOnTimeout } from "@/lib/actions/draft-actions";
import { useRouter } from "next/navigation";
import type { Database } from "@/lib/database.types";

type League = Database["public"]["Tables"]["leagues"]["Row"];
type DraftState = Database["public"]["Tables"]["draft_state"]["Row"];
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

interface DraftBoardProps {
  league: League;
  draftState: DraftState;
  members: Member[];
  teams: Team[];
  picks: DraftPick[];
  userId: string;
}

export function DraftBoard({
  league,
  draftState: initialDraftState,
  members,
  teams,
  picks: initialPicks,
  userId,
}: DraftBoardProps) {
  const [draftState, setDraftState] = useState(initialDraftState);
  const [picks, setPicks] = useState(initialPicks);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [isPickDialogOpen, setIsPickDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [draftComplete, setDraftComplete] = useState(
    league.draft_status === "complete"
  );
  const router = useRouter();

  const isMyTurn = draftState.current_picker_id === userId;
  const pickedTeamIds = new Set(picks.map((p) => p.team_id));

  // Subscribe to realtime updates
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel(`draft-${league.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "draft_picks",
          filter: `league_id=eq.${league.id}`,
        },
        (payload) => {
          const newPick = payload.new as DraftPick;
          setPicks((prev) => {
            if (prev.some((p) => p.id === newPick.id)) return prev;
            return [...prev, newPick];
          });
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "draft_state",
          filter: `league_id=eq.${league.id}`,
        },
        (payload) => {
          setDraftState(payload.new as DraftState);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "leagues",
          filter: `id=eq.${league.id}`,
        },
        (payload) => {
          const updated = payload.new as League;
          if (updated.draft_status === "complete") {
            setDraftComplete(true);
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [league.id]);

  const handleTeamClick = useCallback(
    (team: Team) => {
      if (!isMyTurn || pickedTeamIds.has(team.id)) return;
      setSelectedTeam(team);
      setIsPickDialogOpen(true);
    },
    [isMyTurn, pickedTeamIds]
  );

  const handleConfirmPick = async () => {
    if (!selectedTeam) return;
    setIsSubmitting(true);

    const result = await makePick(league.id, selectedTeam.id);

    setIsSubmitting(false);
    setIsPickDialogOpen(false);
    setSelectedTeam(null);

    if (result.error) {
      console.error("Pick failed:", result.error);
    }
  };

  const handleTimeout = useCallback(async () => {
    // Any client can trigger auto-pick; DB lock prevents duplicates
    const result = await autoPickOnTimeout(league.id);
    if (result.error) {
      // "Pick deadline has not passed" means clock skew or another client already handled it.
      // Other errors are logged. The timer will retry automatically.
      if (!result.error.includes("deadline has not passed")) {
        console.error("Auto-pick failed:", result.error);
      }
    }
  }, [league.id]);

  if (draftComplete) {
    router.push(`/leagues/${league.id}/roster`);
    return null;
  }

  const currentPicker = members.find(
    (m) => m.user_id === draftState.current_picker_id
  );

  return (
    <div className="flex flex-col gap-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">{league.name} - Draft</h1>
          <p className="text-muted-foreground">
            Pick #{draftState.current_pick_number} &middot;{" "}
            {isMyTurn ? (
              <span className="text-primary font-semibold">Your turn!</span>
            ) : (
              <span>
                {currentPicker?.profiles?.display_name ??
                  currentPicker?.profiles?.email ??
                  "..."}{" "}
                is picking
              </span>
            )}
          </p>
        </div>
        <PickTimer
          deadline={draftState.pick_deadline}
          onTimeout={handleTimeout}
          isMyTurn={isMyTurn}
        />
      </div>

      {/* Main grid */}
      <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
        <div className="flex flex-col gap-4">
          <TeamGrid
            teams={teams}
            pickedTeamIds={pickedTeamIds}
            picks={picks}
            members={members}
            onTeamClick={handleTeamClick}
            isMyTurn={isMyTurn}
          />
        </div>
        <div className="flex flex-col gap-4">
          <DraftOrder
            members={members}
            currentPickNumber={draftState.current_pick_number}
            totalTeams={teams.length}
          />
          <PickedTeams members={members} picks={picks} teams={teams} />
        </div>
      </div>

      <PickConfirmationDialog
        team={selectedTeam}
        isOpen={isPickDialogOpen}
        onClose={() => setIsPickDialogOpen(false)}
        onConfirm={handleConfirmPick}
        isSubmitting={isSubmitting}
      />
    </div>
  );
}
