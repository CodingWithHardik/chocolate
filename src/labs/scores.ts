// The best scores on this computer, one list for each game.

export type Mode = "face" | "bite" | "ride";
export interface Score {
  name: string;
  score: number;
  at: number;
}

export const MODES: Record<Mode, { title: string; unit: string }> = {
  face: { title: "Face off", unit: "pieces" },
  bite: { title: "Big bite", unit: "kg" },
  ride: { title: "Meltdown", unit: "m" },
};

const key = (mode: Mode) => `wild-chocolate-best-${mode}`;

export function best(mode: Mode): Score[] {
  try {
    const kept = JSON.parse(localStorage.getItem(key(mode)) ?? "[]");
    return Array.isArray(kept) ? kept : [];
  } catch {
    return [];
  }
}

export function saveScore(mode: Mode, name: string, score: number) {
  const made = { name, score, at: Date.now() };
  const list = [...best(mode), made].sort((a, b) => b.score - a.score);
  localStorage.setItem(key(mode), JSON.stringify(list.slice(0, 50)));
  return made;
}
