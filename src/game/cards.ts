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

export const TINT: Record<Kind, string> = { milk: "#c93b3b", white: "#5a9bd4", dark: "#e6b84c" };
export const SHADE: Record<Kind, string> = { milk: "#8a2222", white: "#366b9c", dark: "#9e7322" };

const COCOA: Record<Kind, [number, number]> = { milk: [28, 45], white: [0, 4], dark: [70, 99] };
const between = (low: number, high: number) => Math.round(low + Math.random() * (high - low));

export const cardName = (card: Pick<Card, "kind" | "finish">) =>
  `${card.finish === "plain" ? "" : `${card.finish} `}${card.kind} chocolate`;

export const serial = (card: Card) => String(parseInt(card.id, 36) % 1_000_000).padStart(6, "0");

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
    wild: kind === "dark" ? between(80, 99) : kind === "white" ? between(50, 85) : between(15, 60),
    place,
    at: Date.now(),
  };
}

// A gift is the card itself, packed into the link. No server needed.
export const packGift = (card: Card) => btoa(encodeURIComponent(JSON.stringify(card)));

export function unpackGift(text: string): Card | null {
  try {
    const card = JSON.parse(decodeURIComponent(atob(text))) as Card;
    const fine = KINDS.includes(card.kind) && FINISHES.includes(card.finish) && /^[0-9a-z]{1,9}$/.test(card.id);
    if (!fine) return null;
    const share = (value: unknown) => Math.min(99, Math.max(0, Math.round(Number(value) || 0)));
    return {
      id: card.id,
      kind: card.kind,
      finish: card.finish,
      cocoa: share(card.cocoa),
      snap: share(card.snap),
      melt: share(card.melt),
      wild: share(card.wild),
      place: "a friend",
      at: Date.now(),
    };
  } catch {
    return null;
  }
}
