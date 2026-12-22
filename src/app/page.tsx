import { auth } from "@/lib/auth";
import { headers } from "next/headers";
import { Suspense } from "react";

export default function Page() {
  return (
    <Suspense fallback={<p>Loading...</p>}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const session = await auth.api.getSession({ headers: await headers() });


  return <h1>Welcome {session?.user.name ?? "guest"}</h1>;
}