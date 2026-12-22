"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

export default function SignIn() {
  const router = useRouter();
  const { data: session, isPending } = authClient.useSession();
  const [error, setError] = useState<string | null>(null);
  const started = useRef(false);

  const signIn = useCallback(async () => {
    setError(null);
    const { error } = await authClient.signIn.social({
      provider: "hackclub",
      callbackURL: "/",
    });
    if (error) setError(error.message ?? "Sign in failed");
  }, []);

  useEffect(() => {
    if (isPending) return;

    if (session) {
      router.replace("/");
      return;
    }

    if (!started.current) {
      started.current = true;
      signIn();
    }
  }, [isPending, session, router, signIn]);

  if (error) {
    return (
      <div>
        <p>{error}</p>
        <button onClick={signIn}>Try again</button>
      </div>
    );
  }

  return <p>Redirecting to Hack Club…</p>;
}