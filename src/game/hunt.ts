import * as THREE from "three";
import { type Finish, KINDS, type Kind, rollFinish } from "./cards";
import type { Look } from "./look";
import { sound } from "./sound";
import type { Stage } from "./stage";
import { type Shapes, Voxels } from "./voxels";

// Cards around the player, and the grab: keep the hand on a card until it gives up.

const TEMPER: Record<
  Kind,
  { seconds: number; leaps: number[]; wriggle: number }
> = {
  milk: { seconds: 1.3, leaps: [0.45], wriggle: 0.03 },
  white: { seconds: 1.7, leaps: [0.35, 0.7], wriggle: 0.05 },
  dark: { seconds: 2.1, leaps: [0.28, 0.55, 0.82], wriggle: 0.075 },
};

export interface Target {
  kind: Kind;
  finish: Finish;
  mesh: Voxels;
  yaw: number; // Radians, to the right of where the hunt began.
  pitch: number;
  distance: number;
  metres: number | null; // Real distance outside, null in a room.
  key: string | null;
  grip: number;
  leaps: number;
  rested: number; // Seconds since the hand was on it.
  leap: { from: number; to: number; pitch: number; t: number } | null;
  seen: boolean;
  phase: number;
  tick: number; // Seconds until the next click of the grip.
}

export const REACH = 40; // Metres. GPS is rarely better than this between buildings.

export class Hunt {
  targets: Target[] = [];
  held: Target | null = null;
  onCatch: (target: Target) => void = () => {};
  onLeap: () => void = () => {};
  private group = new THREE.Group();

  constructor(
    private stage: Stage,
    private look: Look,
    private shapes: Shapes,
  ) {
    stage.scene.add(this.group);
  }

  add(
    kind: Kind,
    finish: Finish,
    yaw: number,
    pitch: number,
    distance: number,
  ) {
    const mesh = new Voxels(this.shapes.cards[kind], finish);
    mesh.mode("burst");
    mesh.set("Form", 0);
    const target: Target = {
      kind,
      finish,
      mesh,
      yaw,
      pitch,
      distance,
      metres: null,
      key: null,
      grip: 0,
      leaps: 0,
      rested: 9,
      leap: null,
      seen: false,
      phase: Math.random() * 6,
      tick: 0,
    };
    this.group.add(mesh);
    this.targets.push(target);
    this.stage.tween(0.9, (t) => mesh.set("Form", t));
    return target;
  }

  // One of each around the player. The first builds itself in plain sight, the others have to be found.
  fillRoom(lucky: boolean) {
    const side = Math.random() < 0.5 ? 1 : -1;
    const { fov, aspect } = this.stage.camera;
    const edge = Math.atan(Math.tan((fov * Math.PI) / 360) * aspect);
    this.add(
      lucky ? "dark" : "milk",
      rollFinish(lucky),
      this.look.yaw + side * edge * 0.45,
      0.02,
      2.1,
    );
    this.add(
      "white",
      rollFinish(false),
      this.look.yaw - side * 1.35,
      0.16,
      2.6,
    );
    this.add("dark", rollFinish(false), this.look.yaw + side * 2.7, -0.06, 3);
  }

  refill() {
    const missing = KINDS.find(
      (kind) => !this.targets.some((target) => target.kind === kind),
    );
    if (!missing) return;
    this.add(
      missing,
      rollFinish(false),
      this.look.yaw +
        (Math.random() < 0.5 ? 1 : -1) * (1.2 + Math.random() * 1.6),
      Math.random() * 0.3 - 0.1,
      2.2 + Math.random(),
    );
  }

  get inSight() {
    return this.targets.some((target) => {
      const at = target.mesh.position.clone().project(this.stage.camera);
      return at.z < 1 && Math.abs(at.x) < 0.95 && Math.abs(at.y) < 1;
    });
  }

  // Only the nearest card outside may be grabbed, and only when the player really is close.
  private reachable(target: Target) {
    if (target.mesh.get("Form") < 1) return false; // Still building itself.
    return target.metres === null || target.metres <= REACH;
  }

