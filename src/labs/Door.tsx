"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/Button";
import type { Kind } from "@/game/cards";
import type { Game } from "@/game/game";
import { DOORS } from "./doors";
import { best, MODES } from "./scores";

// What waits behind a card, and who has to be beaten there.
export function Door({ kind, game }: { kind: Kind; game: Game }) {
  const router = useRouter();
  const { mode, line } = DOORS[kind];
  const { title, unit } = MODES[mode];
  const [top] = best(mode);
  return (
    <div className="door">
      <h2>{title}</h2>
      <p>{line}</p>
      {top && (
        <p>
          <b>
            {top.name}: {top.score.toLocaleString("en-GB")} {unit}
          </b>
        </p>
      )}
      <Button
        tint={kind === "milk" ? undefined : "milk"}
        onClick={async () => {
          router.prefetch(`/lab/${mode}`);
          await game.jumpIn();
          router.push(`/lab/${mode}`);
        }}
      >
        Jump in
      </Button>
    </div>
  );
}
