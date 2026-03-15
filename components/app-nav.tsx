import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { LogoutButton } from "./logout-button";
import { ThemeSwitcher } from "./theme-switcher";

export async function AppNav() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const user = data?.claims;

  return (
    <nav className="w-full flex justify-center border-b border-b-foreground/10 h-16">
      <div className="w-full max-w-5xl flex justify-between items-center p-3 px-5 text-sm">
        <div className="flex gap-5 items-center font-semibold">
          <Link href="/dashboard" className="text-lg">
            March Madness Draft
          </Link>
          <Link
            href="/dashboard"
            className="text-muted-foreground hover:text-foreground transition-colors"
          >
            My Leagues
          </Link>
        </div>
        <div className="flex items-center gap-4">
          <ThemeSwitcher />
          {user && (
            <>
              <span className="text-muted-foreground text-xs hidden sm:inline">
                {user.email as string}
              </span>
              <LogoutButton />
            </>
          )}
        </div>
      </div>
    </nav>
  );
}