  update(dt: number, time: number) {
    const ray = this.stage.ray(this.look.aim);
    let best: Target | null = null;
    let nearest = 1;
    for (const target of this.targets) {
      this.place(target, dt, time);
      const way = target.mesh.position.clone().normalize();
      const off = way.angleTo(ray.direction);
      const wide = Math.atan(0.52 / target.distance) + 0.05;
      if (off < wide * 1.6 && !target.seen) {
        target.seen = true;
        sound.spot();
      }
      if (off / wide < nearest && !target.leap && this.reachable(target)) {
        nearest = off / wide;
        best = target;
      }
    }
    this.held = best;
    for (const target of this.targets)
      this.squeeze(target, target === best, dt);
  }

  private place(target: Target, dt: number, time: number) {
    const { mesh, phase } = target;
    const temper = TEMPER[target.kind];
    let { yaw, pitch } = target;
    if (target.leap) {
      const leap = target.leap;
      leap.t = Math.min(1, leap.t + dt / 0.42);
      const e = 1 - (1 - leap.t) ** 3;
      target.yaw = yaw = leap.from + (leap.to - leap.from) * e;
      pitch += Math.sin(leap.t * Math.PI) * 0.22;
      target.pitch += (leap.pitch - target.pitch) * e;
      if (leap.t === 1) target.leap = null;
    }
    const fear = Math.min(1, target.grip * 3) * temper.wriggle;
    yaw +=
      (Math.sin(time * 9 + phase) + Math.sin(time * 14.3 + phase * 2)) * fear;
    pitch +=
      Math.sin(time * 11.7 + phase) * fear +
      Math.sin(time * 1.4 + phase) * 0.02;
    mesh.position
      .set(
        Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch),
      )
      .multiplyScalar(target.distance);
    mesh.rotation.set(
      Math.sin(time * 0.9 + phase) * 0.1,
      -yaw +
        Math.sin(time * 0.8 + phase) * 0.42 +
        (target.leap ? target.leap.t * 6.283 : 0),
      Math.sin(time * 9 + phase) * fear * 4 +
        Math.sin(time * 1.1 + phase) * 0.05,
      "YXZ",
    );
    mesh.set("Time", time);
  }

  private squeeze(target: Target, on: boolean, dt: number) {
    const temper = TEMPER[target.kind];
    if (on) {
      target.rested = 0;
      target.grip += dt / temper.seconds;
      target.tick -= dt;
      if (target.tick <= 0) {
        // Faster and higher the closer it is.
        target.tick = 0.17 - 0.12 * target.grip;
        sound.tick(target.grip);
      }
      const next = temper.leaps[target.leaps];
      if (next !== undefined && target.grip > next) {
        target.leaps++;
        this.jump(target);
      }
    } else {
      target.rested += dt;
      if (target.rested > 1.6)
        target.grip = Math.max(0, target.grip - dt * 0.18);
    }
    target.mesh.set(
      "Pull",
      THREE.MathUtils.lerp(
        target.mesh.get("Pull"),
        on ? Math.min(1, target.grip * 1.2) : 0,
        1 - Math.exp(-9 * dt),
      ),
    );
    if (target.grip >= 1) {
      this.targets.splice(this.targets.indexOf(target), 1);
      this.onCatch(target);
    }
  }

  private jump(target: Target) {
    const side = Math.random() < 0.5 ? 1 : -1;
    target.leap = {
      from: target.yaw,
      to: target.yaw + side * (0.38 + Math.random() * 0.25),
      pitch: Math.random() * 0.36 - 0.14,
      t: 0,
    };
    sound.escape();
    this.onLeap();
  }

  drop(target: Target) {
    this.group.remove(target.mesh);
    target.mesh.material.dispose();
  }

  clear() {
    for (const target of this.targets) this.drop(target);
    this.targets = [];
    this.held = null;
  }

  show(on: boolean) {
    this.group.visible = on;
  }
}
