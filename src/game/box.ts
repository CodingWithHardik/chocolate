import type { Card } from "./cards";

// The player's box, kept in this browser.

export interface Box {
  cards: Card[];
  sugar: number; // Cards eaten since the last sugar rush.
  opened: string[]; // Gifts already unwrapped here.
}

const KEY = "wild-chocolate";
const EMPTY: Box = { cards: [], sugar: 0, opened: [] };
export const RUSH = 3;

let box = EMPTY;
const listeners = new Set<() => void>();

function save(next: Box) {
  box = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(box));
  } catch {
    // Private windows may refuse. The box then lasts until the page closes.
  }
  for (const listener of listeners) listener();
}

export const store = {
  load() {
    try {
      save({ ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") });
    } catch {
      save(EMPTY);
    }
  },
  now: () => box,
  empty: () => EMPTY,
  listen(listener: () => void) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
  add: (card: Card) => save({ ...box, cards: [...box.cards, card] }),
  remove: (id: string) => save({ ...box, cards: box.cards.filter((card) => card.id !== id) }),
  eat: (id: string) => save({ ...box, cards: box.cards.filter((card) => card.id !== id), sugar: box.sugar + 1 }),
  useRush: () => save({ ...box, sugar: Math.max(0, box.sugar - RUSH) }),
  markOpened: (id: string) => save({ ...box, opened: [...box.opened, id] }),
  clear: () => save({ ...EMPTY, opened: box.opened }),
};
