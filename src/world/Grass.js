import * as THREE from "three";
import { PERF } from "../perf.js";
import { GROUND_GLSL } from "./Terrain.js";

// A meadow of grass blades over the passage, threshold and Spirit ground:
// tens of thousands of instanced blades, each sitting on the uneven ground
// (same height function as the terrain), swaying in a slow night breeze.
// Moonlit green toward the tips; under the glowing content bubbles the grass
// picks up a warm pool of their light.
export class Grass {
  constructor() {
    const N = PERF.mobile ? 11000 : PERF.tier === "low" ? 16000 : PERF.tier === "mid" ? 34000 : 56000;

    // one blade: a tapered strip in 3 segments (local x across, y up 0..1)
    const seg = 3;
    const pos = [], tAttr = [], idx = [];
    for (let i = 0; i <= seg; i++) {
      const t = i / seg;
      const w = 0.5 * (1 - t * 0.92);
      pos.push(-w, t, 0, w, t, 0);
      tAttr.push(t, t);
      if (i < seg) {
        const a = i * 2;
        idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geo = new THREE.InstancedBufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("aT", new THREE.Float32BufferAttribute(tAttr, 1));
    geo.setIndex(idx);

    // per blade: x, z, facing angle | height, width, phase
    const off = new Float32Array(N * 3);
    const shp = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      off[i * 3 + 0] = (Math.random() - 0.5) * 34;          // x: −17 … 17
      off[i * 3 + 1] = 6 - Math.random() * 34;              // z: 6 … −28
      off[i * 3 + 2] = Math.random() * Math.PI * 2;
      const tall = Math.random();
      shp[i * 3 + 0] = 0.12 + tall * tall * 0.3;            // height (mostly short, some taller tufts)
      shp[i * 3 + 1] = 0.035 + Math.random() * 0.03;       // width
      shp[i * 3 + 2] = Math.random() * 6.283;               // sway phase
    }
    geo.setAttribute("aOff", new THREE.InstancedBufferAttribute(off, 3));
    geo.setAttribute("aShape", new THREE.InstancedBufferAttribute(shp, 3));
    geo.instanceCount = N;

    this.uniforms = THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uBase: { value: new THREE.Color(0x050d09) },
        uTip: { value: new THREE.Color(0x2f4c3c) }, // moonlit, cool night green
        uWarm: { value: new THREE.Color(0xffb866) },
        uGlowPos: { value: Array.from({ length: 8 }, () => new THREE.Vector3(0, -100, 0)) },
        uGlowAmt: { value: 1 },
      },
    ]);

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      fog: true,
      side: THREE.DoubleSide,
      vertexShader:
        GROUND_GLSL +
        /* glsl */ `
        attribute float aT;
        attribute vec3 aOff;
        attribute vec3 aShape;
        uniform float uTime;
        uniform vec3 uBase, uTip, uWarm;
        uniform vec3 uGlowPos[8];
        uniform float uGlowAmt;
        varying vec3 vCol;
        #include <fog_pars_vertex>
        void main() {
          vec2 xz = aOff.xy;
          float ground = groundH(xz);
          float hgt = aShape.x, wid = aShape.y;
          // blade in local space, turned to its own facing
          vec3 p = vec3(position.x * wid, aT * hgt, 0.0);
          float c = cos(aOff.z), s = sin(aOff.z);
          p = vec3(p.x * c, p.y, p.x * s);
          // breeze: a slow rolling wave across the meadow + each blade's own flutter
          float wave = sin(uTime * 0.9 + xz.x * 0.35 + xz.y * 0.22);
          float flutter = sin(uTime * 2.3 + aShape.z) * 0.35;
          float bend = (0.55 * wave + flutter) * 0.22 * aT * aT * hgt / 0.4;
          p.x += bend;
          p.z += bend * 0.4;
          p.y -= abs(bend) * 0.25 * aT;
          vec3 world = vec3(xz.x, ground, xz.y) + p;

          // colour: dark at the root, moonlit toward the tip, patchy
          float gpatch = groundPatch(xz);
          vec3 col = mix(uBase, uTip, pow(aT, 1.2)) * mix(0.6, 1.2, gpatch);
          // warm light pooling under the glowing content bubbles
          float g = 0.0;
          for (int i = 0; i < 8; i++) {
            vec3 d = world - uGlowPos[i];
            g += exp(-dot(d, d) / 5.0);
          }
          col += uWarm * min(g, 1.4) * 0.2 * uGlowAmt * (0.35 + 0.65 * aT);
          vCol = col;

          vec4 mvPosition = modelViewMatrix * vec4(world, 1.0);
          gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 vCol;
        #include <fog_pars_fragment>
        void main() {
          gl_FragColor = vec4(vCol, 1.0);
          #include <fog_fragment>
        }`,
    });

    this.mesh = new THREE.Mesh(geo, mat);
    this.mesh.frustumCulled = false;
    this.group = new THREE.Group();
    this.group.add(this.mesh);
  }

  // bubbles: Dreamscape.bubbles (their meshes light the grass)
  update(elapsed, bubbles, glowAmt) {
    this.uniforms.uTime.value = elapsed;
    this.uniforms.uGlowAmt.value = glowAmt;
    if (bubbles) {
      bubbles.forEach((b, i) => {
        if (i < 8) this.uniforms.uGlowPos.value[i].copy(b.mesh.position);
      });
    }
  }
}
