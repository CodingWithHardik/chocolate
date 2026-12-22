"use client";

import { best, MODES, type Mode } from "./scores";

// The best player of each game, on the front page. Empty until somebody has signed a score.
export function Champions() {
  const tops = (Object.keys(MODES) as Mode[]).flatMap((mode) => {
    const [top] = best(mode);
    return top ? [{ mode, top }] : [];
  });
  if (!tops.length)
    return (
      <p>
        Chocolate cards are loose in this room. Every card is a door. Catch one
        and fall in.
      </p>
    );
  return (
    <dl className="champions">
      {tops.map(({ mode, top }) => (
        <div key={mode}>
          <dt>{MODES[mode].title}</dt>
          <dd>
            {top.name} {top.score.toLocaleString("en-GB")} {MODES[mode].unit}
          </dd>
        </div>
      ))}
    </dl>
  );
}
