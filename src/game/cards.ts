export const KINDS = ["milk", "white", "dark"] as const;
export const FINISHES = ["plain", "foil", "gold"] as const;
export type Kind = (typeof KINDS)[number];
export type Finish = (typeof FINISHES)[number];

export interface Card {
  id: string;
  kind: Kind;
  finish: Finish;
  cocoa: number;
  snap: number;
  melt: number;
  wild: number;
  place: string;
  at: number;
}

export const TINT: Record<Kind, string> = {
  milk: "#c93b3b",
  white: "#5a9bd4",
  dark: "#e6b84c",
};
export const SHADE: Record<Kind, string> = {
  milk: "#8a2222",
  white: "#366b9c",
  dark: "#9e7322",
};

const COCOA: Record<Kind, [number, number]> = {
  milk: [28, 45],
  white: [0, 4],
  dark: [70, 99],
};
const between = (low: number, high: number) =>
  Math.round(low + Math.random() * (high - low));

export const cardName = (card: Pick<Card, "kind" | "finish">) =>
  `${card.finish === "plain" ? "" : `${card.finish} `}${card.kind} chocolate`;

export const serial = (card: Card) =>
  String(parseInt(card.id, 36) % 1_000_000).padStart(6, "0");

export function rollFinish(lucky: boolean): Finish {
  const roll = Math.random();
  if (lucky) return roll < 0.5 ? "gold" : "foil";
  return roll < 0.14 ? "gold" : roll < 0.42 ? "foil" : "plain";
}

export function makeCard(kind: Kind, finish: Finish, place: string): Card {
  return {
    id: Math.floor(Math.random() * 36 ** 8).toString(36),
    kind,
    finish,
    cocoa: between(...COCOA[kind]),
    snap: between(20, 99),
    melt: between(20, 99),
    wild:
      kind === "dark"
        ? between(80, 99)
        : kind === "white"
          ? between(50, 85)
          : between(15, 60),
    place,
    at: Date.now(),
  };
}

// A gift is the card itself, packed into the link: number, kind, finish, then the four facts.
// No server needed, and short enough for a QR code that scans at once.
export const packGift = (card: Card) =>
  [
    card.id,
    KINDS.indexOf(card.kind),
    FINISHES.indexOf(card.finish),
    card.cocoa,
    card.snap,
    card.melt,
    card.wild,
  ].join("-");

export function unpackGift(text: string): Card | null {
  const parts =
    /^([0-9a-z]{1,9})-([0-2])-([0-2])-(\d\d?)-(\d\d?)-(\d\d?)-(\d\d?)$/.exec(
      text,
    );
  if (!parts) return null;
  const [kind, finish, cocoa, snap, melt, wild] = parts.slice(2).map(Number);
  return {
    id: parts[1],
    kind: KINDS[kind],
    finish: FINISHES[finish],
    cocoa,
    snap,
    melt,
    wild,
    place: "a gift",
    at: Date.now(),
  };
}
