import * as THREE from "three";
import { type Cell, readArt } from "./art";
import { FINISHES, type Finish, KINDS, type Kind } from "./cards";

// A picture made of cubes. The shader moves every cube by itself, so a card can
// fly together, fall apart, lose its grip or be bitten without any work per frame in JS.

const BITES = 20;

const vertexShader = /* glsl */ `
attribute vec2 aCell;
attribute vec2 aSpan;
attribute vec3 aColor;
attribute vec3 aBack;
attribute vec4 aRandom;
attribute float aGround;
uniform float uTime, uForm, uPull, uGild, uHit, uFloor;
uniform int uMode, uFinish;
uniform vec4 uBites[${BITES}];
varying vec3 vColor;

mat3 turn(vec3 axis, float angle) {
  float s = sin(angle), c = cos(angle), o = 1.0 - c;
  return mat3(o*axis.x*axis.x+c, o*axis.x*axis.y+axis.z*s, o*axis.z*axis.x-axis.y*s,
    o*axis.x*axis.y-axis.z*s, o*axis.y*axis.y+c, o*axis.y*axis.z+axis.x*s,
    o*axis.z*axis.x+axis.y*s, o*axis.y*axis.z-axis.x*s, o*axis.z*axis.z+c);
}

void main() {
  vec3 at = vec3(aCell, (aSpan.x + aSpan.y) * 0.5);
  vec3 size = vec3(1.0, 1.0, aSpan.y - aSpan.x);
  vec3 off = aRandom.xyz * 2.0 - 1.0;
  float spin = 0.0;

  // Flying together. Each mode has its own order and its own place to come from.
  float order = aRandom.w;
  vec3 away = at * 2.2 + off * 90.0 + vec3(0.0, 0.0, 60.0);
  float whirl = 2.4;
  if (uMode == 1) { order = (at.y + 52.0) / 105.0 * 0.85 + aRandom.w * 0.15; away = at + vec3(off.x * 6.0, 150.0 + aRandom.y * 90.0, off.z * 12.0); whirl = 0.0; }
  if (uMode == 2) { order = length(aCell) / 65.0 * 0.8 + aRandom.w * 0.2; away = vec3(normalize(aCell + 0.01) * (150.0 + aRandom.x * 120.0), off.z * 80.0); whirl = 5.0; }
  if (uMode == 3) { away = at + vec3(off.x * 30.0, -190.0 - aRandom.y * 80.0, off.z * 30.0); whirl = 0.0; }
  float e = clamp(uForm * 1.7 - order * 0.7, 0.0, 1.0);
  e = uMode == 3 ? 1.0 - (1.0 - e) * (1.0 - e) : 1.0 - pow(1.0 - e, 3.0);
  at = mix(away, at, e);
  float w = (1.0 - e) * whirl;
  at.xy = mat2(cos(w), sin(w), -sin(w), cos(w)) * at.xy;
  spin += (1.0 - e) * (4.0 + aRandom.x * 8.0);
  size *= smoothstep(0.0, 0.12, e) * mix(0.8, 1.0, e);

  // A landing runs through the cubes as a ring.
  float since = uTime - uHit;
  float ring = 1.0 - abs(length(aCell) - since * 190.0) / 13.0;
  if (since < 0.5 && ring > 0.0) at.z += ring * 7.0 * (1.0 - since * 1.6);

  // Losing its grip: cubes are sucked towards the hand.
  float loose = uPull * pow(aRandom.w, 4.0);
  at += vec3(sin(uTime * 21.0 + aRandom.x * 40.0), cos(uTime * 19.0 + aRandom.y * 40.0), 0.0) * uPull * (0.5 + loose * 3.0);
  at.z += loose * 34.0 * (0.6 + 0.4 * sin(uTime * 9.0 + aRandom.y * 20.0));
  spin += loose * 3.0;

  // Bites: the cubes inside fall out as crumbs.
  for (int i = 0; i < ${BITES}; i++) {
    vec4 bite = uBites[i];
    if (bite.z > 0.0 && distance(aCell, bite.xy) < bite.z + (aRandom.x - 0.5) * 2.6) {
      float t = uTime - bite.w;
      float up = off.y * 26.0 + 22.0;
      float forward = (30.0 + aRandom.z * 60.0) * (aRandom.z > 0.96 ? 3.0 : 1.0); // A few fly right at your face.
      if (uFloor > -900.0) {
        // Crumbs of the giant one hit the floor and stay there.
        float fall = (up + sqrt(up * up + 680.0 * max(at.y - uFloor, 0.0))) / 340.0;
        t = min(t, fall);
        size = mix(size, vec3(1.0, 1.0, 1.8), min(1.0, t * 4.0));
      } else size *= clamp(1.25 - t * 1.3, 0.0, 1.0);
      at += vec3(off.x * 34.0 * t, up * t - 170.0 * t * t, forward * t);
      spin += t * (5.0 + aRandom.x * 9.0);
      break;
    }
  }

  mat3 r = turn(normalize(off + 0.01), spin);
  vec3 n = normalize(normalMatrix * (r * normal));
  vec3 color = normal.z < -0.5 ? aBack : aColor;

  // Foil and gold change with the angle you look from, one colour per cube.
  vec3 face = normalize(normalMatrix * vec3(0.0, 0.0, 1.0));
  float sweep = fract((aCell.x + aCell.y * 0.6) * 0.007 - uTime * 0.16 + face.x * 0.9);
  float glint = step(0.94, sweep);
  bool wrapped = normal.z < -0.5;
  if (uFinish == 1 && !wrapped) {
    float hue = floor((aCell.x - aCell.y * 0.6) / 7.0) * 0.085 + dot(face.xy, vec2(2.6, 1.9)) + uTime * 0.05;
    vec3 rainbow = 0.5 + 0.5 * cos(6.2832 * (hue + vec3(0.0, 0.33, 0.67)));
    color = mix(color, color * 0.6 + rainbow * 0.55, mix(0.16, 0.85, aGround));
    color += glint * mix(0.12, 0.3, aGround);
  }
  float gild = uFinish == 2 && !wrapped ? aGround : 0.0;
  gild = max(gild, step(length(aCell) / 70.0 + aRandom.w * 0.12, uGild) * step(0.001, uGild));
  float light = dot(color, vec3(0.4, 0.45, 0.15));
  vec3 gold = mix(vec3(0.8, 0.42, 0.06), vec3(1.0, 0.85, 0.42), clamp(light * 1.5 + face.x * 0.4 + (aRandom.y - 0.5) * 0.22, 0.0, 1.0));
  color = mix(color, gold + glint * 0.35, gild);

  float lit = dot(n, normalize(vec3(-0.35, 0.6, 0.72)));
  // Shade is warm, never grey, so gold and cream do not turn green in it.
  vColor = color * mix(vec3(0.46, 0.34, 0.32), vec3(1.0), clamp(lit * 1.38, 0.0, 1.0)) * (1.0 + 0.1 * max(lit - 0.72, 0.0));
  gl_Position = projectionMatrix * modelViewMatrix * vec4(at + r * (position * size), 1.0);
}`;

