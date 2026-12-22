import * as THREE from "three";

// Where the player looks. Three ways, picked by what the device has:
// the phone's motion sensor, the mouse (move it to the side to turn), or a finger that drags.

type Way = "sensor" | "mouse" | "drag";
type SensorEvent = DeviceOrientationEvent & { webkitCompassHeading?: number };

const RAD = Math.PI / 180;
const UPRIGHT = new THREE.Quaternion(-Math.SQRT1_2, 0, 0, Math.SQRT1_2);
const FORWARD = new THREE.Vector3(0, 0, -1);

export class Look {
  way: Way = matchMedia("(pointer: fine)").matches ? "mouse" : "drag";
  yaw = 0; // Radians, to the right.
  pitch = 0;
  heading: number | null = null; // Degrees from north, when the device knows it.
  readonly aim = new THREE.Vector2(); // The hand on the screen, -1 to 1.
  readonly rotation = new THREE.Quaternion();
  private start: number | null = null; // Yaw of the sensor when the hunt began.
  private north: number | null = null; // Sensor yaw that points north.
  private sensor = new THREE.Quaternion();
  private keys = new Set<string>();
  private last: { x: number; y: number } | null = null;
  private resting = false; // The mouse is on a button or outside the window: do not turn.
  private stops: (() => void)[] = [];

  constructor(private area: HTMLElement) {
    const on = <K extends keyof WindowEventMap>(
      name: K,
      run: (event: WindowEventMap[K]) => void,
    ) => {
      window.addEventListener(name, run);
      this.stops.push(() => window.removeEventListener(name, run));
    };
    on("pointermove", (event) => this.move(event));
    on("pointerdown", (event) => {
      if (event.pointerType === "mouse") return;
      this.last = { x: event.clientX, y: event.clientY };
      if (this.way === "mouse") this.way = "drag";
    });
    on("pointerup", () => (this.last = null));
    on("pointercancel", () => (this.last = null));
    on("keydown", (event) => this.keys.add(event.key));
    on("keyup", (event) => this.keys.delete(event.key));
    on("blur", () => this.keys.clear());
    const left = () => (this.resting = true);
    document.documentElement.addEventListener("pointerleave", left);
    this.stops.push(() =>
      document.documentElement.removeEventListener("pointerleave", left),
    );
    const turned = (event: Event) => this.turned(event as SensorEvent);
    for (const name of ["deviceorientation", "deviceorientationabsolute"]) {
      window.addEventListener(name, turned);
      this.stops.push(() => window.removeEventListener(name, turned));
    }
  }

  // iPhones only hand out motion after a tap, so this runs inside the start button.
  static async askForMotion() {
    const events = window.DeviceOrientationEvent as unknown as
      | { requestPermission?: () => Promise<string> }
      | undefined;
    try {
      await events?.requestPermission?.();
    } catch {
      // Refused: dragging still works.
    }
  }

  restart() {
    this.start = null;
    this.yaw = 0;
    this.pitch = 0;
    this.aim.set(0, 0);
  }

  private move(event: PointerEvent) {
    if (event.pointerType === "mouse" && this.way === "drag")
      this.way = "mouse";
    if (this.way === "mouse" && event.pointerType === "mouse") {
      this.resting =
        event.target instanceof Element &&
        event.target.closest("button, a") !== null;
      const { width, height } = this.area.getBoundingClientRect();
      this.aim.set(
        (event.clientX / width) * 2 - 1,
        1 - (event.clientY / height) * 2,
      );
    } else if (this.way === "drag" && this.last) {
      this.yaw -= (event.clientX - this.last.x) * 0.0052;
      this.pitch += (event.clientY - this.last.y) * 0.0042;
      this.last = { x: event.clientX, y: event.clientY };
    }
  }

  private turned(event: SensorEvent) {
    if (matchMedia("(pointer: fine)").matches) return; // A laptop that can feel motion still has a mouse.
    if (event.alpha === null || event.beta === null || event.gamma === null)
      return;
    const compass = event.webkitCompassHeading;
    const absolute =
      event.type === "deviceorientationabsolute" || event.absolute;
    const screenTurn = (screen.orientation?.angle ?? 0) * RAD;
    const q = new THREE.Quaternion()
      .setFromEuler(
        new THREE.Euler(
          event.beta * RAD,
          event.alpha * RAD,
          -event.gamma * RAD,
          "YXZ",
        ),
      )
      .multiply(UPRIGHT)
      .multiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(0, 0, 1),
          -screenTurn,
        ),
      );
    const ahead = FORWARD.clone().applyQuaternion(q);
    const yaw = Math.atan2(ahead.x, -ahead.z);
    // The iPhone's compass follows the top edge of the phone and flips once that points at the sky.
    if (
      compass !== undefined &&
      compass >= 0 &&
      event.beta < 75 &&
      Math.abs(event.gamma) < 60
    )
      this.north = -(event.alpha + compass) * RAD;
    else if (absolute) this.north = 0;
    if (event.type === "deviceorientationabsolute") {
      this.heading = this.north === null ? null : yaw / RAD;
      return;
    }
    if (this.north !== null && compass !== undefined)
      this.heading = (yaw - this.north) / RAD;
    if (this.start === null) this.start = yaw;
    this.way = "sensor";
    this.aim.set(0, 0);
    this.sensor.copy(q);
    this.yaw = yaw - this.start;
    this.pitch = Math.asin(THREE.MathUtils.clamp(ahead.y, -1, 1));
  }

  update(dt: number) {
    if (this.way === "sensor") {
      const back = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(0, 1, 0),
        this.start ?? 0,
      );
      this.rotation.slerp(back.multiply(this.sensor), 1 - Math.exp(-22 * dt));
      return;
    }
    const held = (a: string, b: string) =>
      Number(this.keys.has(a) || this.keys.has(b));
    let turn = held("ArrowRight", "d") - held("ArrowLeft", "a");
    let tilt = held("ArrowUp", "w") - held("ArrowDown", "s");
    if (this.way === "mouse" && !this.resting) {
      const past = (value: number, free: number) =>
        (Math.sign(value) * Math.max(0, Math.abs(value) - free)) / (1 - free);
      turn += past(this.aim.x, 0.3) * 1.5;
      tilt += past(this.aim.y, 0.55) * 0.9;
      this.pitch *= Math.exp(-dt * 0.35);
    }
    this.yaw += turn * dt * 1.5;
    this.pitch = THREE.MathUtils.clamp(this.pitch + tilt * dt, -0.62, 0.62);
    this.rotation.setFromEuler(
      new THREE.Euler(this.pitch, -this.yaw, 0, "YXZ"),
    );
  }

  stop() {
    for (const stop of this.stops) stop();
  }
}
