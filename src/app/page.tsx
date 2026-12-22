import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { App } from "@/components/App";
import { auth } from "@/lib/auth";

export default function Page() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Dashboard />
    </Suspense>
  );
}

// Everybody signs in with Hack Club first. Without the keys in .env.local there is nothing to
// sign in to, so the game opens straight away.
async function Dashboard() {
  if (!process.env.HACKCLUB_CLIENT_ID) return <App />;
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/sign-in");
  return <App name={session.user.name} />;
}
