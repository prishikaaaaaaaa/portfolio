import * as THREE from "three";
import { PERF } from "../perf.js";

// Yellow glowing fireflies along the whole camera path: a denser cloud around
// the island, then a loose swarm out over the water to the finale. Each one
// drifts on its own slow loop and blinks softly; drawn as additive glowing
// points so bloom picks them up.
export class Fireflies {
  constructor() {
    const N = PERF.tier === "low" ? 110 : PERF.tier === "mid" ? 170 : 240;
    const nearIsland = Math.round(N * 0.35);
    const pos = new Float32Array(N * 3);
    const seed = new Float32Array(N);
    const near = new Float32Array(N); // 1 = island cloud, 0 = path swarm
    for (let i = 0; i < N; i++) {
      if (i < nearIsland) {
        // around the island (it's ~5.5 wide, centred on the origin)
        const a = Math.random() * Math.PI * 2, r = 2.2 + Math.random() * 3.8;
        pos[i * 3 + 0] = Math.cos(a) * r;
        pos[i * 3 + 1] = 0.45 + Math.random() * 2.8;
        pos[i * 3 + 2] = Math.sin(a) * r * 0.8;
        near[i] = 1;
      } else {
        pos[i * 3 + 0] = (Math.random() - 0.5) * 9;
        pos[i * 3 + 1] = 0.15 + Math.random() * 2.6; // above the water
        pos[i * 3 + 2] = 2 - Math.random() * 24; // out over the water past the finale
      }
      seed[i] = Math.random();
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    geo.setAttribute("aNear", new THREE.BufferAttribute(near, 1));

    this.uniforms = {
      uTime: { value: 0 },
      uVis: { value: 0 },
      uPathVis: { value: 0 },
      uColor: { value: new THREE.Color(0xffd23f) }, // warm firefly yellow
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aSeed;
        attribute float aNear;
        uniform float uTime, uPathVis;
        varying float vA;
        void main() {
          float t = uTime * (0.25 + aSeed * 0.25) + aSeed * 40.0;
          vec3 p = position + vec3(sin(t) * 0.6, sin(t * 1.3 + 1.7) * 0.35, cos(t * 0.8) * 0.6);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          // slow soft blink, each on its own rhythm
          float blink = smoothstep(-0.3, 1.0, sin(uTime * (0.8 + aSeed) + aSeed * 30.0));
          // on the landing only the island's own cloud shows; the swarm out
          // over the water joins once the camera leaves the island
          vA = (0.25 + 0.75 * blink) * mix(uPathVis, 1.0, aNear);
          gl_PointSize = (24.0 + aSeed * 16.0) * (0.6 + 0.4 * blink) * (4.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        uniform float uVis;
        varying float vA;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = length(c);
          if (d > 0.5) discard;
          // bright core + soft halo
          float a = smoothstep(0.5, 0.0, d);
          a = a * a * 0.7 + smoothstep(0.14, 0.0, d);
          gl_FragColor = vec4(uColor * (1.0 + smoothstep(0.12, 0.0, d)), a * vA * uVis);
        }
      `,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.points);
  }

  // visible all the way through (landing included); they fade out only as the
  // finale disperses into the loop's white blink
  update(elapsed, landingVis, finaleFade) {
    this.uniforms.uTime.value = elapsed;
    this.uniforms.uVis.value = 1 - finaleFade;
    this.uniforms.uPathVis.value = 1 - landingVis;
    this.group.visible = this.uniforms.uVis.value > 0.001;
  }
}
