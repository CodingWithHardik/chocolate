"use client";

import Play from "@/labs/ride";
import { Round } from "@/labs/Round";

export default function Page() {
  return <Round mode="ride" Play={Play} />;
}
