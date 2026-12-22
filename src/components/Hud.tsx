"use client";

import { useEffect, useRef } from "react";
import { type Kind, TINT } from "@/game/cards";
import type { Game } from "@/game/game";

// The compass strip and the hand. Both are drawn every frame, so they skip React.

const SPAN = 1.75; // Radians from the middle of the strip to its end.
const WIDE = 97;

const OPEN = `
......KK........
...KKKWWKKK.....
..KWWKWWKWWK....
..KWWKWWKWWKKK..
..KWWKWWKWWKWWK.
..KWWKWWKWWKWWK.
KKKWWWWWWWWWWWK.
KWWKWWWWWWWWWWK.
KWWWWWWWWWWWWWK.
.KWWWWWWWWWWWWK.
..KWWWWWWWWWWK..
..KWWWWWWWWWWK..
...KWWWWWWWWK...
...KSSSSSSSSK...
...KRRRRRRRRK...
...KKKKKKKKKK...`;
const SHUT = `
................
................
................
...KKKKKKKKK....
..KWWKWWKWWKKK..
..KWWKWWKWWKWWK.
.KKWWWWWWWWKWWK.
KWWKWWWWWWWWWWK.
KWWWWWWWWWWWWWK.
.KWWWWWWWWWWWWK.
..KWWWWWWWWWWK..
..KWWWWWWWWWWK..
...KWWWWWWWWK...
...KSSSSSSSSK...
...KRRRRRRRRK...
...KKKKKKKKKK...`;
const INK: Record<string, string> = {
  K: "#24110b",
  W: "#fffdf7",
  S: "#c9ae86",
  R: "#c93b3b",
};

function drawHand(
  c: CanvasRenderingContext2D,
  grip: number,
  held: boolean,
  kind: Kind,
) {
  c.clearRect(0, 0, 24, 30);
  (held ? SHUT : OPEN)
    .trim()
    .split("\n")
    .forEach((row, y) => {
      [...row].forEach((ink, x) => {
        if (ink === ".") return;
        c.fillStyle = INK[ink];
        c.fillRect(x + 4, y, 1, 1);
      });
    });
  if (grip <= 0) return;
  // The meter is a small bar of chocolate that fills square by square.
  c.fillStyle = "#24110b";
  c.fillRect(1, 18, 22, 11);
  for (let i = 0; i < 8; i++) {
    c.fillStyle = i < grip * 8 ? TINT[kind] : "#573328";
    c.fillRect(2 + (i % 4) * 5, 19 + Math.floor(i / 4) * 5, 5, 4);
    if (i < grip * 8) {
      c.fillStyle = "#fffdf7";
      c.fillRect(2 + (i % 4) * 5, 19 + Math.floor(i / 4) * 5, 4, 1);
    }
  }
}

function drawCompass(c: CanvasRenderingContext2D, game: Game) {
  c.clearRect(0, 0, WIDE, 17);
  c.fillStyle = "#24110b";
  c.fillRect(0, 4, WIDE, 10);
  c.fillStyle = "#663931";
  c.fillRect(1, 5, WIDE - 2, 8);
  const middle = (WIDE - 1) / 2;
  c.fillStyle = "#b88356";
  const step = Math.PI / 12;
  for (let i = -8; i <= 8; i++) {
    const at = i * step - (game.look.yaw % step);
    if (Math.abs(at) < SPAN)
      c.fillRect(Math.round(middle + (at / SPAN) * (middle - 3)), 10, 1, 3);
  }
  c.fillStyle = "#fffdf7";
  c.fillRect(middle, 2, 1, 13);
  c.fillRect(middle - 1, 1, 3, 1);
  for (const target of [...game.hunt.targets].reverse()) {
    let off = (target.yaw - game.look.yaw) % (Math.PI * 2);
    if (off > Math.PI) off -= Math.PI * 2;
    if (off < -Math.PI) off += Math.PI * 2;
    const past = Math.abs(off) > SPAN;
    const nudge = past ? Math.round(Math.sin(game.stage.time * 7) * 0.7) : 0;
    const x =
      Math.round(
        middle + Math.max(-1, Math.min(1, off / SPAN)) * (middle - 5),
      ) -
      2 +
      nudge * Math.sign(off);
    c.fillStyle = "#24110b";
    c.fillRect(x - 1, 3, 7, 11);
    c.fillStyle = "#6e3822";
    c.fillRect(x, 4, 5, 3);
    c.fillStyle = "#e6e6e6";
    c.fillRect(x, 7, 5, 1);
    c.fillStyle = TINT[target.kind];
    c.fillRect(x, 8, 5, 5);
  }
}

export function Hud({ game }: { game: Game }) {
  const hand = useRef<HTMLCanvasElement>(null);
  const strip = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const pen = hand.current!.getContext("2d")!;
    const line = strip.current!.getContext("2d")!;
    let grip = 0;
    let kind: Kind = "milk";
    const stop = game.stage.onStep((_, time) => {
      const { held, targets } = game.hunt;
      const best =
        held ??
        targets.reduce<(typeof targets)[number] | null>(
          (a, b) => (b.grip > (a?.grip ?? 0) ? b : a),
          null,
        );
      grip = best?.grip ?? 0;
      if (best) kind = best.kind;
      drawHand(pen, grip, !!held, kind);
      drawCompass(line, game);
      const { x, y } = game.look.aim;
      const tremble = held ? held.grip * 5 : 0;
      hand.current!.style.transform = `translate(${((x + 1) / 2) * innerWidth + Math.sin(time * 50) * tremble}px, ${((1 - y) / 2) * innerHeight + Math.cos(time * 43) * tremble}px) translate(-50%, -34%)`;
    });
    return () => void stop();
  }, [game]);

  return (
    <>
      <canvas
        ref={strip}
        className="compass"
        width={WIDE}
        height={17}
        aria-hidden
      />
      <canvas ref={hand} className="hand" width={24} height={30} aria-hidden />
    </>
  );
}
