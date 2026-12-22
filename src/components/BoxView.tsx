"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { flatCard } from "@/game/art";
import { RUSH, store } from "@/game/box";
import { cardName, FINISHES, KINDS } from "@/game/cards";
import type { Game } from "@/game/game";
import { Button } from "./Button";

// Nine squares of chocolate, one for every card there is.
export function BoxView({ game, login }: { game: Game; login: boolean }) {
  const box = useSyncExternalStore(store.listen, store.now, store.empty);
  const [art, setArt] = useState<Record<string, string>>({});
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    const all = KINDS.flatMap((kind) =>
      FINISHES.map(async (finish) => [
        `${finish} ${kind}`,
        await flatCard(kind, finish),
      ]),
    );
    Promise.all(all).then((pairs) => setArt(Object.fromEntries(pairs)));
  }, []);

  const kinds = new Set(box.cards.map((card) => `${card.finish} ${card.kind}`))
    .size;
  return (
    <section className="box">
      <header>
        <h2>My box</h2>
        <p>
          {kinds === 9
            ? "All nine. Now go outside."
            : `${kinds} of 9 kinds, ${box.cards.length} ${box.cards.length === 1 ? "card" : "cards"}.`}
          <br />
          {box.sugar >= RUSH
            ? "Sugar rush! The next hunt starts with a dark one."
            : `Eat ${RUSH - box.sugar} more for a sugar rush. Three of the same melt into a better one.`}
        </p>
        <div className="row">
          <Button tint="milk" onClick={() => game.start(false)}>
            Go hunting
          </Button>
          <Button small onClick={() => game.goHome()}>
            Back
          </Button>
          {!asking && (
            <Button small onClick={() => setAsking(true)}>
              New player
            </Button>
          )}
        </div>
        <footer>
          {asking && (
            <>
              <p>Empty the whole box?</p>
              <Button
                small
                tint="milk"
                onClick={() => {
                  store.clear();
                  setAsking(false);
                  game.goHome();
                }}
              >
                Empty it
              </Button>
              <Button small onClick={() => setAsking(false)}>
                No
              </Button>
            </>
          )}
          {login && <a href="/sign-in">Sign in with Hack Club</a>}
        </footer>
      </header>
      <ul className="tablet">
        {FINISHES.flatMap((finish) =>
          KINDS.map((kind) => {
            const owned = box.cards.filter(
              (card) => card.kind === kind && card.finish === finish,
            );
            const name = cardName({ kind, finish });
            return (
              <li key={name} className={owned.length ? "full" : ""}>
                {owned.length > 0 && art[`${finish} ${kind}`] ? (
                  <button
                    type="button"
                    onClick={() => game.openCard(owned[owned.length - 1])}
                    aria-label={`${name}, you have ${owned.length}`}
                  >
                    {/* biome-ignore lint/performance/noImgElement: tiny generated pixel art */}
                    <img src={art[`${finish} ${kind}`]} alt="" />
                    {owned.length > 1 && <b>{owned.length}</b>}
                  </button>
                ) : (
                  <span>{name.replace(" chocolate", "")}</span>
                )}
              </li>
            );
          }),
        )}
      </ul>
    </section>
  );
}
