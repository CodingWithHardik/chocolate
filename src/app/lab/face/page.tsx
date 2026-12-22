"use client";

import Play from "@/labs/face";
import { Round } from "@/labs/Round";

export default function Page() {
  return <Round mode="face" Play={Play} />;
}
