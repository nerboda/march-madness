"use client";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  randomizeDraftOrder,
  startDraft,
  setTeamName,
  setDisplayName,
} from "@/lib/actions/league-actions";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  CopyIcon,
  CheckIcon,
  ShuffleIcon,
  PlayIcon,
  PencilIcon,
} from "lucide-react";

interface LeagueLobbyProps {
  league: {
    id: string;
    name: string;
    invite_code: string;
    creator_id: string;
    max_players: number;
    draft_status: string;
    draft_start_time: string | null;
  };
  members: {
    id: string;
    user_id: string;
    team_name: string | null;
    draft_position: number | null;
    profiles: {
      id: string;
      display_name: string | null;
      email: string | null;
    } | null;
  }[];
  isCreator: boolean;
  userId: string;
}

export function LeagueLobby({
  league,
  members,
  isCreator,
  userId,
}: LeagueLobbyProps) {
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [editingTeamName, setEditingTeamName] = useState(false);
  const [teamNameValue, setTeamNameValue] = useState(
    () => members.find((m) => m.user_id === userId)?.team_name ?? ""
  );
  const [editingDisplayName, setEditingDisplayName] = useState(false);
  const myMember = members.find((m) => m.user_id === userId);
  const [displayNameValue, setDisplayNameValue] = useState(
    () => myMember?.profiles?.display_name ?? ""
  );
  const router = useRouter();

  const invitePath = `/invite/${league.invite_code}`;

  const copyInviteLink = async () => {
    const fullUrl = `${window.location.origin}${invitePath}`;
    await navigator.clipboard.writeText(fullUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleRandomize = () => {
    startTransition(async () => {
      setError(null);
      const result = await randomizeDraftOrder(league.id);
      if (result.error) {
        setError(result.error);
      } else {
        router.refresh();
      }
    });
  };

  const handleStartDraft = () => {
    startTransition(async () => {
      setError(null);
      const result = await startDraft(league.id);
      if (result.error) {
        setError(result.error);
      } else {
        router.push(`/leagues/${league.id}/draft`);
      }
    });
  };

  const handleSaveTeamName = () => {
    startTransition(async () => {
      const result = await setTeamName(league.id, teamNameValue);
      if (result.error) {
        setError(result.error);
      } else {
        setEditingTeamName(false);
        router.refresh();
      }
    });
  };

  const handleSaveDisplayName = () => {
    startTransition(async () => {
      const result = await setDisplayName(displayNameValue);
      if (result.error) {
        setError(result.error);
      } else {
        setEditingDisplayName(false);
        router.refresh();
      }
    });
  };

  const allPositioned = members.every((m) => m.draft_position !== null);

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">{league.name}</h1>
          <p className="text-muted-foreground">
            {members.length} / {league.max_players} players
          </p>
        </div>
        <Badge variant="secondary">Pre-Draft</Badge>
      </div>

      {/* Invite Link */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Invite Link</CardTitle>
          <CardDescription>Share this link to invite players</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <code className="flex-1 rounded bg-muted px-3 py-2 text-sm font-mono truncate">
              {invitePath}
            </code>
            <Button variant="outline" size="sm" onClick={copyInviteLink}>
              {copied ? (
                <CheckIcon className="h-4 w-4" />
              ) : (
                <CopyIcon className="h-4 w-4" />
              )}
            </Button>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Code:{" "}
            <span className="font-mono font-bold">{league.invite_code}</span>
          </p>
        </CardContent>
      </Card>

      {/* Members */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Members</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex flex-col gap-2">
            {members.map((member) => {
              const isMe = member.user_id === userId;

              return (
                <div
                  key={member.id}
                  className="flex items-center justify-between rounded-lg border p-3"
                >
                  <div className="flex items-center gap-3">
                    {member.draft_position && (
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-primary-foreground text-sm font-bold">
                        {member.draft_position}
                      </span>
                    )}
                    <div>
                      <p className="font-medium">
                        {member.profiles?.display_name ??
                          member.profiles?.email ??
                          "Unknown"}
                      </p>
                      {member.team_name && (
                        <p className="text-sm text-muted-foreground">
                          {member.team_name}
                        </p>
                      )}
                      {member.user_id === league.creator_id && (
                        <Badge variant="outline" className="text-xs">
                          Creator
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {isMe && (
                      <Badge variant="secondary">You</Badge>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </CardContent>
      </Card>

      {/* Your Profile */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Your Profile</CardTitle>
          <CardDescription>
            Set your display name and team name for this league
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {/* Display Name */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-1">
              Display Name
            </p>
            {editingDisplayName ? (
              <div className="flex gap-2">
                <Input
                  value={displayNameValue}
                  onChange={(e) => setDisplayNameValue(e.target.value)}
                  placeholder="Your name"
                  maxLength={40}
                />
                <Button onClick={handleSaveDisplayName} disabled={isPending}>
                  Save
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setEditingDisplayName(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-sm">
                  {myMember?.profiles?.display_name || (
                    <span className="text-muted-foreground italic">
                      Not set
                    </span>
                  )}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingDisplayName(true)}
                >
                  <PencilIcon className="h-4 w-4" /> Edit
                </Button>
              </div>
            )}
          </div>
          {/* Team Name */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground mb-1">
              Team Name
            </p>
            {editingTeamName ? (
              <div className="flex gap-2">
                <Input
                  value={teamNameValue}
                  onChange={(e) => setTeamNameValue(e.target.value)}
                  placeholder="e.g. Bracket Busters"
                  maxLength={40}
                />
                <Button onClick={handleSaveTeamName} disabled={isPending}>
                  Save
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setEditingTeamName(false)}
                  disabled={isPending}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-3">
                <span className="text-sm">
                  {myMember?.team_name || (
                    <span className="text-muted-foreground italic">
                      Not set
                    </span>
                  )}
                </span>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setEditingTeamName(true)}
                >
                  <PencilIcon className="h-4 w-4" /> Edit
                </Button>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Creator Controls */}
      {isCreator && (
        <Card>
          <CardHeader>
            <CardTitle className="text-lg">Draft Controls</CardTitle>
            <CardDescription>
              Randomize the draft order, then start the draft when everyone is
              ready.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            {error && <p className="text-sm text-red-500">{error}</p>}
            <div className="flex gap-3">
              <Button
                variant="outline"
                onClick={handleRandomize}
                disabled={isPending || members.length < 2}
              >
                <ShuffleIcon className="mr-2 h-4 w-4" />
                Randomize Order
              </Button>
              <Button
                onClick={handleStartDraft}
                disabled={isPending || !allPositioned || members.length < 2}
              >
                <PlayIcon className="mr-2 h-4 w-4" />
                Start Draft
              </Button>
            </div>
            {members.length < 2 && (
              <p className="text-sm text-muted-foreground">
                Need at least 2 players to start.
              </p>
            )}
            {!allPositioned && members.length >= 2 && (
              <p className="text-sm text-muted-foreground">
                Randomize draft order before starting.
              </p>
            )}
          </CardContent>
        </Card>
      )}

      <Separator />
    </div>
  );
}