const fragmentShader = /* glsl */ `
varying vec3 vColor;
void main() { gl_FragColor = vec4(vColor, 1.0); }`;

type Uniform = "Time" | "Form" | "Pull" | "Gild" | "Hit" | "Floor";
export type Mode = "burst" | "snow" | "whirl" | "drop";
const MODES: Mode[] = ["burst", "snow", "whirl", "drop"];

function cubes(cells: Cell[], solid: boolean) {
  const geometry = new THREE.InstancedBufferGeometry();
  const box = new THREE.BoxGeometry(1, 1, 1);
  geometry.index = box.index;
  geometry.setAttribute("position", box.attributes.position);
  geometry.setAttribute("normal", box.attributes.normal);
  geometry.instanceCount = cells.length;
  const add = (name: string, size: number, get: (cell: Cell) => number[]) =>
    geometry.setAttribute(
      name,
      new THREE.InstancedBufferAttribute(
        new Float32Array(cells.flatMap(get)),
        size,
      ),
    );
  add("aCell", 2, (c) => [c.x, c.y]);
  add("aSpan", 2, (c) => (solid ? [-c.height, c.height] : [-1.5, c.height]));
  add("aColor", 3, (c) => c.color);
  add("aBack", 3, (c) => (solid ? c.color : c.back));
  add("aRandom", 4, () => [
    Math.random(),
    Math.random(),
    Math.random(),
    Math.random(),
  ]);
  add("aGround", 1, (c) => [
    c.bar || c.height === 2 || c.height === 2.5 ? 0 : 1,
  ]);
  geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 130);
  return geometry;
}

