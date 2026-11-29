import * as THREE from "three";
import { MeshSurfaceSampler } from "three/examples/jsm/math/MeshSurfaceSampler.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";
import { Mountains } from "./Mountains.js";
import { makeGlowGlass } from "../world/glowGlass.js";
import { PALETTE } from "../config.js";
import { PERF } from "../perf.js";

// The final centerpiece: the big ghost creature itself (same warm translucent
// glow as on the island) standing on a mossy pedestal. For the finale it
// dissolves into a cloud of warm firefly-like points that then disperse.
// Until the model loads, an ORIGINAL abstract torus-knot point form stands in.
// the river surface, in the mascot group's own space (group sits at y 0.2, so
// this is world y = 0, the same height as the landing's water)
const WATER = -0.2;
// where the four small ghosts sit: on the two grassy islands either side
const GHOST_SPOTS = [
  { x: -1.95, z: -0.95, k: 0.42 },
  { x: -3.05, z: -1.75, k: 0.44 },
  { x: 1.95, z: -0.95, k: 0.56 },
  { x: 3.05, z: -1.75, k: 0.33 },
];
const REFLECT_RES = 0.5; // the river mirror renders at half the screen resolution

export class Mascot {
  constructor() {
    this.group = new THREE.Group();
    this.group.position.set(0, 0.2, -19);
    // the creature mesh + its point cloud share one holder (same sway)
    this.holder = new THREE.Group();
    this.group.add(this.holder);
    this.creatureMats = [];
    this.sideGhosts = []; // { wrap, baseY, phase }
    this._buildRiver();
    this._buildPedestal();
    this._buildPoints();
    this._buildFireflies();
    // big mountain ranges far behind the river
    this.mountains = new Mountains();
    this.mountains.group.position.set(0, WATER, 0);
    this.group.add(this.mountains.group);
    this.islets = []; // little grassy islands in the river (loaded on approach)
  }

  // Load the real creature model and stand it on the pedestal, normalised the
  // same way as the sampled point cloud so the points dissolve off its surface.
  loadCreature(url) {
    new GLTFLoader().load(url, (gltf) => {
      const root = gltf.scene;
      root.traverse((o) => {
        if (!o.isMesh) return;
        const mat = makeGlowGlass({
          map: o.material.map || null,
          eyes: true,
          opacity: 0,
          inner: 0.85,
          rim: 2.8,
        });
        o.material = mat;
        o.renderOrder = 2;
        this.creatureMats.push(mat);
      });
      const box = new THREE.Box3().setFromObject(root);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const s = 1.4 / (Math.max(size.x, size.y, size.z) || 1);
      root.position.sub(center);
      const wrap = new THREE.Group();
      wrap.add(root);
      wrap.scale.setScalar(s);
      // centred on the waterline: only its upper half shows above the river
      wrap.position.y = WATER;
      this.creature = wrap;
      this.holder.add(wrap);

      // two smaller ghosts on each side, sitting up on the grassy islands
      // either side of the river (seated once the islands have loaded), turned
      // a little toward the middle
      const half = (size.y * s) / 2;
      GHOST_SPOTS.forEach((d, k) => {
        const side = Math.sign(d.x);
        const g = new THREE.Group();
        g.add(root.clone(true)); // shares the glow materials, so they fade together
        g.scale.setScalar(s * d.k);
        g.position.set(d.x, WATER, d.z);
        g.rotation.y = -side * (Math.abs(d.z) < 1.2 ? 0.4 : 0.6);
        g.visible = false;
        this.group.add(g);
        this.sideGhosts.push({ wrap: g, baseY: WATER, half: half * d.k, phase: k * 1.7 + 0.5, seated: false });
      });
      this._seatGhosts();
    });
  }

