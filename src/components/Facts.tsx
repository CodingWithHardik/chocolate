import { type Card, cardName, serial } from "@/game/cards";

// The back of a chocolate wrapper: the numbers of this one card.
const SQUARES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

export function Facts({ card }: { card: Card }) {
  const found = new Date(card.at);
  const rows: [string, number][] = [
    ["Snap", card.snap],
    ["Melt", card.melt],
    ["Wildness", card.wild],
  ];
  return (
    <dl className={`facts ${card.kind}`}>
      <div className="facts-title">Chocolate Facts</div>
      <div className="facts-line">
        <dt>1 card in this wrapper</dt>
        <dd>No. {serial(card)}</dd>
      </div>
      <div className="facts-main">
        <dt>Cocoa</dt>
        <dd>{card.cocoa}%</dd>
      </div>
      {rows.map(([name, value]) => (
        <div className="facts-row" key={name}>
          <dt>{name}</dt>
          <dd>
            <span aria-hidden="true">
              {SQUARES.map((square) => (
                <i
                  key={square}
                  className={square <= Math.round(value / 10) ? "on" : ""}
                />
              ))}
            </span>
            <b>{value}%</b>
          </dd>
        </div>
      ))}
      <p>
        {FROM[card.place] ?? `Found in ${card.place}`},{" "}
        {found.toLocaleDateString("en-GB", { day: "numeric", month: "short" })},{" "}
        {found.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
        })}
        . {FINISH_NOTE[card.finish]}
      </p>
      <span className="sr-only">{cardName(card)}</span>
    </dl>
  );
}

const FROM: Record<string, string> = {
  outside: "Found outside",
  "a gift": "Unwrapped",
  "the pot": "Melted down",
  "the giant one": "Dug out of the giant one",
};

const FINISH_NOTE = {
  plain: "May contain traces of the room.",
  foil: "Foil wrapped. Tilt it to see the colours.",
  gold: "Gold leaf. Do not eat. You will anyway.",
};
