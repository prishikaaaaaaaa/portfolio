import * as THREE from "three";
import { PERF } from "../perf.js";

// A minimal starfield: a dome of small, softly twinkling stars that travels
// with the camera (so it reads as infinitely far away). Only above the
// horizon; a few stars are faintly warm or blue for depth.
export class Stars {
  constructor() {
    const N = PERF.tier === "low" ? 700 : PERF.tier === "mid" ? 1100 : 1600;
    const R = 160;
    const pos = new Float32Array(N * 3);
    const col = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    const c = new THREE.Color();
    for (let i = 0; i < N; i++) {
      // uniform over the upper dome, a touch denser toward the horizon
      const u = Math.random();
      const el = Math.asin(0.02 + 0.98 * Math.pow(u, 1.4)); // elevation
      const az = Math.random() * Math.PI * 2;
      pos[i * 3 + 0] = Math.cos(el) * Math.sin(az) * R;
      pos[i * 3 + 1] = Math.sin(el) * R;
      pos[i * 3 + 2] = Math.cos(el) * Math.cos(az) * R;
      const r = Math.random();
      c.set(r < 0.12 ? 0xffe2b8 : r < 0.3 ? 0xbcd2ff : 0xffffff);
      col.set([c.r, c.g, c.b], i * 3);
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));

    this.uniforms = { uTime: { value: 0 }, uPR: { value: Math.min(window.devicePixelRatio, 2) } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        uniform float uTime, uPR;
        varying vec3 vCol;
        varying float vA;
        void main() {
          vCol = color;
          // most stars tiny; a few brighter ones
          float big = step(0.93, aSeed);
          float tw = 0.7 + 0.3 * sin(uTime * (0.6 + aSeed * 1.8) + aSeed * 50.0);
          vA = (0.35 + 0.65 * aSeed) * tw;
          gl_PointSize = (1.0 + aSeed * 1.2 + big * 1.6) * uPR;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          if (d > 0.5) discard;
          gl_FragColor = vec4(vCol, smoothstep(0.5, 0.1, d) * vA);
        }
      `,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = -1; // behind everything else
    this.group = new THREE.Group();
    this.group.add(this.points);
  }

  update(camera, elapsed) {
    this.uniforms.uTime.value = elapsed;
    this.group.position.copy(camera.position);
  }
}
