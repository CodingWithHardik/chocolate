import { type Finish, type Kind, SHADE, TINT } from "./cards";

// The team's card pictures, read pixel by pixel. Every pixel becomes one cube.

export const WIDE = 75;
export const HIGH = 105;

export interface Cell {
  x: number; // From the middle of the card.
  y: number;
  color: number[];
  back: number[];
  height: number;
  bar: boolean; // Part of the chocolate bar in the middle.
}

const GROUND = ["663931", "573328", "7a4b3b"];
const HEIGHT: Record<string, number> = {
  // Wrapper, its shade and the torn foil.
  c93b3b: 7,
  "5a9bd4": 7,
  e6b84c: 7,
  "8a2222": 5,
  "366b9c": 5,
  "9e7322": 5,
  e6e6e6: 6,
  // Chocolate: grooves, faces, lit edges, nuts.
  "3d1d11": 3,
  "210f0b": 3,
  c9ae86: 3,
  "9c7c54": 3,
  "6e3822": 6,
  f5ead6: 6,
  "361b14": 6,
  "9e5a3c": 5,
  fffdf7: 5,
  "8c5846": 5,
  "5e3427": 5,
  c9965b: 8,
};

const channels = (hex: string) =>
  [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);

function backColor(kind: Kind, x: number, y: number, front: string) {
  const edge = Math.min(x, y, WIDE - 1 - x, HIGH - 1 - y);
  if (edge < 3) return channels(front);
  if (edge < 6) return channels(edge === 5 ? "b88356" : "663931");
  // A ribbon around the wrapping paper.
  const ribbon = Math.min(Math.abs(x - 37), Math.abs(y - 38));
  if (ribbon < 5) return channels(ribbon < 4 ? "f5ead6" : "c9ae86");
  return channels(
    (((x + y) % 14) + 14) % 14 < 7 ? TINT[kind].slice(1) : SHADE[kind].slice(1),
  );
}

async function pixels(kind: Kind) {
  const image = new Image();
  image.src = `/${kind}%20chocolate.png`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = WIDE;
  canvas.height = HIGH;
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(image, 0, 0);
  return { canvas, context, data: context.getImageData(0, 0, WIDE, HIGH) };
}

export async function readArt(kind: Kind): Promise<Cell[]> {
  const { data } = await pixels(kind);
  const cells: Cell[] = [];
  for (let y = 0; y < HIGH; y++) {
    for (let x = 0; x < WIDE; x++) {
      const i = (y * WIDE + x) * 4;
      if (data.data[i + 3] === 0) continue;
      const hex = [0, 1, 2]
        .map((k) => data.data[i + k].toString(16).padStart(2, "0"))
        .join("");
      const middle = x > 15 && x < 60 && y > 33 && y < 78;
      const bar = middle && !GROUND.includes(hex);
      const edge = Math.min(x, y, WIDE - 1 - x, HIGH - 1 - y);
      const letters = !middle && hex === TINT[kind].slice(1);
      const height = bar
        ? (HEIGHT[hex] ?? 4)
        : edge < 3
          ? 2
          : letters
            ? 2.5
            : hex === "b88356"
              ? 1.6
              : hex === "7a4b3b"
                ? 1.2
                : 1;
      cells.push({
        x: x - WIDE / 2 + 0.5,
        y: HIGH / 2 - y - 0.5,
        color: channels(hex),
        back: backColor(kind, x, y, hex),
        height,
        bar,
      });
    }
  }
  return cells;
}

// Flat pictures of the cards for the box, with the same foil and gold as in 3D.
export async function flatCard(kind: Kind, finish: Finish): Promise<string> {
  const { canvas, context, data } = await pixels(kind);
  const cells = await readArt(kind);
  if (finish !== "plain") {
    for (const cell of cells) {
      if (cell.bar || cell.height === 2 || cell.height === 2.5) continue;
      const x = cell.x + WIDE / 2 - 0.5;
      const y = HIGH / 2 - cell.y - 0.5;
      const i = (y * WIDE + x) * 4;
      const light = cell.color[0] * 0.5 + cell.color[1] * 0.5;
      const hue = Math.floor((x + y * 0.6) / 5) * 0.09;
      const tone =
        finish === "gold"
          ? [0.55 + light * 0.9, 0.34 + light * 0.85, 0.04 + light * 0.45]
          : [0, 0.33, 0.67].map(
              (k) => 0.28 + light * 0.4 + 0.3 * Math.cos(6.283 * (hue + k)),
            );
      for (let k = 0; k < 3; k++)
        data.data[i + k] = Math.min(255, tone[k] * 255);
    }
    context.putImageData(data, 0, 0);
  }
  // Four times as big, so the browser can shrink it to any size without losing pixels.
  const big = document.createElement("canvas");
  big.width = WIDE * 4;
  big.height = HIGH * 4;
  const pen = big.getContext("2d")!;
  pen.imageSmoothingEnabled = false;
  pen.drawImage(canvas, 0, 0, big.width, big.height);
  return big.toDataURL();
}
