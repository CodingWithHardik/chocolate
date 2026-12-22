import * as THREE from "three";
import { RUSH, sameAs, store } from "./box";
import { type Card, FINISHES, KINDS, type Kind, makeCard } from "./cards";
import { Hunt, REACH, type Target } from "./hunt";
import { Look } from "./look";
import { dropsNear, followPosition } from "./outside";
import { Paper } from "./paper";
import { buildShop } from "./shop";
import { sound, wake } from "./sound";
import { Stage } from "./stage";
import { loadShapes, type Mode, type Shapes, Voxels } from "./voxels";

// What happens when. The React side only shows `state` and calls the methods.

export type Screen = "home" | "hunt" | "reveal" | "card" | "gift" | "box";

export interface State {
  screen: Screen;
  ready: boolean;
  busy: boolean; // A scripted moment is running: no buttons.
  wall: "shut" | "tearing" | "open";
  hint: string;
  card: Card | null;
  eating: boolean;
  gone: boolean;
  camera: boolean;
  outside: "no" | "looking" | "yes" | "failed";
  caught: number; // In this hunt.
  photo: { url: string; file: File } | null;
  shout: string; // One huge word over everything.
  rush: { left: number; kg: number; bars: number } | null; // The smash against the clock.
  score: number | null; // Of the last smash, until it is signed.
}

const START: State = {
  screen: "home",
  ready: false,
  busy: false,
  wall: "shut",
  hint: "",
  card: null,
  eating: false,
  gone: false,
  camera: false,
  outside: "no",
  caught: 0,
  photo: null,
  shout: "",
  rush: null,
  score: null,
};

const RUSH_SECONDS = 30;

const REVEAL: Record<Kind, { mode: Mode; seconds: number }> = {
  milk: { mode: "burst", seconds: 1.3 },
  white: { mode: "snow", seconds: 1.7 },
  dark: { mode: "whirl", seconds: 2.4 },
};

export class Game {
  state: State = START;
  readonly stage: Stage;
  readonly look: Look;
  hunt!: Hunt;
  private shapes!: Shapes;
  private listeners = new Set<() => void>();
  private shop = buildShop();
  private giant: Voxels | null = null;
  private giantKind: Kind = "milk";
  private giantYaw = 0;
  private clock = 0; // Seconds left in the smash.
  private giantUp = 0; // Metres above its place while it falls.
  private shake = 0;
  private bar: Voxels | null = null; // On the front page.
  private barKind = 0;
  private card: Voxels | null = null; // The one in front of the player.
  private eaten = new Set<number>();
  private spin = 0;
  private punch = 0;
  private paper: Paper;
  private stream: MediaStream | null = null;
  private stopPosition = () => {};
  private pointer = new THREE.Vector2();
  private mirrored = false;
  private opening = false; // The camera prompt is on screen.
  private taken = new Set<string>(); // Outdoor cards already caught.
  private quiet = 0; // Seconds since anybody touched anything.
  private stopped = false;

  constructor(
    private canvas: HTMLCanvasElement,
    private video: HTMLVideoElement,
  ) {
    this.stage = new Stage(canvas);
    this.look = new Look(canvas);
    this.shop.group.visible = false;
    this.stage.scene.add(this.shop.group);
    this.paper = new Paper(this.stage, canvas);
    this.stage.onStep((dt, time) => this.step(dt, time));
    window.addEventListener("pointermove", this.follow);
    window.addEventListener("pointerdown", this.awake);
    window.addEventListener("keydown", this.awake);
    canvas.addEventListener("pointerdown", this.tap);
  }

