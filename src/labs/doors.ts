import type { Kind } from "@/game/cards";
import type { Mode } from "./scores";

// Which card leads where.
export const DOORS: Record<Kind, { mode: Mode; line: string }> = {
  milk: { mode: "bite", line: "Eat the shop. Eat the city. Eat the moon." },
  white: { mode: "ride", line: "Surf three mountains. Do not look back." },
  dark: { mode: "face", line: "Your real mouth. Real hunger. Two players." },
};
