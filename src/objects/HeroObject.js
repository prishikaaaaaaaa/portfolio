import * as THREE from "three";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { PALETTE } from "../config.js";
import { PERF } from "../perf.js";

// The centerpiece hero, now a POINT CLOUD so YOUR model can be the hero that
// builds, deconstructs into particles and reforms. Placeholder samples an
// original faceted ice sphere; setSourceMesh(yourModel) swaps it in.
export class HeroObject {
  constructor() {
    this.group = new THREE.Group();
    this.group.name = "hero";
    this.group.position.y = 0.6;
    this.group.scale.setScalar(1.3); // penguin + particle shell + core, all +30%

    this.N = PERF.heroPointCount;
    this.cursor = new THREE.Vector3(999, 999, 999); // cursor point in hero-local space
    this.cursorStr = 0; // 0..1 scatter strength, spikes on cursor motion
    this._buildCore();
    this._buildPoints();
  }

  _buildCore() {
    const coreGeo = new THREE.IcosahedronGeometry(0.34, 2);
    const coreMat = new THREE.MeshBasicMaterial({ color: PALETTE.core, transparent: true });
    this.core = new THREE.Mesh(coreGeo, coreMat);
    this.coreMat = coreMat;
    this.group.add(this.core);

    this.coreLight = new THREE.PointLight(PALETTE.glow, 5, 9, 2);
    this.group.add(this.coreLight);
  }

  _buildPoints() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.N * 3), 3));
    geo.setAttribute("aDir", new THREE.BufferAttribute(new Float32Array(this.N * 3), 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(this.N), 1));
    this._geo = geo;

    // placeholder original form (faceted ice crystal); replaced by setSourceMesh
    const src = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 2));
    this._sample(src);

    this.uniforms = {
      uExplode: { value: 0 },
      uFade: { value: 1 },
      uSize: { value: 2.6 },
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(0xdce8f6) },
      uCursor: { value: new THREE.Vector3(999, 999, 999) },
      uScatter: { value: 0 },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aDir;
        attribute float aSeed;
        uniform float uExplode, uSize, uTime, uFade, uScatter;
        uniform vec3 uCursor;
        varying float vA;
        void main() {
          // staggered outward explosion for the deconstruct/reform
          float es = smoothstep(aSeed * 0.5, 0.5 + aSeed * 0.5, uExplode);
          vec3 p = position + aDir * es * (1.6 + aSeed * 2.6);
          p.y += sin(uTime * 0.6 + aSeed * 6.2831) * 0.02;

          // cursor scatter: particles near the moving cursor are pushed away,
          // then spring back as uScatter decays toward 0.
          // wider reach (more particles react) + per-particle jitter so they fly
          // out in varied directions instead of a tidy bulge.
          float cd = distance(position, uCursor);
          float infl = exp(-cd * cd * 2.0) * uScatter;
          vec3 awayDir = normalize(position - uCursor + vec3(1e-4));
          vec3 jitter = normalize(aDir + vec3(sin(aSeed * 31.0), cos(aSeed * 17.0), sin(aSeed * 23.0)) * 0.6);
          vec3 sdir = normalize(mix(awayDir, jitter, 0.45));
          // 40% further than before in on-screen distance (group is scaled 1.3x,
          // so local push = 1.4 / 1.3 of the old one)
          p += sdir * infl * (0.97 + aSeed * 0.86);

          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float tw = 0.6 + 0.4 * sin(uTime * 2.0 + aSeed * 6.2831);
          gl_PointSize = uSize * tw * (6.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
          vA = uFade * tw;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vA;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = dot(c, c);
          if (d > 0.25) discard;
          gl_FragColor = vec4(uColor, smoothstep(0.25, 0.0, d) * vA);
        }
      `,
    });

    this.points = new THREE.Points(geo, mat);
    this.group.add(this.points);
  }

  _sample(sourceMesh) {
    const sampler = new MeshSurfaceSampler(sourceMesh).build();
    const pos = this._geo.attributes.position.array;
    const dir = this._geo.attributes.aDir.array;
    const seed = this._geo.attributes.aSeed.array;
    const _p = new THREE.Vector3();

    for (let i = 0; i < this.N; i++) {
      sampler.sample(_p);
      pos[i * 3 + 0] = _p.x;
      pos[i * 3 + 1] = _p.y;
      pos[i * 3 + 2] = _p.z;
      const len = _p.length() || 1;
      dir[i * 3 + 0] = _p.x / len; // outward direction from the object center
      dir[i * 3 + 1] = _p.y / len;
      dir[i * 3 + 2] = _p.z / len;
      seed[i] = Math.random();
    }
    this._geo.attributes.position.needsUpdate = true;
    this._geo.attributes.aDir.needsUpdate = true;
    this._geo.attributes.aSeed.needsUpdate = true;
  }

  // Swap in YOUR model (a THREE.Mesh from ModelLoader). Re-samples in place.
  setSourceMesh(mesh) {
    this._sample(mesh);
  }

  // Load the solid, textured penguin and seat it at the centre, around the core
  // glow and inside the particle shell. Keeps its own materials/texture.
  loadPenguin(url) {
    const loader = new GLTFLoader();
    loader.load(
      url,
      (gltf) => {
        const root = gltf.scene;

        // center + uniform scale to a consistent hero size
        const box = new THREE.Box3().setFromObject(root);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const s = 1.85 / (Math.max(size.x, size.y, size.z) || 1);
        root.scale.setScalar(s);
        root.position.set(-center.x * s, -center.y * s, -center.z * s);

        // collect materials so we can fade the penguin with the hero
        this.penguinMats = [];
        root.traverse((o) => {
          if (o.isMesh && o.material) {
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            for (const m of mats) {
              m.transparent = true;
              m.envMapIntensity = 0.8;
              this.penguinMats.push(m);
            }
          }
        });

        this.penguin = root;
        this.group.add(root);
      },
      undefined,
      (err) => console.warn("Penguin model failed to load:", err)
    );
  }

  update(progress, elapsed) {
    const S = THREE.MathUtils.smoothstep;

    // deconstruct/reform window (up 0.12→0.26, hold, down 0.30→0.44)
    let explode = 0;
    if (progress > 0.12) {
      const up = S(progress, 0.12, 0.26);
      const down = 1 - S(progress, 0.30, 0.44);
      explode = Math.max(0, Math.min(up, down));
    }
    // fade the hero out once the camera flies past into the passage
    const fade = 1 - S(progress, 0.46, 0.55);

    this.uniforms.uExplode.value = explode;
    this.uniforms.uFade.value = fade;
    this.uniforms.uTime.value = elapsed;
    this.uniforms.uCursor.value.copy(this.cursor);
    this.uniforms.uScatter.value = this.cursorStr;

    // core brightens as the form opens, fades with the hero
    this.coreMat.opacity = fade;
    this.core.scale.setScalar(0.9 + explode * 0.5 + Math.sin(elapsed * 1.6) * 0.03);
    this.coreLight.intensity = (4 + explode * 9) * fade;

    // penguin: static, straight, facing forward (yaw 0); fades out with the hero.
    if (this.penguin) {
      this.penguin.visible = fade > 0.01;
      for (const m of this.penguinMats) m.opacity = fade;
      this.penguin.rotation.set(0, 0, 0);
    }
    // particle shell/core stay put (no auto-spin) so the penguin yaw reads cleanly
  }
}
