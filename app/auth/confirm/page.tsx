"use client";

import { useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useRouter } from "next/navigation";

export default function ConfirmPage() {
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();

    // Supabase magic links redirect with tokens in the URL hash fragment.
    // The JS client picks these up automatically via onAuthStateChange.
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event) => {
        if (event === "SIGNED_IN") {
          router.replace("/dashboard");
        }
      }
    );

    // Also check if we're already signed in (e.g. the client already
    // exchanged the token before the listener was set up).
    supabase.auth.getUser().then(({ data }) => {
      if (data.user) {
        router.replace("/dashboard");
      }
    });

    // If nothing happens after a few seconds, show an error
    const timeout = setTimeout(() => {
      setError("Unable to confirm your sign-in. The link may have expired.");
    }, 5000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, [router]);

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4">
        <div className="text-center">
          <p className="text-red-500 mb-4">{error}</p>
          <a href="/auth/login" className="underline">
            Try signing in again
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <p className="text-muted-foreground">Confirming your sign-in...</p>
    </div>
  );
}
