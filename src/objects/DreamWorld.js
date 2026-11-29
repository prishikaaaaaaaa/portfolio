import * as THREE from "three";
import { cloudTexture } from "../world/cloudTexture.js";

// A Ghibli-inspired dream world on the river's far shore, behind the ghosts:
// rolling hills in three soft layers (misty blue far away, deep green near),
// a giant old tree on the central hill with spirit-lights drifting round its
// crown, little cottages with warm windows, a winding lantern path up to the
// tree, a windmill slowly turning, and moonlit cumulus clouds resting low
// behind the hills. Built from simple shapes so it stays light to load.
//
// Drawn without scene fog (it's far away and would vanish); update(vis) fades
// it instead — dreamy and faint in the haze while you glide in, fully there
// once the contact block appears.

const WARM = 0xffc785;
const WARM_HOT = 0xfff1d6;

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.25, "rgba(255,255,255,0.6)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// a hill silhouette as a flat shape: soft rolling top, flat bottom
function hillShape(width, base, bumps, seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const shape = new THREE.Shape();
  const N = 80;
  const peaks = bumps.map(([cx, h, w]) => ({ cx, h, w }));
  const top = (x) => {
    let y = base;
    for (const p of peaks) y += p.h * Math.exp(-((x - p.cx) ** 2) / (2 * p.w * p.w));
    return y + Math.sin(x * 0.6 + seed) * 0.12;
  };
  shape.moveTo(-width / 2, -2);
  for (let i = 0; i <= N; i++) {
    const x = -width / 2 + (width * i) / N;
    shape.lineTo(x, top(x) + (rnd() - 0.5) * 0.04);
  }
  shape.lineTo(width / 2, -2);
  shape.lineTo(-width / 2, -2);
  return { shape, top };
}