  listen = (listener: () => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  snapshot = () => this.state;

  private set(change: Partial<State>) {
    this.state = { ...this.state, ...change };
    for (const listener of this.listeners) listener();
  }

  async load(gift: Card | null) {
    this.shapes = await loadShapes();
    if (this.stopped) return;
    this.hunt = new Hunt(this.stage, this.look, this.shapes);
    this.hunt.onCatch = (target) => this.reveal(target);
    this.hunt.onLeap = () => this.set({ hint: "It ran. Get it!" });
    if (gift) this.showGift(gift);
    else this.showBar();
    this.set({ ready: true });
  }

  // ---------- every frame ----------
  private awake = () => {
    this.quiet = 0;
  };

  private follow = (event: PointerEvent) => {
    this.quiet = 0;
    this.pointer.set(
      (event.clientX / innerWidth) * 2 - 1,
      1 - (event.clientY / innerHeight) * 2,
    );
  };

  private step(dt: number, time: number) {
    const { screen, wall } = this.state;
    this.idle(dt);
    this.punch *= Math.exp(-7 * dt);
    if (screen === "hunt" && wall !== "shut" && !this.state.photo) {
      this.look.update(dt);
      this.stage.camera.quaternion.copy(this.look.rotation);
      this.stage.camera.updateMatrixWorld(); // The hand has to aim with this frame, not the last one.
      if (!this.giant) {
        this.hunt.update(this.state.busy ? 0 : dt, time);
        this.hints();
      }
    }
    this.tick(dt);
    if (this.giant) this.poseGiant(this.giant, time);
    this.shake *= Math.exp(-4.5 * dt);
    const jolt =
      this.shake > 0.01
        ? `translate(${(Math.random() - 0.5) * this.shake * 46}px, ${(Math.random() - 0.5) * this.shake * 46}px)`
        : "";
    this.canvas.style.transform = jolt;
    this.video.style.transform = `${jolt} ${this.mirrored ? "scaleX(-1)" : ""}`;
    if (this.bar) this.poseBar(this.bar, dt, time);
    if (this.card) this.poseCard(this.card, dt, time);
  }

  // Nobody there: the front page nibbles at itself, every other page goes back to the front page.
  private idle(dt: number) {
    const before = this.quiet;
    this.quiet += dt;
    if (this.state.screen !== "home") {
      if (this.quiet > 90 && this.look.way !== "sensor" && !this.state.photo) {
        this.quiet = 0;
        this.leaveCard();
        this.goHome();
      }
      return;
    }
    if (
      this.quiet < 6 ||
      Math.floor(before / 1.1) === Math.floor(this.quiet / 1.1) ||
      !this.bar ||
      this.state.busy
    )
      return;
    const cells = this.shapes.barCells[KINDS[this.barKind]];
    const left = cells.filter((_, i) => !this.eaten.has(i));
    const cell = left[Math.floor(Math.random() * left.length)];
    if (cell) this.biteBar(new THREE.Vector2(cell.x, cell.y), false);
  }

  private leaveCard() {
    if (this.state.busy) return;
    this.letGo();
    this.paper.hide();
    this.set({ eating: false, gone: false });
  }

  private poseBar(bar: Voxels, dt: number, time: number) {
    const { high, wide } = this.stage.size(2);
    const scale =
      Math.min(
        (high * (this.stage.portrait ? 0.5 : 0.66)) / 43,
        (wide * 0.8) / 46,
      ) *
      (1 + this.punch * 0.12);
    bar.scale.setScalar(scale);
    bar.position.set(
      0,
      high * (this.stage.portrait ? -0.03 : -0.075) +
        Math.sin(time * 1.3) * 0.02,
      -2,
    );
    const k = 1 - Math.exp(-6 * dt);
    bar.rotation.y +=
      (this.pointer.x * 0.6 + Math.sin(time * 0.7) * 0.22 - bar.rotation.y) * k;
    bar.rotation.x +=
      (-this.pointer.y * 0.4 + Math.sin(time * 0.9) * 0.1 - bar.rotation.x) * k;
    bar.set("Time", time);
  }

  private poseCard(card: Voxels, dt: number, time: number) {
    const { high, wide } = this.stage.size(2);
    const tall = this.stage.portrait;
    const gift = this.state.screen === "gift";
    const scale =
      Math.min(
        (high * (gift ? 0.56 : tall ? 0.37 : 0.76)) / 105,
        (wide * (tall ? 0.7 : 0.36)) / 75,
      ) *
      (1 + this.punch * 0.16);
    card.scale.setScalar(scale);
    const shake = this.punch * 0.02;
    card.position.set(
      (tall || gift ? 0 : -wide * 0.19) + (Math.random() - 0.5) * shake,
      (tall ? high * (gift ? 0 : 0.245) : 0) + Math.sin(time * 1.2) * 0.008,
      -2,
    );
    this.spin *= Math.exp(-3.4 * dt);
    const lean =
      this.look.way === "sensor"
        ? Math.sin(time * 0.8) * 0.5
        : this.pointer.x * 0.55 + Math.sin(time * 0.8) * 0.16;
    const flip = gift ? Math.PI : 0;
    card.rotation.y = lean + this.spin + flip;
    card.rotation.x = -this.pointer.y * 0.3 + Math.sin(time * 1.1) * 0.05;
    card.set("Time", time);
  }

  private hints() {
    const { held, targets } = this.hunt;
    const { outside } = this.state;
    let hint = this.state.hint;
    if (held) hint = held.grip > 0.75 ? "Nearly..." : "Keep your hand on it";
    else if (
      targets.some(
        (target) => target.leap || (target.rested < 1.6 && target.grip > 0),
      )
    )
      hint = "It ran. Get it!";
    else if (outside === "yes") {
      const near = targets[0]?.metres;
      if (near)
        hint =
          near <= REACH
            ? "One is really close. Look around"
            : `Nearest one: ${Math.round(near)} m. Walk.`;
    } else if (outside === "no") {
      const way =
        this.look.way === "mouse"
          ? "Mouse to the side to look around"
          : this.look.way === "drag"
            ? "Drag to look around"
            : "Turn around. They are in here";
      hint =
        this.state.caught === 1
          ? "One more, then look up"
          : this.state.caught
            ? "More in here"
            : this.hunt.inSight
              ? "Put your hand on it"
              : way;
    }
    if (hint !== this.state.hint) this.set({ hint });
  }

  // ---------- front page ----------
  private showBar() {
    this.bar = new Voxels(this.shapes.bars[KINDS[this.barKind]], "plain");
    this.eaten.clear();
    this.bar.mode("burst");
    this.bar.set("Form", 0);
    this.stage.held.add(this.bar);
    const bar = this.bar;
    this.stage.tween(1.1, (t) => bar.set("Form", t));
  }

  private hideBar() {
    if (!this.bar) return;
    this.stage.held.remove(this.bar);
    this.bar.material.dispose();
    this.bar = null;
  }

  private tap = (event: PointerEvent) => {
    wake();
    this.follow(event);
    const { screen, eating, busy } = this.state;
    const ray = this.stage.ray(this.pointer);
    if (screen === "home" && this.bar && !busy)
      this.biteBar(this.bar.hit(ray), true);
    if (screen === "hunt" && this.giant && !busy) this.biteGiant(ray);
    if (screen === "gift") this.unwrap();
    if ((screen === "reveal" || screen === "card") && this.card && !busy) {
      if (eating) this.biteCard(ray);
      else if (this.card.hit(ray)) this.spin += Math.PI * 2;
    }
  };

  private crumble(
    voxels: Voxels,
    cells: { x: number; y: number }[],
    at: THREE.Vector2,
    radius: number,
    loud = true,
  ) {
    const last = voxels.bite(at.x, at.y, radius);
    this.stage.freeze = 0.045;
    cells.forEach((cell, i) => {
      if (Math.hypot(cell.x - at.x, cell.y - at.y) < radius) this.eaten.add(i);
    });
    this.punch = 1;
    if (loud) {
      sound.crunch();
      navigator.vibrate?.(30);
    }
    return last ? 1 : this.eaten.size / cells.length;
  }

  private async biteBar(at: THREE.Vector2 | null, loud: boolean) {
    const bar = this.bar!;
    const cells = this.shapes.barCells[KINDS[this.barKind]];
    if (
      !at ||
      bar.get("Form") < 1 ||
      !cells.some(
        (cell, i) =>
          !this.eaten.has(i) && Math.hypot(cell.x - at.x, cell.y - at.y) < 4,
      )
    )
      return;
    if (this.crumble(bar, cells, at, 9, loud) < 0.62) return;
    // Mostly gone: the rest falls and the next flavour flies in.
    this.set({ busy: true });
    bar.mode("drop");
    await this.stage.tween(0.5, (t) => bar.set("Form", 1 - t));
    this.hideBar();
    this.barKind = (this.barKind + 1) % KINDS.length;
    this.showBar();
    this.set({ busy: false });
  }

  // ---------- the hunt ----------
  async start(outside: boolean) {
    if (this.state.busy || !this.state.ready) return;
    wake();
    sound.press();
    this.set({ busy: true });
    await Look.askForMotion();
    if (matchMedia("(pointer: coarse)").matches) {
      // Some in-app browsers never answer. The shop is fine too.
      await Promise.race([
        this.openCamera(),
        new Promise((done) => setTimeout(done, 12000)),
      ]);
    }
    const bar = this.bar;
    if (bar) {
      sound.crunch();
      bar.mode("whirl");
      await this.stage.tween(0.4, (t) => bar.set("Form", 1 - t * t));
      this.hideBar();
    }
    this.look.restart();
    this.stage.camera.quaternion.identity();
    this.shop.group.visible = !this.state.camera;
    this.hunt.show(true);
    sound.rip();
    this.set({
      screen: "hunt",
      wall: "tearing",
      caught: 0,
      outside: outside ? "looking" : "no",
      hint: outside ? "Finding you..." : "",
    });
    await this.stage.wait(0.65);
    this.set({ wall: "open", busy: false });
    if (outside) this.goOutside();
    else this.fillRoom();
  }

  private fillRoom() {
    const lucky = store.now().sugar >= RUSH;
    if (lucky) store.spendRush();
    this.hunt.fillRoom(lucky);
  }

  private goOutside() {
    this.stopPosition();
    this.hunt.onCatch = (target) => {
      if (target.key) this.taken.add(target.key);
      this.reveal(target);
    };
    const failed = () => {
      if (this.state.outside !== "looking") return;
      this.stopPosition();
      this.set({
        outside: "failed",
        hint: "No location, so they are in here instead",
      });
      this.fillRoom();
      this.stage
        .wait(3)
        .then(
          () => this.state.outside === "failed" && this.set({ outside: "no" }),
        );
    };
    this.stage.wait(20).then(failed);
    this.stopPosition = followPosition((lat, lon) => {
      if (this.state.outside === "no") return;
      const day = new Date().toDateString();
      const drops = dropsNear(lat, lon, day)
        .filter((drop) => !this.taken.has(drop.key))
        .slice(0, 5);
      const north =
        this.look.heading === null
          ? 0
          : this.look.yaw - (this.look.heading * Math.PI) / 180;
      for (const target of this.hunt.targets.filter(
        (target) => !drops.some((drop) => drop.key === target.key),
      )) {
        this.hunt.targets.splice(this.hunt.targets.indexOf(target), 1);
        this.hunt.drop(target);
      }
      for (const drop of drops) {
        const yaw = (drop.bearing * Math.PI) / 180 + north;
        const distance = THREE.MathUtils.clamp(drop.metres / 9, 2.2, 14);
        const target =
          this.hunt.targets.find((target) => target.key === drop.key) ??
          this.hunt.add(drop.kind, drop.finish, yaw, 0.05, distance);
        target.key = drop.key;
        target.metres = drop.metres;
        target.distance = distance;
        if (!target.grip) target.yaw = yaw;
      }
      this.hunt.targets.sort((a, b) => (a.metres ?? 0) - (b.metres ?? 0));
      this.set({ outside: "yes" });
    }, failed);
  }

  async openCamera() {
    if (!navigator.mediaDevices?.getUserMedia || this.opening || this.stream)
      return;
    this.opening = true;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 } },
        audio: false,
      });
      const left = this.state.screen !== "hunt" && !this.state.busy;
      if (left || this.stopped) {
        for (const track of stream.getTracks()) track.stop();
        return;
      }
      this.stream = stream;
      this.video.srcObject = stream;
      await this.video.play();
      // A laptop camera looks at the player, so it has to act like a mirror.
      this.mirrored =
        matchMedia("(pointer: fine)").matches &&
        stream.getVideoTracks()[0]?.getSettings().facingMode !== "environment";
      this.shop.group.visible = false;
      this.set({ camera: true });
    } catch {
      this.closeCamera(); // Refused or missing: the shop stands in for the room.
    } finally {
      this.opening = false;
    }
  }

  closeCamera() {
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    this.stream = null;
    this.video.srcObject = null;
    this.shop.group.visible = this.state.screen !== "home";
    this.set({ camera: false });
  }

  async takePhoto() {
    sound.shutter();
    const blob = await this.stage.photo(
      this.state.camera ? this.video : null,
      this.mirrored,
    );
    if (!blob) return;
    this.dropPhoto();
    this.set({
      photo: {
        url: URL.createObjectURL(blob),
        file: new File([blob], "wild-chocolate.png", { type: "image/png" }),
      },
    });
  }

  dropPhoto() {
    if (this.state.photo) URL.revokeObjectURL(this.state.photo.url);
    this.set({ photo: null });
  }

  // ---------- the giant bar ----------
  private poseGiant(giant: Voxels, time: number) {
    const { high, wide } = this.stage.size(4);
    const scale = Math.min((high * 0.66) / 43, (wide * 0.92) / 46);
    const squash = 1 - this.punch * 0.13;
    giant.scale.set(scale / squash, scale * squash, scale);
    giant.position.set(
      Math.sin(this.giantYaw) * 4,
      this.giantUp + high * 0.02,
      -Math.cos(this.giantYaw) * 4,
    );
    giant.rotation.set(
      Math.sin(time * 1.7) * 0.05,
      -this.giantYaw + Math.sin(time * 1.1) * 0.2,
      Math.sin(time * 1.4) * 0.03,
      "YXZ",
    );
    giant.set("Time", time);
  }

  private light(value: number) {
    this.shop.light(value);
    this.video.style.filter = value < 1 ? `brightness(${value})` : "";
  }

  // Straight into the smash from the front page.
  async startSmash() {
    if (this.state.busy || !this.state.ready) return;
    wake();
    sound.press();
    this.set({ busy: true, score: null });
    this.hideBar();
    this.look.restart();
    this.stage.camera.quaternion.identity();
    this.shop.group.visible = true;
    this.hunt.show(true);
    sound.rip();
    this.set({ screen: "hunt", wall: "tearing", caught: 1, hint: "" });
    await this.stage.wait(0.65);
    this.set({ wall: "open", busy: false });
    this.smash();
  }

  // Giant bars rain down, one after the other. Break as many as you can before the clock runs out.
  private async smash() {
    this.clock = RUSH_SECONDS;
    this.set({ rush: { left: RUSH_SECONDS, kg: 0, bars: 0 } });
    await this.dropGiant();
  }

  private tick(dt: number) {
    const { rush } = this.state;
    if (!rush || this.state.busy || this.clock <= 0) return; // It stands still while a bar falls.
    this.clock -= dt;
    const left = Math.max(0, Math.ceil(this.clock));
    if (left !== rush.left) {
      this.set({ rush: { ...rush, left } });
      if (left < 6) sound.tick(1 - left / 6);
    }
    if (this.clock <= 0) this.timeUp();
  }

  private async timeUp() {
    const { rush } = this.state;
    const giant = this.giant;
    this.set({ busy: true, hint: "", shout: "TIME!" });
    sound.boom();
    this.shake = 1;
    this.stage.freeze = 0.25;
    if (giant) {
      giant.mode("burst");
      await this.stage.tween(0.9, (t) => giant.set("Form", 1 - t));
    }
    await this.stage.wait(0.5);
    this.leaveHunt();
    this.set({
      screen: "home",
      wall: "shut",
      busy: false,
      card: null,
      rush: null,
      score: rush?.kg ?? 0,
    });
  }

  // Back from the score list.
  closeScore(again: boolean) {
    this.set({ score: null });
    if (again) this.startSmash();
    else if (!this.bar) this.showBar();
  }

  private async nextGiant() {
    const giant = this.giant!;
    const rush = this.state.rush!;
    const bars = rush.bars + 1;
    this.set({
      busy: true,
      rush: { ...rush, bars, kg: rush.kg + 500 * bars },
      shout: `${bars}!`,
    });
    sound.boom();
    sound.chime(Math.min(2, bars - 1));
    this.shake = 1;
    giant.mode("burst");
    this.stage
      .tween(0.4, (t) => giant.set("Form", 1 - t))
      .then(() => {
        this.stage.scene.remove(giant);
        giant.material.dispose();
      });
    await this.stage.wait(0.16);
    if (this.clock > 0) await this.dropGiant(true);
  }

  private async dropGiant(quick = false) {
    this.hunt.clear();
    this.set({ busy: true, hint: "" });
    if (!quick) await this.stage.wait(0.35);
    // Quiet and dark first. The bang is only big because of this second.
    if (!quick) {
      sound.fall(1.25);
      await this.stage.tween(0.5, (t) => this.light(1 - t * 0.68));
    }
    this.giantKind = KINDS[Math.floor(Math.random() * KINDS.length)];
    // Every bar lands somewhere else, but always in the picture.
    const reach = this.stage.portrait ? 0.08 : 0.42;
    this.giantYaw =
      this.look.yaw + (quick ? (Math.random() * 2 - 1) * reach : 0);
    const golden = quick && (this.state.rush?.bars ?? 0) % 3 === 2;
    this.giantUp = 9;
    this.eaten.clear();
    const giant = new Voxels(
      this.shapes.bars[this.giantKind],
      golden ? "gold" : "plain",
    );
    giant.set("Floor", -25);
    this.stage.scene.add(giant);
    this.giant = giant;
    await this.stage.tween(quick ? 0.28 : 0.75, (t) => {
      this.giantUp = 9 * (1 - t ** 3);
      this.shake = Math.max(this.shake, t * 0.12);
    });
    if (this.giant !== giant || (quick && this.clock <= 0)) return;
    this.light(1);
    this.shake = 1;
    this.punch = 1;
    this.stage.freeze = 0.1;
    giant.ripple();
    sound.boom();
    navigator.vibrate?.([120, 40, 80]);
    // Splinters where it hit the floor.
    for (const x of [-19, -9, 8, 18])
      giant.bite(x, -20 + Math.random() * 3, 3.4);
    this.set({
      busy: false,
      shout: quick ? "" : "SMASH!",
      hint:
        this.look.way === "mouse" ? "Click it to pieces" : "Tap it to pieces",
    });
    await this.stage.wait(1.1);
    this.set({ shout: "" });
  }

  private async biteGiant(ray: THREE.Ray) {
    const giant = this.giant!;
    const cells = this.shapes.barCells[this.giantKind];
    const at = giant.hit(ray);
    if (
      !at ||
      !cells.some(
        (cell, i) =>
          !this.eaten.has(i) && Math.hypot(cell.x - at.x, cell.y - at.y) < 4,
      )
    )
      return;
    const before = this.eaten.size;
    const gone = this.crumble(giant, cells, at, 7);
    const { rush } = this.state;
    if (rush)
      this.set({ rush: { ...rush, kg: rush.kg + this.eaten.size - before } });
    this.shake = Math.max(this.shake, 0.22 + gone * 0.3);
    if (gone < 0.8) return;
    if (rush) return this.nextGiant();
    this.set({ busy: true, hint: "", shout: "" });
    sound.boom();
    this.shake = 1;
    giant.mode("burst");
    await this.stage.tween(0.55, (t) => giant.set("Form", 1 - t));
    this.removeGiant();
    await this.present(makeCard(this.giantKind, "gold", "the giant one"));
  }

  private removeGiant() {
    if (!this.giant) return;
    this.stage.scene.remove(this.giant);
    this.giant.material.dispose();
    this.giant = null;
    this.light(1);
  }

  // ---------- one card, up close ----------
  private hold(card: Card) {
    this.letGo();
    const mesh = new Voxels(this.shapes.cards[card.kind], card.finish);
    mesh.renderOrder = 10;
    mesh.material.depthTest = true;
    this.stage.held.add(mesh);
    this.card = mesh;
    this.eaten.clear();
    this.spin = 0;
    return mesh;
  }

  private letGo() {
    if (!this.card) return;
    this.stage.held.remove(this.card);
    this.card.material.dispose();
    this.card = null;
  }

  private async assemble(card: Card, mesh: Voxels) {
    const { mode, seconds } = REVEAL[card.kind];
    mesh.mode(mode);
    mesh.set("Form", 0);
    let ticks = 0;
    const fly = (from: number, to: number, length: number) =>
      this.stage.tween(length, (t) => {
        const form = from + (to - from) * t;
        mesh.set("Form", form);
        if (form * 26 > ticks) sound.tick(ticks++ / 26);
      });
    if (card.kind === "dark") {
      // It nearly makes it, holds its breath, and only then slams shut.
      mesh.set("Gild", 2);
      await fly(0, 0.6, seconds * 0.7);
      await this.stage.tween(0.5, (t) => mesh.set("Pull", t * 0.5));
      mesh.set("Pull", 0);
      await fly(0.6, 0.92, 0.16);
    } else await fly(0, 0.84, seconds * 0.84);
    const from = mesh.get("Form");
    this.stage.tween(0.14, (t) => mesh.set("Form", from + (1 - from) * t));
    this.stage.freeze = 0.07;
    mesh.ripple();
    sound.land();
    navigator.vibrate?.(60);
    this.punch = 1;
    this.shake = card.kind === "dark" ? 0.7 : 0.3;
    if (card.kind === "dark") {
      await this.paper.cover("dark", 0.35);
      sound.chime(2);
      this.spin = Math.PI * 2;
      await this.stage.tween(0.7, (t) => mesh.set("Gild", 1.2 * (1 - t)));
    } else {
      sound.chime(FINISHES.indexOf(card.finish) ? 1 : 0);
      this.spin = Math.PI * 2;
    }
  }

  private async reveal(target: Target) {
    const place =
      this.state.outside === "yes"
        ? "outside"
        : this.state.camera
          ? "this room"
          : "the shop";
    sound.grab();
    this.shake = 0.35;
    navigator.vibrate?.([20, 40, 60]);
    this.set({ busy: true, hint: "" });
    target.mesh.mode("whirl");
    target.mesh.set("Pull", 0);
    await this.stage.tween(0.34, (t) => target.mesh.set("Form", 1 - t * t));
    this.hunt.drop(target);
    await this.present(makeCard(target.kind, target.finish, place));
  }

  private async present(card: Card) {
    store.add(card);
    this.set({
      screen: "reveal",
      card,
      gone: false,
      eating: false,
      caught: this.state.caught + 1,
    });
    const mesh = this.hold(card);
    mesh.set("Form", 0);
    await (card.kind === "dark"
      ? this.paper.night()
      : this.paper.cover(card.kind));
    this.hunt.show(false);
    await this.assemble(card, mesh);
    this.set({ busy: false });
  }

  // From the reveal back to the hunt.
  async keep() {
    const { card, busy } = this.state;
    if (!card || busy) return;
    sound.press();
    this.set({ busy: true });
    await this.dismiss();
    this.hunt.show(true);
    this.set({
      screen: "hunt",
      card: null,
      busy: false,
      gone: false,
      eating: false,
    });
    if (this.state.outside !== "no") return;
    if (this.state.caught === 1) this.smash();
    else if (this.hunt.targets.length) this.hunt.refill();
    else this.fillRoom();
  }

  private async dismiss() {
    const mesh = this.card;
    if (mesh && !this.state.gone) {
      mesh.mode("whirl");
      await this.stage.tween(0.3, (t) => mesh.set("Form", 1 - t * t));
    }
    this.letGo();
    this.hunt.show(true);
    await this.paper.leave();
  }

  startEating() {
    sound.press();
    this.set({ eating: true });
  }

  private async biteCard(ray: THREE.Ray) {
    const { card } = this.state;
    const mesh = this.card!;
    const at = mesh.hit(ray);
    if (!card || !at || Math.abs(at.x) > 40 || Math.abs(at.y) > 55) return;
    if (this.crumble(mesh, this.shapes.cardCells[card.kind], at, 18) < 0.72)
      return;
    this.set({ busy: true });
    mesh.mode("drop");
    await this.stage.tween(0.6, (t) => mesh.set("Form", 1 - t));
    sound.land();
    store.eat(card.id);
    this.set({ busy: false, gone: true, eating: false });
  }

  // ---------- the box ----------
  async openBox() {
    if (this.state.busy || !this.state.ready) return;
    wake();
    sound.press();
    if (this.state.screen === "home") this.hideBar();
    if (this.state.screen === "reveal" && this.state.card) {
      this.set({ busy: true });
      await this.dismiss();
    }
    this.leaveHunt();
    this.set({
      screen: "box",
      wall: "shut",
      busy: false,
      card: null,
      gone: false,
      eating: false,
    });
  }

  async openCard(card: Card) {
    if (this.state.busy) return;
    sound.press();
    this.set({ screen: "card", card, gone: false, eating: false, busy: true });
    const mesh = this.hold(card);
    mesh.mode("burst");
    mesh.set("Form", 0);
    await this.paper.cover(card.kind, 0.3);
    await this.stage.tween(0.7, (t) => mesh.set("Form", t));
    sound.snap();
    this.punch = 0.7;
    this.set({ busy: false });
  }

  // Three of the same run down into the pot and come back as one better card.
  async melt() {
    const { card, busy } = this.state;
    const pot = card ? sameAs(card) : [];
    const mesh = this.card;
    if (!card || busy || !mesh || !pot.length) return;
    this.set({ busy: true });
    const made = {
      ...makeCard(
        card.kind,
        card.finish === "plain" ? "foil" : "gold",
        "the pot",
      ),
      cocoa: card.cocoa,
    };
    for (let i = 0; i < pot.length; i++) {
      mesh.mode("burst");
      if (i) await this.stage.tween(0.28, (t) => mesh.set("Form", t));
      mesh.mode("drop");
      sound.crunch();
      await this.stage.tween(0.42, (t) => mesh.set("Form", 1 - t));
    }
    store.melt(pot, made);
    await this.paper.night();
    const better = this.hold(made);
    better.set("Form", 0);
    this.set({ card: made });
    if (made.kind !== "dark") await this.paper.cover(made.kind);
    await this.assemble(made, better);
    this.set({ busy: false });
  }

  async closeCard() {
    const { card, busy } = this.state;
    if (!card || busy) return;
    sound.press();
    this.set({ busy: true });
    await this.dismiss();
    this.set({
      screen: "box",
      card: null,
      busy: false,
      gone: false,
      eating: false,
    });
  }

  goHome() {
    if (this.state.busy) return;
    sound.press();
    this.leaveHunt();
    this.set({ screen: "home", wall: "shut", card: null });
    if (!this.bar) this.showBar();
  }

  private leaveHunt() {
    this.stopPosition();
    this.stopPosition = () => {};
    this.hunt.clear();
    this.removeGiant();
    this.hunt.onCatch = (target) => this.reveal(target);
    if (this.stream) this.closeCamera();
    this.shop.group.visible = false;
    this.stage.camera.quaternion.identity();
    this.set({ outside: "no", hint: "", shout: "", rush: null });
  }

  // ---------- gifts ----------
  private showGift(card: Card) {
    const mesh = this.hold(card);
    this.set({ screen: "gift", card });
    mesh.mode("burst");
    mesh.set("Form", 0);
    this.paper.night();
    this.stage.tween(1, (t) => mesh.set("Form", t));
  }

  async unwrap() {
    const { card, busy } = this.state;
    if (!card || busy || !this.card) return;
    const mesh = this.card;
    this.set({ busy: true });
    sound.rip();
    mesh.mode("whirl");
    await this.stage.tween(0.45, (t) => mesh.set("Form", 1 - t * t));
    store.add(card);
    store.markOpened(card.id);
    history.replaceState(null, "", "/");
    this.set({ screen: "card" });
    if (card.kind !== "dark") await this.paper.cover(card.kind);
    await this.assemble(card, mesh);
    this.set({ busy: false });
  }

  // Lets tests and the console jump straight to a moment.
  catchNow(kind: Kind) {
    const target = this.hunt.targets.find((target) => target.kind === kind);
    if (target) target.grip = 1;
  }

  stop() {
    this.stopped = true;
    this.stopPosition();
    for (const track of this.stream?.getTracks() ?? []) track.stop();
    window.removeEventListener("pointermove", this.follow);
    window.removeEventListener("pointerdown", this.awake);
    window.removeEventListener("keydown", this.awake);
    this.canvas.removeEventListener("pointerdown", this.tap);
    this.look.stop();
    this.stage.stop();
  }
}
