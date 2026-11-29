import * as THREE from "three";
import { PERF } from "../perf.js";

// Far-off glowing bubbles, like sky lanterns: hundreds of small warm orbs
// spread evenly all the way round the passage + threshold, near the horizon
// and up into the sky. Farther = smaller (true perspective). Each drifts
// slowly upward with a gentle sway, fading in low and out high, so the sky
// is always quietly rising.
export class Lanterns {
  constructor() {
    const N = PERF.tier === "low" ? 180 : PERF.tier === "mid" ? 280 : 385;
    const C = new THREE.Vector3(0, 0, -4.2); // middle of the explore zone
    const pos = new Float32Array(N * 3);
    const aux = new Float32Array(N * 4); // size, seed, rise speed, sway
    for (let i = 0; i < N; i++) {
      // evenly round all four sides; mostly far, a few a little closer
      const az = (i / N) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
      const dist = 12 + 46 * Math.pow(Math.random(), 0.8);
      const el = THREE.MathUtils.degToRad(-1 + Math.pow(Math.random(), 1.3) * 30);
      pos[i * 3 + 0] = C.x + Math.cos(az) * dist;
      pos[i * 3 + 1] = Math.max(0.2, Math.tan(el) * dist);
      pos[i * 3 + 2] = C.z + Math.sin(az) * dist;
      aux[i * 4 + 0] = 0.35 + Math.random() * 0.75;     // world size
      aux[i * 4 + 1] = Math.random();                   // seed
      aux[i * 4 + 2] = 0.006 + Math.random() * 0.01;    // rise speed (cycles/s)
      aux[i * 4 + 3] = 0.4 + Math.random() * 0.8;       // sway amount
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aAux", new THREE.BufferAttribute(aux, 4));

    this.uniforms = {
      uMaxSize: { value: 48 }, // px cap (shrunk for the river reflection pass)
      uNear: { value: 0 },     // hide lanterns nearer than this (river reflection pass only)
      uTime: { value: 0 },
      uVis: { value: 0 },
      uScale: { value: 500 },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec4 aAux;
        uniform float uTime, uScale, uMaxSize, uNear;
        varying float vA;
        void main() {
          float seed = aAux.y;
          // slow rise, looping: fade in low, out high
          float rise = fract(seed * 7.0 + uTime * aAux.z);
          vec3 p = position;
          p.y += rise * 7.0 - 2.0;
          p.x += sin(uTime * 0.21 + seed * 40.0) * aAux.w;
          p.z += cos(uTime * 0.17 + seed * 30.0) * aAux.w;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float depth = -mv.z;
          gl_PointSize = depth < uNear ? 0.0 : clamp(aAux.x * uScale / depth, 1.5, uMaxSize); // uNear: mirror pass skips close ones
          gl_Position = projectionMatrix * mv;
          float flicker = 0.85 + 0.15 * sin(uTime * (1.2 + seed * 2.0) + seed * 20.0);
          // farther ones dimmer (atmosphere)
          float far = 1.0 - smoothstep(20.0, 70.0, depth) * 0.55;
          vA = sin(rise * 3.14159) * flicker * far;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform float uVis;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5) * 2.0;
          if (d > 1.0) discard;
          // a tiny lantern-bubble: warm glowing body lit from inside, with a
          // soft brighter rim
          float rim = smoothstep(0.6, 0.9, d) * (1.0 - smoothstep(0.9, 1.0, d));
          float body = 0.85 * (1.0 - d * d);
          vec3 col = mix(vec3(1.0, 0.84, 0.58), vec3(1.0, 0.56, 0.22), d);
          float a = min(1.0, (body + rim * 0.7) * 1.3) * vA * uVis;
          gl_FragColor = vec4(col * a, a);
        }
      `,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.points);
    this._size = new THREE.Vector2();
  }

  update(progress, elapsed, camera, renderer) {
    // passage + threshold only: gone before the river scene (fireflies only there)
    const vis = THREE.MathUtils.smoothstep(progress, 0.46, 0.54) * (1 - THREE.MathUtils.smoothstep(progress, 0.80, 0.822));
    this.uniforms.uVis.value = vis;
    this.group.visible = vis > 0.001;
    if (!this.group.visible) return;
    this.uniforms.uTime.value = elapsed;
    renderer.getDrawingBufferSize(this._size);
    this.uniforms.uScale.value = this._size.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
  }
}
