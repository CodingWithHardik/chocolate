"use client";

import { type ComponentType, useState } from "react";
import type { Mode } from "./scores";

// One turn: play, then the score. "Again" starts a fresh copy of the game.
export function Round({
  mode,
  Play,
}: {
  mode: Mode;
  Play: ComponentType<{ onEnd: (score: number) => void }>;
}) {
  const [turn, setTurn] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  if (score === null) return <Play key={turn} onEnd={setScore} />;
  return (
    <main className="app">
      <div className="wall" />
      <div className="home lost">
        <p>
          {mode}: {score}
        </p>
        <button
          type="button"
          className="button milk"
          onClick={() => {
            setTurn(turn + 1);
            setScore(null);
          }}
        >
          Again
        </button>
      </div>
      <div className="frame" />
    </main>
  );
}