export class DreamWorld {
  constructor() {
    this.group = new THREE.Group();
    this.mats = [];
    this.glows = []; // { s, base, phase }
    this.spirits = []; // drifting lights round the tree
    this._glow = glowTexture();

    const mat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial({
        color, roughness: 0.95, metalness: 0, transparent: true, opacity: 0, fog: false, ...opts,
      });
      this.mats.push(m);
      return m;
    };
    const flat = (color, opts = {}) => {
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, fog: false, ...opts });
      this.mats.push(m);
      return m;
    };
    const glow = (pos, size, color = WARM, base = 1) => {
      const m = new THREE.SpriteMaterial({
        map: this._glow, color, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false,
      });
      const s = new THREE.Sprite(m);
      s.position.copy(pos);
      s.scale.setScalar(size);
      this.glows.push({ s, base, phase: Math.random() * Math.PI * 2 });
      return s;
    };

    // ---- moonlit cumulus clouds resting low behind the hills
    const cloudTex = [11, 47, 83, 131, 197].map(cloudTexture);
    const cloudSpots = [[-30, 6.5, 26], [-12, 8.5, 30], [8, 7.5, 28], [27, 6.8, 26], [-40, 4.5, 20], [42, 5, 22]];
    cloudSpots.forEach(([x, y, w], i) => {
      const m = new THREE.SpriteMaterial({
        map: cloudTex[i % cloudTex.length], color: new THREE.Color(0x8a86c0), transparent: true, opacity: 0,
        depthWrite: false, fog: false,
      });
      this.mats.push(m);
      m.userData.k = 0.55; // softer than the land
      const sp = new THREE.Sprite(m);
      sp.scale.set(w, w * 0.5, 1);
      sp.position.set(x, y, -14);
      this.group.add(sp);
    });

    // ---- rolling hills, three layers (far → near), each with a moonlit rim
    const layers = [
      { z: -10, color: 0x2a3466, rim: 0x8fa0e0, base: 1.4, bumps: [[-26, 3.2, 7], [-6, 2.4, 9], [16, 3.6, 8], [38, 2.6, 7]], seed: 3 },
      { z: -5, color: 0x1d3a44, rim: 0x7fb8b0, base: 0.8, bumps: [[-34, 2.2, 6], [0, 3.4, 7], [30, 2.4, 6]], seed: 9 },
      { z: 0, color: 0x15281f, rim: 0x6fa07a, base: 0.2, bumps: [[-22, 1.6, 6], [-9, 0.9, 5], [12, 1.3, 6], [26, 1.8, 6]], seed: 17 },
    ];
    this.tops = [];
    for (const L of layers) {
      const { shape, top } = hillShape(110, L.base, L.bumps, L.seed);
      const hill = new THREE.Mesh(new THREE.ShapeGeometry(shape, 1), mat(L.color, { emissive: new THREE.Color(L.color), emissiveIntensity: 0.35, side: THREE.DoubleSide }));
      hill.position.z = L.z;
      this.group.add(hill);
      // a thin glowing rim along the hilltop (moonlight catching the grass)
      const pts = [];
      for (let i = 0; i <= 160; i++) { const x = -55 + (110 * i) / 160; pts.push(new THREE.Vector3(x, top(x) + 0.02, L.z + 0.01)); }
      const rim = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), flat(L.rim, { opacity: 0 }));
      rim.material.userData.k = 0.7;
      this.group.add(rim);
      this.tops.push({ top, z: L.z });
    }
    const midTop = this.tops[1].top, nearTop = this.tops[2].top, farTop = this.tops[0].top;

    // ---- the giant old tree on the central hill
    const tx = 0, ty = midTop(0), tz = -5 + 0.3;
    const bark = mat(0x2e2219, { emissive: new THREE.Color(0x140c08), emissiveIntensity: 0.4 });
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.0, 4.2, 14), bark);
    trunk.position.set(tx, ty + 1.9, tz);
    this.group.add(trunk);
    for (const [ang, len] of [[0.9, 2.6], [-0.8, 2.8], [0.25, 2.2], [-0.3, 2.0]]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.3, len, 8), bark);
      b.position.set(tx + Math.sin(ang) * len * 0.42, ty + 3.7 + Math.cos(ang) * len * 0.3, tz);
      b.rotation.z = -ang;
      this.group.add(b);
    }
    // a big rounded crown of soft leaf clumps (darker below, moonlit above)
    const leafDark = mat(0x1c3b2a, { emissive: new THREE.Color(0x0e2418), emissiveIntensity: 0.5 });
    const leafLit = mat(0x3a6b48, { emissive: new THREE.Color(0x1d3a26), emissiveIntensity: 0.6 });
    let seed = 21;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 34; i++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd());
      const x = tx + Math.cos(a) * rr * 4.0;
      const y = ty + 5.7 + Math.sin(a) * rr * 1.7 + rnd() * 0.5;
      const r = 1.1 + rnd() * 0.9;
      const clump = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 12), y > ty + 5.9 ? leafLit : leafDark);
      clump.position.set(x, y, tz - 0.6 + rnd() * 1.2);
      clump.scale.y = 0.82;
      this.group.add(clump);
    }
    // spirit-lights drifting round the crown
    for (let i = 0; i < 26; i++) {
      const s = glow(new THREE.Vector3(), 0.28 + rnd() * 0.3, i % 3 ? 0xdfffd0 : WARM_HOT, 0.9);
      this.group.add(s);
      this.spirits.push({ s, a: rnd() * Math.PI * 2, r: 3.0 + rnd() * 2.6, y: ty + 3.8 + rnd() * 4, sp: 0.05 + rnd() * 0.08, bob: rnd() * 6 });
    }
    this.group.add(glow(new THREE.Vector3(tx, ty + 5.6, tz - 1.5), 13, 0x9fd8b0, 0.22)); // soft aura behind the crown

    // ---- little cottages with warm windows and chimneys
    const cottage = (x, layer, s = 1, flip = 1) => {
      const L = this.tops[layer];
      const y = L.top(x);
      const wall = mat(0xd8c8a8, { emissive: new THREE.Color(0x3a3020), emissiveIntensity: 0.35 });
      const roof = mat(0x7a3b3b, { emissive: new THREE.Color(0x2a1010), emissiveIntensity: 0.4 });
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.6 * s, 1.1 * s, 1.2 * s), wall);
      body.position.set(x, y + 0.45 * s, L.z + 0.4);
      const top = new THREE.Mesh(new THREE.ConeGeometry(1.35 * s, 0.95 * s, 4), roof);
      top.rotation.y = Math.PI / 4;
      top.position.set(x, y + 1.45 * s, L.z + 0.4);
      const chim = new THREE.Mesh(new THREE.BoxGeometry(0.22 * s, 0.6 * s, 0.22 * s), roof);
      chim.position.set(x + 0.45 * s * flip, y + 1.7 * s, L.z + 0.3);
      this.group.add(body, top, chim);
      for (const wx of [-0.38, 0.38]) this.group.add(glow(new THREE.Vector3(x + wx * s, y + 0.45 * s, L.z + 1.05 * s), 0.55 * s, WARM, 1));
    };
    cottage(-22, 2, 1.1, 1);
    cottage(-13, 1, 0.9, -1);
    cottage(13, 2, 1.0, -1);
    cottage(24, 1, 0.95, 1);
    cottage(-31, 1, 0.8, 1);
    cottage(34, 2, 0.9, -1);

    // ---- a winding lantern path from the near shore up to the tree
    for (let i = 0; i <= 22; i++) {
      const t = i / 22;
      const x = Math.sin(t * Math.PI * 2.2) * (6 - t * 5);
      const z = THREE.MathUtils.lerp(0.6, -4.6, t);
      const layer = z > -2.5 ? 2 : 1;
      const y = this.tops[layer].top(x) + 0.35;
      this.group.add(glow(new THREE.Vector3(x, y, z), 0.42, i % 2 ? WARM : 0xffa86a, 1));
    }

    // ---- a windmill on the right far hill, slowly turning
    const wmX = 20, wmY = farTop(20), wmZ = -10 + 0.3;
    const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 3, 10), mat(0xcbbba0, { emissive: new THREE.Color(0x2a2418), emissiveIntensity: 0.35 }));
    tower.position.set(wmX, wmY + 1.4, wmZ);
    this.group.add(tower);
    this.sails = new THREE.Group();
    this.sails.position.set(wmX, wmY + 2.9, wmZ + 0.5);
    const sailMat = mat(0xe8dcc4, { emissive: new THREE.Color(0x3a3020), emissiveIntensity: 0.3, side: THREE.DoubleSide });
    for (let i = 0; i < 4; i++) {
      const sail = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 2.2), sailMat);
      sail.position.y = 1.1;
      const arm = new THREE.Group();
      arm.rotation.z = (i * Math.PI) / 2;
      arm.add(sail);
      this.sails.add(arm);
    }
    this.group.add(this.sails);
    this.group.add(glow(new THREE.Vector3(wmX, wmY + 1.0, wmZ + 0.7), 0.5, WARM, 1)); // its little lit door

    // soft moonlight on the land
    this.light = new THREE.DirectionalLight(0xb8c4ff, 0);
    this.light.position.set(-10, 20, 15);
    this.group.add(this.light);
  }

  // vis: 0 (gone) .. 1 (fully there)
  update(vis, elapsed) {
    this.group.visible = vis > 0.001;
    if (!this.group.visible) return;
    for (const m of this.mats) m.opacity = vis * (m.userData.k ?? 1);
    for (const g of this.glows) g.s.material.opacity = vis * g.base * (0.75 + 0.25 * Math.sin(elapsed * 1.4 + g.phase));
    for (const sp of this.spirits) {
      const a = sp.a + elapsed * sp.sp;
      sp.s.position.set(Math.cos(a) * sp.r, sp.y + Math.sin(elapsed * 0.6 + sp.bob) * 0.5, -4.7 + Math.sin(a) * 1.5);
    }
    this.sails.rotation.z = elapsed * 0.25;
    this.light.intensity = 0.9 * vis;
  }
}
