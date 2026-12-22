import { FINISHES, type Finish, KINDS, type Kind } from "./cards";

// Cards at real places. The world is cut into squares of about 60 metres and every square
// hides one card a day, always at the same spot, so two players find the same ones.

const STEP = 0.00055; // Degrees.
const METRES = 111_320; // Per degree of latitude.

export interface Drop {
  key: string;
  kind: Kind;
  finish: Finish;
  metres: number;
  bearing: number; // Degrees from north.
}

function dice(text: string) {
  let h = 2166136261;
  for (const letter of text) h = Math.imul(h ^ letter.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
}

export function dropsNear(lat: number, lon: number, day: string): Drop[] {
  const row = Math.floor(lat / STEP);
  const column = Math.floor(lon / STEP);
  const drops: Drop[] = [];
  for (let y = row - 2; y <= row + 2; y++) {
    for (let x = column - 2; x <= column + 2; x++) {
      const key = `${day}/${y}/${x}`;
      const rnd = dice(key);
      const north = ((y + rnd()) * STEP - lat) * METRES;
      const east =
        ((x + rnd()) * STEP - lon) * METRES * Math.cos((lat * Math.PI) / 180);
      const rare = rnd();
      const shine = rnd();
      drops.push({
        key,
        kind: KINDS[rare < 0.55 ? 0 : rare < 0.85 ? 1 : 2],
        finish: FINISHES[shine < 0.6 ? 0 : shine < 0.88 ? 1 : 2],
        metres: Math.hypot(north, east),
        bearing: (Math.atan2(east, north) * 180) / Math.PI,
      });
    }
  }
  return drops.sort((a, b) => a.metres - b.metres);
}

export function followPosition(
  found: (lat: number, lon: number) => void,
  failed: () => void,
) {
  if (!navigator.geolocation) {
    failed();
    return () => {};
  }
  const id = navigator.geolocation.watchPosition(
    ({ coords }) => found(coords.latitude, coords.longitude),
    failed,
    { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
  );
  return () => navigator.geolocation.clearWatch(id);
}
