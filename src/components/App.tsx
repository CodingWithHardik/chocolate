"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { KEY, sameAs, store } from "@/game/box";
import { type Card, cardName, serial, unpackGift } from "@/game/cards";
import { Game } from "@/game/game";
import { Champions } from "@/labs/Champions";
import { Result } from "@/labs/Result";
import { BoxView } from "./BoxView";
import { Button } from "./Button";
import { Facts } from "./Facts";
import { Gift } from "./Gift";
import { Hud } from "./Hud";
import { Title, Word } from "./Title";

export function App({ name }: { name?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [game, setGame] = useState<Game | null>(null);

  useEffect(() => {
    store.load();
    const made = new Game(canvas.current!, video.current!);
    const packed = location.hash.startsWith("#gift=")
      ? unpackGift(location.hash.slice(6))
      : null;
    made.load(
      packed && !store.now().opened.includes(packed.id) ? packed : null,
    );
    if (process.env.NODE_ENV === "development")
      Object.assign(window, { game: made, box: store });
    setGame(made);
    // Another tab may have changed the box, or somebody pasted a gift link into this one.
    const sync = (event: StorageEvent) => event.key === KEY && store.load();
    const reload = () =>
      location.hash.startsWith("#gift=") && location.reload();
    window.addEventListener("storage", sync);
    window.addEventListener("hashchange", reload);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("hashchange", reload);
      made.stop();
    };
  }, []);

  return (
    <main className="app">
      <video ref={video} playsInline muted aria-hidden />
      {game ? <Screens game={game} name={name} /> : <div className="wall" />}
      <canvas ref={canvas} className="stage" aria-hidden />
      <div className="frame" />
    </main>
  );
}

function Screens({ game, name }: { game: Game; name?: string }) {
  const state = useSyncExternalStore(game.listen, game.snapshot, game.snapshot);
  const box = useSyncExternalStore(store.listen, store.now, store.empty);
  const [gift, setGift] = useState<Card | null>(null);
  const { screen, wall, card, busy } = state;

  const giveAway = (given: Card) => {
    store.remove(given.id);
    setGift(given);
  };
  const leaveCard = () =>
    screen === "reveal" ? game.keep() : game.closeCard();

  return (
    <>
      {wall !== "open" && (
        <div className={`wall ${wall}`}>
          <div className="half top">
            <i />
          </div>
          <div className="half bottom">
            <i />
          </div>
        </div>
      )}

      {screen === "home" && (
        <>
          <Title />
          <div className={`home ${busy ? "away" : ""}`}>
            {state.score === null && <Champions />}
            <div className="row">
              <Button
                tint="milk"
                disabled={!state.ready}
                onClick={() => game.start(false)}
              >
                Go hunting
              </Button>
              <Button
                small
                tint="dark"
                disabled={!state.ready}
                onClick={() => game.startSmash()}
              >
                30 second smash
              </Button>
              <Button
                small
                disabled={!state.ready}
                onClick={() => game.start(true)}
              >
                Outside
              </Button>
              <Button
                small
                disabled={!state.ready}
                onClick={() => game.openBox()}
              >
                My box{box.cards.length ? ` (${box.cards.length})` : ""}
              </Button>
            </div>
          </div>
        </>
      )}

      {screen === "hunt" && wall === "open" && (
        <div className={`hunt ${state.rush ? "rushing" : ""}`}>
          <Hud game={game} />
          {state.rush && (
            <div className="rush">
              <Word text={`${state.rush.kg.toLocaleString("en-GB")} KG`} />
              <Word text={`${state.rush.left}`} />
            </div>
          )}
          <p className="hint" aria-live="polite">
            {state.hint}
          </p>
          <div className="corner left">
            <Button small onClick={() => game.goHome()}>
              Leave
            </Button>
          </div>
          <div className="corner right">
            <Button
              small
              onClick={() =>
                state.camera ? game.closeCamera() : game.openCamera()
              }
            >
              {state.camera ? "Camera off" : "Camera on"}
            </Button>
            <Button small onClick={() => game.takePhoto()}>
              Photo
            </Button>
            <Button small tint="dark" onClick={() => game.openBox()}>
              Box {box.cards.length}
            </Button>
          </div>
        </div>
      )}

      {state.score !== null && (
        <Result
          mode="smash"
          score={state.score}
          onNext={() => game.closeScore(true)}
          onHome={() => game.closeScore(false)}
        />
      )}

      {state.shout && (
        <h2 className="shout" aria-label={state.shout}>
          <Word text={state.shout} />
        </h2>
      )}

      {(screen === "reveal" || screen === "card") && card && !busy && (
        <div className={`up-close ${card.kind} ${state.gone ? "gone" : ""}`}>
          {state.gone ? (
            <>
              <h2>Gone.</h2>
              <p className="aside">
                You ate the only {cardName(card)} with the number {serial(card)}
                .
              </p>
              <div className="row">
                <Button onClick={leaveCard}>
                  {screen === "reveal" ? "Find more" : "Back"}
                </Button>
              </div>
            </>
          ) : state.eating ? (
            <>
              <h2>Go on, bite</h2>
              <p className="aside">Tap the card. No refunds.</p>
            </>
          ) : (
            <>
              <h2>{cardName(card)}</h2>
              <Facts card={card} />
              <div className="row">
                <Button onClick={leaveCard}>
                  {screen === "reveal" ? "Keep it, look up" : "Back"}
                </Button>
                {sameAs(card).length > 0 && (
                  <Button tint="dark" small onClick={() => game.melt()}>
                    Melt 3 for {card.finish === "plain" ? "foil" : "gold"}
                  </Button>
                )}
                <Button small onClick={() => game.startEating()}>
                  Eat it
                </Button>
                <Button small onClick={() => giveAway(card)}>
                  Give it away
                </Button>
              </div>
            </>
          )}
        </div>
      )}

      {screen === "gift" && !busy && (
        <div className="hunt">
          <h2 className="gift-title">Someone sent you chocolate</h2>
          <p className="hint">Tap it to unwrap</p>
        </div>
      )}

      {screen === "box" && <BoxView game={game} name={name} />}

      {gift && (
        <Gift
          card={gift}
          onDone={() => {
            setGift(null);
            leaveCard();
          }}
          onUndo={() => {
            store.add(gift);
            setGift(null);
          }}
        />
      )}

      {state.photo && (
        <div className="sheet" role="dialog" aria-label="Your photo">
          <div className="paper photo">
            {/* biome-ignore lint/performance/noImgElement: a local photo */}
            <img src={state.photo.url} alt="Your hunt" />
            <div className="row">
              <SavePhoto photo={state.photo} />
              <Button small onClick={() => game.dropPhoto()}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

// On a phone the share sheet can put the picture into the gallery. A download link cannot.
function SavePhoto({ photo }: { photo: { url: string; file: File } }) {
  const phone =
    matchMedia("(pointer: coarse)").matches &&
    navigator.canShare?.({ files: [photo.file] });
  if (!phone)
    return (
      <a className="button milk" href={photo.url} download={photo.file.name}>
        Save
      </a>
    );
  return (
    <Button
      tint="milk"
      onClick={() => navigator.share({ files: [photo.file] }).catch(() => {})}
    >
      Share
    </Button>
  );
}
