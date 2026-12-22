"use client";

import { type ComponentType, useCallback, useEffect, useState } from "react";
import { Result } from "./Result";
import type { Mode } from "./scores";

// One turn: the card tears open, you play, then the score. "Next player" starts a fresh copy.
export function Round({
  mode,
  Play,
}: {
  mode: Mode;
  Play: ComponentType<{ onEnd: (score: number) => void }>;
}) {
  const [turn, setTurn] = useState(0);
  const [score, setScore] = useState<number | null>(null);
  const end = useCallback((value: number) => setScore(Math.round(value)), []);
  if (score !== null)
    return (
      <Result
        mode={mode}
        score={score}
        onNext={() => {
          setTurn(turn + 1);
          setScore(null);
        }}
      />
    );
  return (
    <>
      <Play key={turn} onEnd={end} />
      <Tear key={`tear ${turn}`} />
    </>
  );
}

// The card you fell through, ripped in two.
function Tear() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setOpen(true), 900);
    return () => clearTimeout(timer);
  }, []);
  if (open) return null;
  return (
    <div className="app tear">
      <div className="wall tearing">
        <div className="half top">
          <i />
        </div>
        <div className="half bottom">
          <i />
        </div>
      </div>
    </div>
  );
}