export class Voxels extends THREE.Mesh<
  THREE.InstancedBufferGeometry,
  THREE.ShaderMaterial
> {
  private next = 0;
  readonly bites: THREE.Vector4[];

  constructor(geometry: THREE.InstancedBufferGeometry, finish: Finish) {
    const bites = Array.from({ length: BITES }, () => new THREE.Vector4());
    super(
      geometry,
      new THREE.ShaderMaterial({
        vertexShader,
        fragmentShader,
        uniforms: {
          uTime: { value: 0 },
          uForm: { value: 1 },
          uPull: { value: 0 },
          uGild: { value: 0 },
          uHit: { value: -9 },
          uFloor: { value: -999 },
          uMode: { value: 0 },
          uFinish: { value: FINISHES.indexOf(finish) },
          uBites: { value: bites },
        },
      }),
    );
    this.bites = bites;
    this.scale.setScalar(0.01);
  }

  set(name: Uniform, value: number) {
    this.material.uniforms[`u${name}`].value = value;
  }

  get(name: Uniform): number {
    return this.material.uniforms[`u${name}`].value;
  }

  mode(mode: Mode) {
    this.material.uniforms.uMode.value = MODES.indexOf(mode);
  }

  // Where a ray meets the card, in art pixels.
  hit(ray: THREE.Ray): THREE.Vector2 | null {
    const local = ray.clone().applyMatrix4(this.matrixWorld.clone().invert());
    const at = local.intersectPlane(
      new THREE.Plane(new THREE.Vector3(0, 0, 1), -4),
      new THREE.Vector3(),
    );
    return at && new THREE.Vector2(at.x, at.y);
  }

  bite(x: number, y: number, radius: number) {
    this.bites[this.next].set(x, y, radius, this.get("Time"));
    this.next = (this.next + 1) % BITES;
    return this.next === 0; // No room for another bite: time to fall apart.
  }

  ripple() {
    this.set("Hit", this.get("Time"));
  }
}

export interface Shapes {
  cards: Record<Kind, THREE.InstancedBufferGeometry>;
  bars: Record<Kind, THREE.InstancedBufferGeometry>;
  barCells: Record<Kind, Cell[]>;
  cardCells: Record<Kind, Cell[]>;
}

export async function loadShapes(): Promise<Shapes> {
  const shapes = { cards: {}, bars: {}, barCells: {}, cardCells: {} } as Shapes;
  for (const kind of KINDS) {
    const cells = await readArt(kind);
    const bar = cells.filter((cell) => cell.bar);
    const middle = [0, 1].map((k) => {
      const values = bar.map((cell) => (k ? cell.y : cell.x));
      return (Math.min(...values) + Math.max(...values)) / 2;
    });
    shapes.cardCells[kind] = cells;
    shapes.barCells[kind] = bar.map((cell) => ({
      ...cell,
      x: cell.x - middle[0],
      y: cell.y - middle[1],
    }));
    shapes.cards[kind] = cubes(cells, false);
    shapes.bars[kind] = cubes(shapes.barCells[kind], true);
  }
  return shapes;
}
