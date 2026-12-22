import * as THREE from "three";
import { type Kind, SHADE, TINT } from "./cards";
import type { Stage } from "./stage";

// The striped wrapping paper behind a card. It pours over the picture like melted chocolate:
// every column of pixels runs at its own speed.

const shader = /* glsl */ `
uniform float uOn, uTime, uPixel;
uniform vec2 uSize;
uniform vec3 uTint, uShade;
uniform float uNight; // 1 = black chocolate behind the paper, 0 = nothing.
uniform float uLeave; // 1 = runs off at the bottom instead of pouring in from the top.
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main() {
  vec2 p = floor(gl_FragCoord.xy / uPixel);
  float column = floor(p.x / 3.0);
  float run = hash(vec2(column, 3.0)) * 0.1 + sin(column * 0.41) * 0.05 + sin(column * 0.17 + 2.0) * 0.05 + 0.1;
  float high = p.y / floor(uSize.y / uPixel);
  float order = mix(1.0 - high, high, uLeave) * 0.7 + run;
  float stripe = step(0.5, fract((p.x + p.y) / 56.0 - uTime * 0.06));
  vec3 color = mix(uTint, mix(uTint, uShade, 0.4), stripe);
  float edge = uOn * 1.05;
  if (order > edge) {
    edge = uNight * 1.05;
    if (order > edge) discard;
    color = mix(vec3(0.078, 0.035, 0.024), vec3(0.129, 0.059, 0.043), stripe);
  }
  if (order > edge - 0.07) color = order > edge - 0.05 ? vec3(0.431, 0.22, 0.133) : vec3(0.62, 0.353, 0.235);
  gl_FragColor = vec4(color, 1.0);
}`;

const rgb = (hex: string) =>
  new THREE.Vector3(
    ...[1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255),
  );

export class Paper {
  private mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;

  constructor(
    private stage: Stage,
    canvas: HTMLCanvasElement,
  ) {
    const material = new THREE.ShaderMaterial({
      vertexShader:
        "void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: shader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uOn: { value: 0 },
        uNight: { value: 0 },
        uLeave: { value: 0 },
        uTime: { value: 0 },
        uPixel: { value: 4 },
        uSize: { value: new THREE.Vector2() },
        uTint: { value: new THREE.Vector3() },
        uShade: { value: new THREE.Vector3() },
      },
    });
    this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    this.mesh.visible = false;
    stage.scene.add(this.mesh);
    stage.onStep((_, time) => {
      const { uTime, uSize, uPixel } = material.uniforms;
      uTime.value = time;
      uSize.value.set(canvas.width, canvas.height);
      uPixel.value = Math.max(3, Math.round(canvas.height / 190));
    });
  }

  async cover(kind: Kind, seconds = 0.45) {
    const { uOn, uNight, uLeave, uTint, uShade } = this.mesh.material.uniforms;
    uTint.value = rgb(TINT[kind]);
    uShade.value = rgb(SHADE[kind]);
    uOn.value = 0;
    uLeave.value = 0;
    this.mesh.visible = true;
    await this.stage.tween(seconds, (t) => (uOn.value = t * t));
    uNight.value = 0;
  }

  // The rare one comes out of the dark.
  async night(seconds = 0.45) {
    const { uOn, uNight, uLeave } = this.mesh.material.uniforms;
    uOn.value = 0;
    uLeave.value = 0;
    this.mesh.visible = true;
    await this.stage.tween(seconds, (t) => (uNight.value = t * t));
  }

  async leave(seconds = 0.35) {
    const { uOn, uNight, uLeave } = this.mesh.material.uniforms;
    uNight.value = 0;
    uLeave.value = 1;
    await this.stage.tween(seconds, (t) => (uOn.value = 1 - t));
    this.hide();
  }

  hide() {
    this.mesh.visible = false;
    this.mesh.material.uniforms.uNight.value = 0;
  }
}
