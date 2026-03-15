import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ThemeSwitcher } from "@/components/theme-switcher";
import { createClient } from "@/lib/supabase/server";

export default async function Home() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  return (
    <main className="min-h-screen flex flex-col">
      <nav className="w-full flex justify-center border-b border-b-foreground/10 h-16">
        <div className="w-full max-w-5xl flex justify-between items-center p-3 px-5 text-sm">
          <span className="font-semibold text-lg">March Madness Draft</span>
          <div className="flex items-center gap-3">
            <ThemeSwitcher />
            {user ? (
              <Button asChild size="sm">
                <Link href="/dashboard">Dashboard</Link>
              </Button>
            ) : (
              <Button asChild size="sm">
                <Link href="/auth/login">Sign In</Link>
              </Button>
            )}
          </div>
        </div>
      </nav>

      <div className="flex-1 flex flex-col items-center justify-center gap-8 p-8 text-center">
        <div className="flex flex-col gap-4 max-w-2xl">
          <h1 className="text-5xl sm:text-6xl font-bold tracking-tight">
            March Madness
            <br />
            <span className="text-primary">Draft Game</span>
          </h1>
          <p className="text-xl text-muted-foreground max-w-lg mx-auto">
            Create a league, invite your friends, and snake-draft NCAA tournament
            teams. The best bracket wins.
          </p>
        </div>

        <div className="flex gap-4">
          {user ? (
            <Button asChild size="lg">
              <Link href="/dashboard">Go to Dashboard</Link>
            </Button>
          ) : (
            <Button asChild size="lg">
              <Link href="/auth/login">Get Started</Link>
            </Button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mt-8 max-w-3xl w-full">
          <div className="flex flex-col gap-2 p-6 rounded-lg border">
            <h3 className="font-semibold text-lg">Create a League</h3>
            <p className="text-sm text-muted-foreground">
              Set up your league and share an invite link with friends.
            </p>
          </div>
          <div className="flex flex-col gap-2 p-6 rounded-lg border">
            <h3 className="font-semibold text-lg">Snake Draft</h3>
            <p className="text-sm text-muted-foreground">
              Draft tournament teams in real-time with a 3-minute pick timer.
            </p>
          </div>
          <div className="flex flex-col gap-2 p-6 rounded-lg border">
            <h3 className="font-semibold text-lg">Track Your Bracket</h3>
            <p className="text-sm text-muted-foreground">
              See your roster and follow your teams through the tournament.
            </p>
          </div>
        </div>
      </div>
    </main>
  );
}
