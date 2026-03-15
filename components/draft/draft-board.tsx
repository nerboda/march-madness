"use client";

import { useEffect, useState, useCallback } from "react";
import { createClient } from "@/lib/supabase/client";
import { PickTimer } from "./pick-timer";
import { TeamGrid } from "./team-grid";
import { DraftOrder } from "./draft-order";
import { PickedTeams } from "./picked-teams";
import { PickConfirmationDialog } from "./pick-confirmation-dialog";
import {
  makePick,
  autoPickOnTimeout,
  pauseDraft,
  resumeDraft,
} from "@/lib/actions/draft-actions";
import { Button } from "@/components/ui/button";
import { useRouter } from "next/navigation";
import { PauseIcon, PlayIcon } from "lucide-react";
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
  isCreator: boolean;
}

export function DraftBoard({
  league,
  draftState: initialDraftState,
  members,
  teams,
  picks: initialPicks,
  userId,
  isCreator,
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
  const canPick = isMyTurn || isCreator;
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
      if (!canPick || pickedTeamIds.has(team.id) || draftState.is_paused)
        return;
      setSelectedTeam(team);
      setIsPickDialogOpen(true);
    },
    [canPick, pickedTeamIds, draftState.is_paused]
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
    if (draftState.is_paused) return;
    const result = await autoPickOnTimeout(league.id);
    if (result.error) {
      if (!result.error.includes("deadline has not passed")) {
        console.error("Auto-pick failed:", result.error);
      }
    }
  }, [league.id, draftState.is_paused]);

  const handlePauseResume = async () => {
    if (draftState.is_paused) {
      const result = await resumeDraft(league.id);
      if (result.error) console.error("Resume failed:", result.error);
    } else {
      const result = await pauseDraft(league.id);
      if (result.error) console.error("Pause failed:", result.error);
    }
  };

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
            {draftState.is_paused ? (
              <span className="text-yellow-500 font-semibold">Paused</span>
            ) : isMyTurn ? (
              <span className="text-primary font-semibold">Your turn!</span>
            ) : (
              <span>
                {currentPicker?.profiles?.display_name ??
                  currentPicker?.profiles?.email ??
                  "..."}{" "}
                is picking
              </span>
            )}
            {isCreator && !isMyTurn && !draftState.is_paused && (
              <span className="text-xs ml-2">(you can pick for them)</span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {isCreator && (
            <Button
              variant="outline"
              size="sm"
              onClick={handlePauseResume}
            >
              {draftState.is_paused ? (
                <>
                  <PlayIcon className="mr-2 h-4 w-4" />
                  Resume
                </>
              ) : (
                <>
                  <PauseIcon className="mr-2 h-4 w-4" />
                  Pause
                </>
              )}
            </Button>
          )}
          <PickTimer
            deadline={draftState.is_paused ? null : draftState.pick_deadline}
            onTimeout={handleTimeout}
            isMyTurn={isMyTurn}
            isPaused={draftState.is_paused}
            timeRemaining={draftState.time_remaining_seconds}
          />
        </div>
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
            isMyTurn={canPick && !draftState.is_paused}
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
