"use client";

import { createLeague } from "@/lib/actions/league-actions";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useState } from "react";
import { useFormStatus } from "react-dom";

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" className="w-full" disabled={pending}>
      {pending ? "Creating..." : "Create League"}
    </Button>
  );
}

export function CreateLeagueForm() {
  const [error, setError] = useState<string | null>(null);

  async function handleAction(formData: FormData) {
    setError(null);
    const result = await createLeague(formData);
    if (result?.error) {
      setError(result.error);
    }
  }

  return (
    <Card className="w-full max-w-md">
      <CardHeader>
        <CardTitle>League Details</CardTitle>
        <CardDescription>
          Set up your league and invite friends to join.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={handleAction} className="flex flex-col gap-4">
          <div className="grid gap-2">
            <Label htmlFor="name">League Name</Label>
            <Input
              id="name"
              name="name"
              placeholder="The Bracket Busters"
              required
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="maxPlayers">Max Players</Label>
            <Select name="maxPlayers" defaultValue="4">
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Array.from({ length: 15 }, (_, i) => i + 2).map((n) => (
                  <SelectItem key={n} value={n.toString()}>
                    {n} players
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <SubmitButton />
        </form>
      </CardContent>
    </Card>
  );
}
