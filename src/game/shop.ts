import * as THREE from "three";

// The room for players without a camera: a chocolate shop at night, painted pixel by pixel
// onto the inside of a cylinder around the player.

const W = 1024;
const H = 208;
const FLOOR = 164;
const BARS = [
  ["#c93b3b", "#8a2222"],
  ["#5a9bd4", "#366b9c"],
  ["#e6b84c", "#9e7322"],
];

function dice(seed: number) {
  let n = seed;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}

function paint() {
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext("2d")!;
  const rnd = dice(77);
  const box = (x: number, y: number, w: number, h: number, color: string) => {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  const pick = <T>(list: T[]) => list[Math.floor(rnd() * list.length)];

  const bar = (x: number, y: number, w: number, h: number) => {
    const [tint, shade] = pick(BARS);
    box(x, y, w, h, "#24110b");
    box(x + 1, y + 1, w - 2, 5, "#6e3822");
    for (let i = x + 3; i < x + w - 2; i += 4) box(i, y + 1, 1, 5, "#3d1d11");
    box(x + 1, y + 5, w - 2, 1, "#e6e6e6");
    box(x + 1, y + 6, w - 2, h - 7, tint);
    box(x + 1, y + h - 3, w - 2, 2, shade);
    box(x + 2, y + 8, w - 5, 2, "#f5ead6");
  };
  const jar = (x: number, y: number) => {
    const sweet = pick(["#c93b3b", "#5a9bd4", "#e6b84c", "#f5ead6", "#6e3822"]);
    box(x + 2, y - 19, 9, 3, "#b88356");
    box(x, y - 16, 13, 16, "#8c5846");
    box(x + 1, y - 15, 11, 14, "#4d2b25");
    for (let i = 0; i < 26; i++)
      box(
        x + 1 + Math.floor(rnd() * 10),
        y - 2 - Math.floor(rnd() * 9),
        2,
        2,
        i % 3 ? sweet : "#fffdf7",
      );
    box(x + 2, y - 14, 1, 10, "#c9ae86");
  };
  const shelf = (x: number, w: number) => {
    box(x - 3, 40, w + 6, FLOOR - 40, "#2e160e");
    box(x, 43, w, FLOOR - 43, "#3d1d11");
    for (let row = 0; row < 4; row++) {
      const y = 70 + row * 30;
      for (let at = x + 3; at < x + w - 12; ) {
        const what = rnd();
        if (what < 0.62) {
          const count = 2 + Math.floor(rnd() * 3);
          for (let i = 0; i < count && at < x + w - 10; i++, at += 10)
            bar(at, y - 21, 9, 21);
          at += 3;
        } else if (what < 0.92) {
          jar(at, y);
          at += 17;
        } else at += 9;
      }
      box(x, y, w, 4, "#b88356");
      box(x, y + 3, w, 1, "#7a4b3b");
      box(x, y + 4, w, 3, "#24110b");
    }
  };
  const night = (x: number, w: number, y: number, h: number, seed: number) => {
    const roll = dice(seed);
    box(x - 4, y - 4, w + 8, h + 8, "#b88356");
    box(x, y, w, h, "#1d2340");
    for (let i = 0; i < 22; i++)
      box(x + roll() * w, y + roll() * h * 0.6, 1, 1, "#f5ead6");
    box(x + w * 0.62, y + 9, 13, 13, "#f5ead6");
    box(x + w * 0.62 - 1, y + 11, 15, 9, "#f5ead6");
    box(x + w * 0.62 + 3, y + 12, 3, 3, "#c9ae86");
    for (let at = 0; at < w; ) {
      const wide = 7 + Math.floor(roll() * 9);
      const tall = 12 + Math.floor(roll() * 28);
      const real = Math.min(wide, w - at);
      box(x + at, y + h - tall, real, tall, "#11152b");
      for (let k = 0; k < 9; k++)
        if (real > 5 && roll() < 0.6)
          box(
            x + at + 2 + Math.floor(roll() * (real - 4)),
            y + h - tall + 3 + Math.floor(roll() * (tall - 5)),
            1,
            2,
            "#e6b84c",
          );
      at += wide;
    }
    box(x + w / 2 - 1, y, 2, h, "#b88356");
    box(x, y + h * 0.55, w, 2, "#b88356");
    box(x - 7, y + h + 4, w + 14, 4, "#9e5a3c");
  };
  const counter = (x: number, w: number) => {
    box(x, 118, w, FLOOR - 118, "#573328");
    for (let i = x + 4; i < x + w - 8; i += 18) {
      box(i, 126, 14, FLOOR - 132, "#663931");
      box(i, 126, 14, 1, "#7a4b3b");
      box(i, FLOOR - 7, 14, 1, "#3d1d11");
    }
    box(x - 3, 112, w + 6, 6, "#b88356");
    box(x - 3, 117, w + 6, 2, "#7a4b3b");
  };
  const lamp = (x: number) => {
    box(x, 0, 1, 24, "#24110b");
    box(x - 7, 24, 15, 3, "#9e7322");
    box(x - 5, 21, 11, 3, "#e6b84c");
    box(x - 4, 27, 9, 3, "#fff3cf");
    c.fillStyle = "#7a4b3b";
    for (let y = 30; y < 120; y++)
      for (let i = -((y - 18) * 0.62); i < (y - 18) * 0.62; i++)
        if (
          (Math.round(x + i) + y) % 2 === 0 &&
          rnd() < 0.75 * (1 - (y - 30) / 90)
        )
          c.fillRect(Math.round(x + i), y, 1, 1);
  };

  // Wall planks, skirting and floor boards.
  box(0, 0, W, H, "#4d2b25");
  for (let x = 0; x < W; x += 16) {
    box(x, 0, 1, FLOOR, "#3d1d11");
    for (let i = 0; i < 3; i++)
      box(x + 3 + rnd() * 7, rnd() * FLOOR, 1, 6 + rnd() * 18, "#573328");
  }
  box(0, 0, W, 12, "#2e160e");
  box(0, 12, W, 2, "#b88356");

  for (const x of [74, 205, 334, 464, 604, 720, 834, 962]) lamp(x);

  shelf(16, 116);
  night(166, 78, 44, 62, 5);
  counter(150, 112);
  jar(158, 112);
  jar(240, 112);
  shelf(284, 100);

  // Chocolate fountain.
  counter(404, 120);
  box(448, 104, 34, 8, "#9e7322");
  box(446, 100, 38, 4, "#e6b84c");
  box(462, 56, 6, 46, "#9e5a3c");
  for (const [y, w] of [
    [96, 34],
    [82, 26],
    [68, 18],
  ]) {
    box(465 - w / 2, y - 3, w, 3, "#e6b84c");
    box(465 - w / 2 - 1, y, w + 2, 10, "#6e3822");
    for (let i = 0; i < w; i += 3)
      box(465 - w / 2 + i, y + 9, 2, 1 + rnd() * 4, "#6e3822");
    for (let i = 0; i < w; i += 5) box(465 - w / 2 + i, y, 1, 8, "#9e5a3c");
  }
  box(460, 52, 10, 6, "#6e3822");

  shelf(546, 116);

  // Door with a round window.
  box(688, 46, 66, FLOOR - 46, "#24110b");
  box(692, 50, 58, FLOOR - 50, "#8a2222");
  box(696, 54, 50, 46, "#c93b3b");
  box(696, 106, 50, FLOOR - 112, "#c93b3b");
  night(707, 28, 62, 28, 11);
  box(741, 108, 4, 8, "#e6b84c");
  box(698, 26, 46, 14, "#24110b");
  box(700, 28, 42, 10, "#e6b84c");
  for (let i = 0; i < 5; i++) box(704 + i * 7, 31, 5, 4, "#573328");

  shelf(784, 100);
  night(922, 78, 44, 62, 23);
  counter(904, 112);
  for (let i = 0; i < 5; i++) bar(912 + i * 11, 92 - (i % 2) * 3, 10, 22);

  // Stacked boxes on the floor.
  for (const [x, w] of [
    [136, 14],
    [396, 12],
    [530, 14],
    [668, 16],
    [762, 18],
    [890, 12],
  ]) {
    const [tint, shade] = pick(BARS);
    box(x, FLOOR - 13, w, 13, shade);
    box(x, FLOOR - 13, w, 3, tint);
    box(x + w / 2 - 1, FLOOR - 13, 2, 13, "#f5ead6");
  }

  box(0, FLOOR, W, H - FLOOR, "#663931");
  for (let y = FLOOR; y < H; y += 9) {
    box(0, y, W, 1, "#3d1d11");
    for (let x = (y * 37) % 60; x < W; x += 58 + ((y * 13) % 30))
      box(x, y, 1, 9, "#3d1d11");
    for (let i = 0; i < 26; i++)
      box(
        rnd() * W,
        y + 2 + rnd() * 6,
        8 + rnd() * 16,
        1,
        i % 2 ? "#7a4b3b" : "#573328",
      );
  }
  return canvas;
}

export function buildShop() {
  const group = new THREE.Group();
  const lit: { material: THREE.MeshBasicMaterial; color: THREE.Color }[] = [];
  const picture = new THREE.CanvasTexture(paint());
  picture.magFilter = THREE.NearestFilter;
  picture.minFilter = THREE.LinearFilter;
  picture.generateMipmaps = false;
  picture.wrapS = THREE.RepeatWrapping;
  picture.repeat.x = -1;
  const tall = 15.3;
  const wall = new THREE.Mesh(
    new THREE.CylinderGeometry(12, 12, tall, 48, 1, true),
    new THREE.MeshBasicMaterial({ map: picture, side: THREE.BackSide }),
  );
  wall.position.y = 1.6;
  const cap = (y: number, color: string) => {
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(12.1, 48),
      new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }),
    );
    disc.rotation.x = Math.PI / 2;
    disc.position.y = y;
    return disc;
  };
  const parts = [
    wall,
    cap(1.6 - tall / 2, "#573328"),
    cap(1.6 + tall / 2, "#2e160e"),
  ];
  group.add(...parts);
  for (const { material } of parts)
    lit.push({ material, color: material.color.clone() });
  const light = (value: number) => {
    for (const { material, color } of lit)
      material.color.copy(color).multiplyScalar(value);
  };
  return { group, light };
}