  _buildPedestal() {
    // no pedestal any more: a soft glowing ripple where the ghost meets the water
    this.ringMat = new THREE.MeshBasicMaterial({ color: PALETTE.glow, transparent: true, opacity: 0, depthWrite: false });
    this.ring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.012, 8, 90), this.ringMat);
    this.ring.rotation.x = Math.PI / 2;
    this.ring.position.y = WATER + 0.01;
    this.group.add(this.ring);

    // warm light from the creature pooling on the pedestal and around it
    this.light = new THREE.PointLight(0xffb066, 0, 6, 2);
    this.light.position.set(0, 0.1, 0.4);
    this.group.add(this.light);
  }

  // the river: the same dim teal mirror as the landing's water, faded into the
  // night with distance (the fade colour follows the scene fog, see setHorizon)
  _buildRiver() {
    this.river = new THREE.Group();
    const water = new Reflector(new THREE.PlaneGeometry(80, 80), {
      clipBias: 0.003,
      textureWidth: Math.round(window.innerWidth * REFLECT_RES),
      textureHeight: Math.round(window.innerHeight * REFLECT_RES),
      color: 0x6f9e92,
    });
    water.material.fragmentShader = water.material.fragmentShader.replace(
      "gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );",
      "gl_FragColor = vec4( base.rgb * color * 0.62, 1.0 );"
    );
    water.rotation.x = -Math.PI / 2;
    water.position.y = WATER;
    this.river.add(water);
    // only the ghosts and the few fireflies reflect (like the landing); the
    // sky pebbles and point-sprite stars stay out of the mirror
    this._noReflect = [];
    const render = water.onBeforeRender;
    // reflection-only stand-ins: each glowing pebble mirrors as a small warm
    // glint (like the fireflies on the landing) instead of a big glass blob
    this.reflectProxies = new THREE.Group();
    this.reflectProxies.visible = false;
    this._proxyFor = []; // { mesh, sprite }
    this._pointScales = []; // point-sprite size uniforms to shrink for the mirror
    this._mirrorOverrides = []; // [uniform, value] pairs set only while the mirror renders
    const _wp = new THREE.Vector3(), _ws = new THREE.Vector3();
    water.onBeforeRender = (...args) => {
      const was = this._noReflect.map((o) => o.visible);
      let n = 0;
      for (const { mesh, sprite } of this._proxyFor) {
        const on = mesh.visible && this._proxySource.visible;
        sprite.visible = on;
        if (!on) continue;
        mesh.getWorldPosition(_wp);
        mesh.getWorldScale(_ws);
        sprite.position.copy(_wp);
        sprite.scale.setScalar(Math.max(_ws.x, _ws.y) * 1.1);
        n++;
      }
      this._noReflect.forEach((o) => (o.visible = false));
      const ptsWas = this.points.visible;
      this.points.visible = false; // the scattering points would mirror as big blurry blobs
      this.reflectProxies.visible = n > 0;
      // point sprites size in screen pixels: shrink them to the mirror's
      // resolution so they reflect at their true size (not as big blobs)
      const sizes = this._pointScales.map((u) => u.value);
      this._pointScales.forEach((u) => (u.value *= REFLECT_RES));
      const ov = this._mirrorOverrides.map(([u]) => u.value);
      this._mirrorOverrides.forEach(([u, v]) => (u.value = v));
      render.apply(water, args);
      this._mirrorOverrides.forEach(([u], i) => (u.value = ov[i]));
      this._pointScales.forEach((u, i) => (u.value = sizes[i]));
      this.reflectProxies.visible = false;
      this.points.visible = ptsWas;
      this._noReflect.forEach((o, i) => (o.visible = was[i]));
    };

    this.fadeMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uInner: { value: 3.6 },
        uOuter: { value: 13 },
        uCenter: { value: new THREE.Vector2(0, -19) },
        uColor: { value: new THREE.Color(0x050a16) },
      },
      vertexShader: /* glsl */ `
        varying vec2 vXZ;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vXZ = w.xz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uInner, uOuter;
        uniform vec2 uCenter;
        uniform vec3 uColor;
        varying vec2 vXZ;
        void main() {
          vec2 d = vXZ - uCenter;
          d = vec2(d.x * 0.8, d.y < 0.0 ? d.y * 1.6 : d.y);
          float a = smoothstep(uInner, uOuter, length(d));
          gl_FragColor = vec4(uColor, a);
          #include <colorspace_fragment>
        }`,
    });
    const fade = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), this.fadeMat);
    fade.rotation.x = -Math.PI / 2;
    fade.position.y = WATER + 0.002;
    this.river.add(fade);
    this.group.add(this.river);
  }

  hideFromReflection(objs) {
    this._noReflect = objs.filter(Boolean);
  }

  // point-sprite layers (e.g. the sky lanterns) that should reflect too:
  // pass their screen-scale uniform so the mirror pass can resize them
  reflectPoints(scaleUniform) {
    if (scaleUniform) this._pointScales.push(scaleUniform);
  }

  // set a uniform to `value` only while the river reflection renders
  whileReflecting(uniform, value) {
    if (uniform) this._mirrorOverrides.push([uniform, value]);
  }

  // give every glowing mesh in `group` (the passage pebbles) a small glint
  // stand-in that only shows in the river's reflection
  reflectAsGlints(group) {
    this._proxySource = group;
    const mat = new THREE.SpriteMaterial({
      map: this._glowTex, color: 0xffc785, transparent: true, opacity: 0.75,
      depthWrite: false, blending: THREE.AdditiveBlending,
    });
    group.traverse((o) => {
      if (!o.isMesh) return;
      const sprite = new THREE.Sprite(mat);
      this.reflectProxies.add(sprite);
      this._proxyFor.push({ mesh: o, sprite });
    });
  }

  // match the water's far fade to the sky/fog so there's no seam at the horizon
  setHorizon(color) {
    this.fadeMat.uniforms.uColor.value.copy(color);
  }

  // a few glowing fireflies roaming ABOVE the water, like on the landing page
  // (a bright core inside a soft warm halo), never dipping below the surface
  _buildFireflies() {
    const c = document.createElement("canvas");
    c.width = c.height = 64;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.25, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    x.fillStyle = g;
    x.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);
    this._glowTex = tex;
    const sprite = (color, size) => {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: tex, color, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      sp.scale.setScalar(size);
      return sp;
    };
    this.flies = new THREE.Group();
    this.flyList = [];
    // spread over the WHOLE frame: a few low over the water near the ghosts,
    // the rest scattered edge to edge and up the sky at different depths.
    // Each one's sideways/upward range grows with its distance from the camera
    // (camera sits ~4 units in front of the ghosts), so far ones reach the
    // screen edges and the top of the sky. Farther = smaller.
    const COUNT = 44;
    for (let i = 0; i < COUNT; i++) {
      const low = i < 10;
      const far = low ? Math.random() * 0.3 : Math.random();
      const cz = low ? -0.3 - Math.random() * 2 : -0.5 - far * 9;
      const dist = 4.1 - cz; // distance ahead of the camera
      const halfW = dist * 0.78; // wide screens included
      const f = new THREE.Group();
      const halo = sprite(0xffd23f, 0.26 * (1 - far * 0.35));
      const core = sprite(0xfffbe0, 0.06 * (1 - far * 0.3));
      f.add(halo, core);
      this.flies.add(f);
      this.flyList.push({
        f, halo, core,
        cx: (Math.random() * 2 - 1) * halfW,
        cz,
        y0: low ? 0.45 + Math.random() * 0.5 : 0.8 + Math.random() * dist * 0.75,
        p: Array.from({ length: 5 }, () => Math.random() * Math.PI * 2),
        speed: 0.45 + Math.random() * 0.5,
      });
    }
    this.flies.renderOrder = 3;
    this.group.add(this.flies);
  }

  // little grassy islands dotted in the river around the ghosts: small copies
  // of the landing's mossy island (already in the browser's cache by now)
  _loadIslets() {
    if (this._isletsLoading) return;
    this._isletsLoading = true;
    new GLTFLoader().load("models/island.glb", (gltf) => {
      const src = gltf.scene;
      const box = new THREE.Box3().setFromObject(src);
      const size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
      src.position.sub(c);
      const mats = new Set();
      src.traverse((o) => {
        if (!o.isMesh) return;
        const list = Array.isArray(o.material) ? o.material : [o.material];
        list.forEach((m) => {
          m.transparent = true; m.userData.base = m.opacity;
          m.fog = false; // close by, but the haze would swallow them
          // a soft green moss glow so they read as grassy islands in the dark
          if (m.emissive) { m.emissive.set(0x1f5a34); m.emissiveIntensity = 0.55; }
          mats.add(m);
        });
      });
      this._isletMats = [...mats];
      // [x, z, width, turn, host] in this group's space: just the two islands
      // either side, each carrying two of the small ghosts
      // (the camera sits ~4 in front of the ghosts, so these stay within its view)
      const spots = [
        [-2.55, -1.4, 2.7, 0.4, true], [2.55, -1.4, 2.7, 3.6, true],
        // two low grassy banks right in front, in the bottom corners of the
        // view (the camera is only ~0.12 above the water, so they're kept flat:
        // [.., top height above the water])
        [-1.0, 3.4, 0.85, 2.2, false, 0.05], [1.02, 3.35, 1.05, 5.0, false, 0.08],
      ];
      for (const [x, z, w, turn, host, top] of spots) {
        const holder = new THREE.Group();
        holder.add(src.clone(true));
        const s = w / Math.max(size.x, size.z);
        // flattened when a top height is given, so it stays below the eye line
        const sy = top ? Math.min(1, top / (size.y * s * 0.78)) : 1;
        holder.scale.set(s, s * sy, s);
        holder.rotation.y = turn;
        // sitting low in the water: only the mossy top shows above the surface
        holder.position.set(x, WATER + size.y * s * sy * 0.28, z);
        this.group.add(holder);
        // the ghosts' islands stay still so the ghosts stay put on them
        this.islets.push({ holder, baseY: holder.position.y, phase: x * 1.3, amp: host || top ? 0 : 0.015, host, w, front: !!top });
      }
      this._seatGhosts();
      for (const it of this.islets) this._plantFlora(it, it.host ? 24 : 4, it.host ? 16 : 6, it.front ? 0.4 : 1);
    });
  }

  // drop a ray straight down onto the given islands; the grass height there
  _groundAt(x, z, targets) {
    this._ray = this._ray || new THREE.Raycaster();
    const o = this.group.localToWorld(new THREE.Vector3(x, 6, z));
    this._ray.set(o, new THREE.Vector3(0, -1, 0));
    const hit = this._ray.intersectObjects(targets, true)[0];
    return hit ? this.group.worldToLocal(hit.point.clone()).y : null;
  }

  // sit each small ghost on its island's grass (needs both loaded)
  _seatGhosts() {
    const hosts = this.islets.filter((it) => it.host).map((it) => it.holder);
    if (!hosts.length || !this.sideGhosts.length) return;
    this.group.updateWorldMatrix(true, true);
    for (const g of this.sideGhosts) {
      if (g.seated) continue;
      const { x, z } = g.wrap.position;
      let y = this._groundAt(x, z, hosts);
      if (y === null) {
        // off the mesh's top: use the highest grass nearby
        for (const [dx, dz] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2], [0.4, 0], [-0.4, 0]]) {
          const t = this._groundAt(x + dx, z + dz, hosts);
          if (t !== null) { y = t; break; }
        }
      }
      if (y === null) y = WATER + 0.1;
      // settled a little into the grass so it looks sat down, not balanced
      g.baseY = y + g.half * 0.82;
      g.wrap.position.y = g.baseY;
      g.seated = true;
    }
  }

  // glowing flowers (soft coloured blooms on thin stems) and glowing leaf
  // tufts scattered over an island's grass, kept clear of the ghosts
  _plantFlora(it, flowers, tufts, k = 1) {
    if (!this._flora) {
      this._flora = new THREE.Group();
      this.group.add(this._flora);
      this._floraMats = [];
      const leaf = new THREE.Shape();
      leaf.moveTo(0, 0);
      leaf.quadraticCurveTo(0.03, 0.04, 0, 0.1);
      leaf.quadraticCurveTo(-0.03, 0.04, 0, 0);
      this._leafGeo = new THREE.ShapeGeometry(leaf, 6);
      const glow = (color, base) => {
        const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false });
        this._floraMats.push({ m, base });
        return m;
      };
      const sp = (color, base) => {
        const m = new THREE.SpriteMaterial({ map: this._glowTex, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
        this._floraMats.push({ m, base });
        return m;
      };
      this._leafMats = [glow(0x5dff9a, 0.55), glow(0x9cffc6, 0.45), glow(0x46e0a0, 0.5)];
      this._stemMat = glow(0x5fd08a, 0.5);
      this._stemGeo = new THREE.CylinderGeometry(0.0035, 0.005, 1, 4);
      // bloom colours: pink, violet, sky blue, warm gold
      this._bloomMats = [0xff8fd0, 0xc59bff, 0x8fe3ff, 0xffd27a].map((c) => ({
        halo: sp(c, 0.9), petal: sp(c, 1), core: sp(0xfff6e8, 1),
      }));
    }
    const targets = [it.holder];
    this.group.updateWorldMatrix(true, true);
    const R = it.w * 0.42;
    const cx = it.holder.position.x, cz = it.holder.position.z;
    // keep every bloom out of the ghosts' outline as seen from the settled
    // camera (≈ 3.7 in front of the centre ghost): nothing glowing behind
    // (or in front of) a ghost's see-through body
    const CAM_Z = 3.7;
    const clearOfGhosts = (x, z) => GHOST_SPOTS.every((g) => {
      const t = (CAM_Z - z) / (CAM_Z - g.z); // how much farther than the ghost
      const lineX = g.x * t; // the camera→ghost line, carried to this depth
      const halfW = 0.7 * g.k * 1.25 * t; // ghost half-width (+ a margin), same depth
      return Math.abs(x - lineX) > halfW + 0.06 && Math.hypot(x - g.x, z - g.z) > 0.32 + g.k * 0.35;
    });
    const spot = () => {
      for (let tries = 0; tries < 12; tries++) {
        const a = Math.random() * Math.PI * 2, r = Math.sqrt(Math.random()) * R;
        const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r * 0.8;
        if (!clearOfGhosts(x, z)) continue;
        const y = this._groundAt(x, z, targets);
        if (y !== null && y > WATER + 0.03) return [x, y, z];
      }
      return null;
    };
    // each plant is its own little group (scaled by k: smaller on the banks
    // right by the camera, so they don't loom)
    const plant = (x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.scale.setScalar(k);
      this._flora.add(g);
      return g;
    };
    const tuft = (x, y, z, n, size, into) => {
      const g = into || plant(x, y, z);
      for (let i = 0; i < n; i++) {
        const l = new THREE.Mesh(this._leafGeo, this._leafMats[(Math.random() * 3) | 0]);
        l.position.set(0, -0.005, 0);
        l.rotation.set(0, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 1.3, "YXZ");
        l.scale.setScalar(size * (0.7 + Math.random() * 0.6));
        g.add(l);
      }
    };
    for (let i = 0; i < flowers; i++) {
      const p = spot();
      if (!p) continue;
      const [x, y, z] = p;
      const h = 0.09 + Math.random() * 0.12;
      const pg = plant(x, y, z);
      const stem = new THREE.Mesh(this._stemGeo, this._stemMat);
      stem.scale.y = h;
      stem.position.set(0, h / 2, 0);
      pg.add(stem);
      const { halo, petal, core } = this._bloomMats[(Math.random() * 4) | 0];
      const head = new THREE.Group();
      head.position.set(0, h, 0);
      const hs = new THREE.Sprite(halo); hs.scale.setScalar(0.19 + Math.random() * 0.07); head.add(hs);
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2;
        const ps = new THREE.Sprite(petal);
        ps.scale.setScalar(0.045);
        ps.position.set(Math.cos(a) * 0.028, Math.sin(a) * 0.028, 0);
        head.add(ps);
      }
      const cs = new THREE.Sprite(core); cs.scale.setScalar(0.03); head.add(cs);
      pg.add(head);
      tuft(x, y, z, 2 + ((Math.random() * 2) | 0), 1.3, pg);
    }
    for (let i = 0; i < tufts; i++) {
      const p = spot();
      if (p) tuft(p[0], p[1], p[2], 3 + ((Math.random() * 3) | 0), 1.5);
    }
    // drawn before the (see-through) ghosts, so blooms behind them stay behind
    this._flora.traverse((o) => { o.renderOrder = 1; });
  }

  // screen shape (width / height): the backdrop is sized to cover it
  setAspect(a) { this._aspect = a; this.mountains?.setAspect(a); }

  // A big picture plane far behind the ghosts, square-on to the settled final
  // camera. It's below the water line at the bottom, so the river sits in
  // front of the market (and mirrors it); it covers the screen edge to edge.
  _buildBackdrop() {
    const tex = new THREE.TextureLoader().load("images/final-bg.webp");
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.bgMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, fog: false, toneMapped: false, depthWrite: false });
    this.backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.bgMat);
    this.backdrop.renderOrder = -10;
    // the settled final camera (world space) and where it looks
    const cam = new THREE.Vector3(0, 0.12, -15.3), look = new THREE.Vector3(0, 1.28, -19.1);
    this._bgDir = look.clone().sub(cam).normalize();
    this._bgCam = cam;
    this._bgD = 42; // how far behind
    const centre = cam.clone().addScaledVector(this._bgDir, this._bgD);
    this.backdrop.position.copy(centre).sub(this.group.position); // into this group's space
    this.backdrop.lookAt(cam); // face the camera (world space; this group isn't rotated)
    this.group.add(this.backdrop);
    this._aspect = this._aspect || 1.6;
  }

  _updateBackdrop(vis) {
    if (!this.backdrop) return;
    this.backdrop.visible = vis > 0.001;
    this.bgMat.opacity = vis;
    // cover the screen at that distance (vertical view ≈ 46°), keeping the
    // picture's 1916 × 821 shape, with a little extra so edges never show
    const IMG = 1916 / 821;
    const h = 2 * this._bgD * Math.tan(THREE.MathUtils.degToRad(23)) * 1.12;
    const w = h * this._aspect;
    const sx = Math.max(w, h * IMG), sy = sx / IMG;
    this.backdrop.scale.set(sx, sy, 1);
  }

  _buildPoints() {
    this.N = PERF.pointCount;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(this.N * 3), 3));
    geo.setAttribute("aRand", new THREE.BufferAttribute(new Float32Array(this.N * 3), 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(new Float32Array(this.N), 1));
    this._geo = geo;

    // placeholder original form; replaced by setSourceMesh(yourModel)
    const src = new THREE.Mesh(new THREE.TorusKnotGeometry(0.6, 0.2, 220, 30, 2, 3));
    this._sample(src);

    this.uniforms = {
      uReveal: { value: 1 },
      uAlpha: { value: 0 },
      uDisperse: { value: 0 },
      uSize: { value: 5.2 },
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(PALETTE.glow) },
    };

    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aRand;
        attribute float aSeed;
        uniform float uDisperse, uSize, uTime, uReveal, uAlpha;
        varying float vA;
        void main() {
          // assemble from a tight scatter toward the surface, then disperse wide
          vec3 scattered = position + aRand * (1.1 + aSeed * 1.6);
          vec3 p = mix(scattered, position, uReveal);
          p += aRand * uDisperse * (2.5 + aSeed * 5.0);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          float tw = 0.65 + 0.35 * sin(uTime * 2.0 + aSeed * 6.2831);
          gl_PointSize = uSize * tw * (6.0 / -mv.z);
          gl_Position = projectionMatrix * mv;
          vA = uAlpha * (1.0 - uDisperse * 0.85) * tw;
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vA;
        void main() {
          vec2 c = gl_PointCoord - 0.5;
          float d = dot(c, c);
          if (d > 0.25) discard;
          float a = smoothstep(0.25, 0.0, d) * vA;
          gl_FragColor = vec4(uColor, a);
        }
      `,
    });

    this.points = new THREE.Points(this._geo, mat);
    this.points.position.y = 0.35;
    this.holder.add(this.points);
  }

  // Fill the point attributes by sampling a source mesh's surface.
  _sample(sourceMesh) {
    const sampler = new MeshSurfaceSampler(sourceMesh).build();
    const pos = this._geo.attributes.position.array;
    const rand = this._geo.attributes.aRand.array;
    const seed = this._geo.attributes.aSeed.array;
    const _p = new THREE.Vector3();

    for (let i = 0; i < this.N; i++) {
      sampler.sample(_p);
      pos[i * 3 + 0] = _p.x;
      pos[i * 3 + 1] = _p.y;
      pos[i * 3 + 2] = _p.z;
      const dx = Math.random() - 0.5, dy = Math.random() * 0.6, dz = Math.random() - 0.5;
      const inv = 1 / Math.hypot(dx, dy, dz);
      rand[i * 3 + 0] = dx * inv;
      rand[i * 3 + 1] = dy * inv;
      rand[i * 3 + 2] = dz * inv;
      seed[i] = Math.random();
    }
    this._geo.attributes.position.needsUpdate = true;
    this._geo.attributes.aRand.needsUpdate = true;
    this._geo.attributes.aSeed.needsUpdate = true;
  }

  // Swap in YOUR model (a THREE.Mesh from ModelLoader). Re-samples in place.
  setSourceMesh(mesh) {
    this._sample(mesh);
    // centre the point cloud on the waterline, like the creature
    mesh.geometry.computeBoundingBox();
    const bb = mesh.geometry.boundingBox;
    this.points.position.y = WATER - (bb.min.y + bb.max.y) / 2;
  }

  update(progress, elapsed, riverFrom = 0.78) {
    const S = THREE.MathUtils.smoothstep;
    const reveal = S(progress, 0.824, 0.832); // hidden inside the portal; the ghosts appear the moment we come out of it
    const dissolve = S(progress, 0.95, 0.975);  // ...then turns into warm points
    const disperse = S(progress, 0.955, 1.0);   // finale: the points scatter up and out

    // the river (and the ghosts, ripple and fireflies) appear only once you've
    // crossed the portal; before that there's no ground under it at all
    this.river.visible = progress >= riverFrom;
    this.group.visible = this.river.visible;
    if (!this.group.visible) return;
    this.holder.visible = reveal > 0.001;
    this.ring.visible = this.flies.visible = this.light.visible = this.holder.visible;

    const breathe = 0.85 + 0.15 * Math.sin(elapsed * 1.4);
    const body = reveal * (1 - dissolve);
    for (const m of this.creatureMats) {
      m.opacity = 0.68 * body;
      m.userData.glow.value = breathe;
    }
    if (this.creature) this.creature.visible = body > 0.001;
    for (const g of this.sideGhosts) {
      g.wrap.visible = g.seated && body > 0.001;
      g.wrap.position.y = g.baseY + Math.sin(elapsed * 0.9 + g.phase) * 0.012; // a soft breathing bob
    }
    // the river takes over from the meadow while the portal's whiteout covers the cut
    // mountains: faint as you glide in, fully there with the contact block
    this.mountains.update(reveal * (0.25 + 0.75 * S(progress, 0.88, 0.93)));
    // grassy islets: with the river, bobbing very gently
    if (progress > 0.7) this._loadIslets();
    for (const it of this.islets) {
      it.holder.visible = reveal > 0.001;
      it.holder.position.y = it.baseY + Math.sin(elapsed * 0.5 + it.phase) * it.amp;
    }
    // glowing flowers + leaves: with the islands, breathing softly
    if (this._flora) {
      this._flora.visible = reveal > 0.001;
      const pulse = 0.8 + 0.2 * Math.sin(elapsed * 1.3);
      for (const { m, base } of this._floraMats) m.opacity = base * reveal * pulse;
    }
    if (this._isletMats) for (const m of this._isletMats) m.opacity = (m.userData.base ?? 1) * reveal;
    // fireflies: slow looping flights, always above the waterline
    for (const fl of this.flyList) {
      const t = elapsed * fl.speed;
      fl.f.position.set(
        fl.cx + Math.sin(t * 0.7 + fl.p[0]) * 0.6,
        WATER + fl.y0 + 0.45 * (0.5 + 0.5 * Math.sin(t * 0.9 + fl.p[1])) + 0.12 * Math.sin(t * 2.3 + fl.p[2]),
        fl.cz + Math.sin(t * 0.5 + fl.p[3]) * 0.5
      );
      const blink = 0.55 + 0.45 * Math.sin(elapsed * 2.2 + fl.p[4]);
      fl.halo.material.opacity = reveal * (0.55 + 0.35 * blink);
      fl.core.material.opacity = reveal;
    }

    // points: on the creature's surface, fading in as the body fades out
    this.uniforms.uAlpha.value = this.creature ? dissolve : reveal;
    this.uniforms.uDisperse.value = disperse;
    this.uniforms.uTime.value = elapsed;
    this.points.visible = this.uniforms.uAlpha.value > 0.001;

    const rip = 0.5 + 0.5 * Math.sin(elapsed * 1.1);
    this.ring.scale.setScalar(1 + rip * 0.12);
    this.ringMat.opacity = body * (0.55 - rip * 0.3);
    this.light.intensity = reveal * (1 - disperse) * (1.4 + 0.2 * Math.sin(elapsed * 1.4));
    // a slow gentle sway instead of a full spin, so its face stays toward us
    this.holder.rotation.y = Math.sin(elapsed * 0.3) * 0.35;
  }
}
