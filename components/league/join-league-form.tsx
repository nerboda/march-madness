"use client";

import { joinLeague } from "@/lib/actions/league-actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { use, useState } from "react";
import { useFormStatus } from "react-dom";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "Joining..." : "Join League"}
    </Button>
  );
}

export function JoinLeagueForm({
  searchParamsPromise,
}: {
  searchParamsPromise: Promise<{ code?: string }>;
}) {
  const searchParams = use(searchParamsPromise);
  const [error, setError] = useState<string | null>(null);

  async function handleAction(formData: FormData) {
    setError(null);
    const result = await joinLeague(formData);
    if (result?.error) {
      setError(result.error);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>Join a League</CardTitle>
        <CardDescription>
          Enter the invite code shared by the league creator.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={handleAction} className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label htmlFor="inviteCode">Invite Code</Label>
            <Input
              id="inviteCode"
              name="inviteCode"
              placeholder="abc12345"
              defaultValue={searchParams.code ?? ""}
              required
            />
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <SubmitButton />
        </form>
      </CardContent>
    </Card>
  );
}
