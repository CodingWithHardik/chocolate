import * as THREE from "three";

// One canvas for the whole site. The front page, the hunt and the reveal all draw into it.

type Step = (dt: number, time: number) => void;

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(58, 1, 0.05, 90);
  readonly held = new THREE.Group(); // Things that stay in front of the player's eyes.
  private renderer: THREE.WebGLRenderer;
  private steps = new Set<Step>();
  private frame = 0;
  private before = performance.now();
  private resize = new ResizeObserver(() => this.fit());
  time = 0;
  freeze = 0; // Seconds the picture stands still, so that a hit is felt.

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: "high-performance",
    });
    // The colours in the shaders are the exact colours of the pixel art.
    this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    THREE.ColorManagement.enabled = false;
    this.camera.add(this.held);
    this.scene.add(this.camera);
    this.resize.observe(canvas);
    this.fit();
    this.loop();
  }

  private fit() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    if (!w || !h) return;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w > h ? 50 : 64;
    this.camera.updateProjectionMatrix();
  }

  get portrait() {
    return this.camera.aspect < 1;
  }

  // How wide and high the picture is at this distance.
  size(distance: number) {
    const high = 2 * distance * Math.tan((this.camera.fov * Math.PI) / 360);
    return { high, wide: high * this.camera.aspect };
  }

  ray(aim: THREE.Vector2) {
    const caster = new THREE.Raycaster();
    caster.setFromCamera(aim, this.camera);
    return caster.ray;
  }

  onStep(step: Step) {
    this.steps.add(step);
    return () => this.steps.delete(step);
  }

  draw() {
    this.renderer.render(this.scene, this.camera);
  }

  private loop = () => {
    this.frame = requestAnimationFrame(this.loop);
    const now = performance.now();
    this.advance(Math.min((now - this.before) / 1000, 0.05));
    this.before = now;
    this.draw();
  };

  advance(seconds: number) {
    this.freeze -= seconds;
    const dt = this.freeze > 0 ? 0 : seconds;
    this.time += dt;
    for (const step of this.steps) step(dt, this.time);
  }

  // Runs for a while and hands out 0 to 1. Used for every scripted movement.
  tween(seconds: number, run: (t: number) => void) {
    return new Promise<void>((done) => {
      let t = 0;
      const stop = this.onStep((dt) => {
        t = Math.min(1, t + dt / seconds);
        run(t);
        if (t < 1) return;
        stop();
        done();
      });
    });
  }

  wait(seconds: number) {
    return this.tween(seconds, () => {});
  }

  // The camera picture (if there is one) with the cubes on top, inside the card frame.
  async photo(video: HTMLVideoElement | null, mirrored: boolean) {
    this.draw();
    const { width, height } = this.canvas;
    const edge = Math.round(Math.min(width, height) * 0.05);
    const picture = document.createElement("canvas");
    picture.width = width + edge * 2;
    picture.height = height + edge * 2;
    const c = picture.getContext("2d")!;
    c.fillStyle = "#000";
    c.fillRect(0, 0, picture.width, picture.height);
    c.fillStyle = "#663931";
    c.fillRect(
      edge * 0.4,
      edge * 0.4,
      picture.width - edge * 0.8,
      picture.height - edge * 0.8,
    );
    c.fillStyle = "#b88356";
    c.fillRect(
      edge * 0.8,
      edge * 0.8,
      picture.width - edge * 1.6,
      picture.height - edge * 1.6,
    );
    if (video?.videoWidth) {
      const scale = Math.max(
        width / video.videoWidth,
        height / video.videoHeight,
      );
      const w = width / scale;
      const h = height / scale;
      c.save();
      if (mirrored) {
        c.translate(picture.width, 0);
        c.scale(-1, 1);
      }
      c.drawImage(
        video,
        (video.videoWidth - w) / 2,
        (video.videoHeight - h) / 2,
        w,
        h,
        edge,
        edge,
        width,
        height,
      );
      c.restore();
    }
    c.drawImage(this.canvas, edge, edge);
    return new Promise<Blob | null>((done) =>
      picture.toBlob(done, "image/png"),
    );
  }

  stop() {
    cancelAnimationFrame(this.frame);
    this.resize.disconnect();
    this.steps.clear();
    this.renderer.dispose();
  }
}
