"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/Button";
import { Word } from "@/components/Title";
import { sound } from "@/game/sound";
import { best, MODES, type Mode, type Score, saveScore } from "./scores";

const NAME = "wild-chocolate-name";
const nth = (n: number) =>
  `${n}${["th", "st", "nd", "rd"][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] ?? "th"}`;

// The score slams in, the player signs it, and the list shows who has to be beaten.
export function Result({
  mode,
  score,
  onNext,
}: {
  mode: Mode;
  score: number;
  onNext: () => void;
}) {
  const { unit } = MODES[mode];
  const [saved, setSaved] = useState<Score | null>(null);
  const [name, setName] = useState("");
  const list = best(mode);
  const above = list.filter((other) => other.score > score);
  const rival = above.at(-1);

  useEffect(() => {
    setName(localStorage.getItem(NAME) ?? "");
    sound.boom();
    const timer = setTimeout(() => sound.chime(above.length ? 1 : 2), 350);
    return () => clearTimeout(timer);
  }, [above.length]);

  const sign = () => {
    const signed = name.trim().toUpperCase() || "NOBODY";
    localStorage.setItem(NAME, name.trim());
    sound.grab();
    setSaved(saveScore(mode, signed, score));
  };

  return (
    <main className="app">
      <div className="wall" />
      <div className="result">
        <h1 aria-label={`${score} ${unit}`}>
          <Word text={`${score.toLocaleString("en-GB")} ${unit}`} />
        </h1>
        {saved ? (
          <ol>
            {list.slice(0, 5).map((row, i) => (
              <Row
                key={row.at}
                place={i + 1}
                row={row}
                unit={unit}
                mine={row.at === saved.at}
              />
            ))}
            {above.length > 4 && (
              <Row place={above.length + 1} row={saved} unit={unit} mine />
            )}
          </ol>
        ) : (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              sign();
            }}
          >
            <p>
              {rival
                ? `${nth(above.length + 1)} place. ${rival.name} is ${(rival.score - score).toLocaleString("en-GB")} ${unit} ahead of you.`
                : list.length
                  ? `New record. ${list[0].name} is not going to like this.`
                  : "First one ever. Now somebody has to beat you."}
            </p>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={10}
              placeholder="Your name"
              aria-label="Your name"
              autoComplete="off"
              spellCheck={false}
            />
            <Button tint="milk" onClick={sign}>
              Sign it
            </Button>
          </form>
        )}
        <div className="row">
          <Button
            tint={saved ? "milk" : undefined}
            small={!saved}
            onClick={onNext}
          >
            Next player
          </Button>
          <Link className="button cream small" href="/">
            Other cards
          </Link>
        </div>
      </div>
      <div className="frame" />
    </main>
  );
}

function Row({
  place,
  row,
  unit,
  mine,
}: {
  place: number;
  row: Score;
  unit: string;
  mine: boolean;
}) {
  return (
    <li className={mine ? "mine" : ""}>
      <span>{place}</span>
      <b>{row.name}</b>
      <span>
        {row.score.toLocaleString("en-GB")} {unit}
      </span>
    </li>
  );
}
