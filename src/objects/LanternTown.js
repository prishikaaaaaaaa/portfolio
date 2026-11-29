import * as THREE from "three";

// A lantern-lit night-market town on the river's far shore, behind the ghosts
// (inspired by cosy lantern-street paintings): a row of wooden shophouses with
// dark tiled roofs, warm upstairs windows and glowing shop fronts; a market
// lane leading back into the distance behind the big ghost, with rows of red
// paper lanterns strung across it; little stalls with striped awnings along
// the water; a corner café with a big lit window; fairy lights between it all.
//
// Drawn without scene fog (it's far away and would vanish); update(vis) fades
// it instead — faint in the haze while you glide in, fully lit once the
// contact block appears.

const LANTERN = 0xff6a35; // red-orange paper lanterns
const LANTERN_2 = 0xff8c45;
const WARM = 0xffc785;
const WINDOW = 0xffb468;

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, "rgba(255,255,255,1)");
  r.addColorStop(0.3, "rgba(255,255,255,0.55)");
  r.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

function stripeTexture(a, b, n = 8) {
  const c = document.createElement("canvas");
  c.width = 128; c.height = 32;
  const g = c.getContext("2d");
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect((i * 128) / n, 0, 128 / n + 1, 32); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class LanternTown {
  constructor() {
    this.group = new THREE.Group();
    this.mats = [];
    this.glows = []; // { s, base, phase, sway }
    this._glow = glowTexture();
    let seed = 11;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

    const mat = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial({ color, roughness: 0.9, metalness: 0, transparent: true, opacity: 0, fog: false, ...opts });
      this.mats.push(m);
      return m;
    };
    const basic = (color, opts = {}) => {
      const m = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, fog: false, ...opts });
      this.mats.push(m);
      return m;
    };
    const glow = (pos, size, color, base = 1, sway = 0) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({
        map: this._glow, color, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
      }));
      s.position.copy(pos);
      s.scale.setScalar(size);
      this.group.add(s);
      this.glows.push({ s, base, phase: rnd() * Math.PI * 2, sway, y0: pos.y });
      return s;
    };
    // a paper lantern: a small glowing body + a soft halo
    const lanternBody = mat(LANTERN, { emissive: new THREE.Color(LANTERN), emissiveIntensity: 1.4 });
    const lanternGeo = new THREE.SphereGeometry(1, 12, 10);
    const bodies = {};
    const lantern = (x, y, z, r = 0.32, color = LANTERN, halo = 4.2, haloBase = 0.85) => {
      // each colour gets its own glowing paper body, so yellow lanterns read yellow
      const body = bodies[color] || (bodies[color] = mat(color, { emissive: new THREE.Color(color), emissiveIntensity: 1.3 }));
      const b = new THREE.Mesh(lanternGeo, body);
      b.position.set(x, y, z);
      b.scale.set(r, r * 1.2, r);
      this.group.add(b);
      glow(new THREE.Vector3(x, y, z + 0.05), r * halo, color, haloBase, 0.04);
    };

    const wood = mat(0x3a2418, { emissive: new THREE.Color(0x1a0d08), emissiveIntensity: 0.6 });
    const woodLight = mat(0x5a3a26, { emissive: new THREE.Color(0x24140a), emissiveIntensity: 0.6 });
    const roofMat = mat(0x1c2036, { emissive: new THREE.Color(0x0c0e1c), emissiveIntensity: 0.5 });
    const windowMat = basic(WINDOW);
    const shopMat = basic(0xffa860);

    // ---- the quay along the water
    const quay = new THREE.Mesh(new THREE.BoxGeometry(110, 0.7, 7), mat(0x2a2a3e, { emissive: new THREE.Color(0x14141f), emissiveIntensity: 0.5 }));
    quay.position.set(0, 0.0, -1.5);
    this.group.add(quay);

    // ---- shophouses along both sides (leaving the lane open in the middle)
    const house = (x, w, h, z, d = 3) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), rnd() > 0.5 ? wood : woodLight);
      body.position.set(x, 0.35 + h / 2, z);
      this.group.add(body);
      // dark tiled roof: a wide low prism with a little overhang
      const roof = new THREE.Mesh(new THREE.CylinderGeometry(0.01, (w / 2 + 0.5) * 1.41, 1.2, 4, 1), roofMat);
      roof.rotation.y = Math.PI / 4;
      roof.scale.set(1, 1, (d + 0.8) / (w + 1));
      roof.position.set(x, 0.35 + h + 0.55, z);
      this.group.add(roof);
      // upstairs windows
      const cols = Math.max(1, Math.round(w / 1.4));
      for (let i = 0; i < cols; i++) {
        if (rnd() < 0.25) continue; // a few dark windows
        const wx = x - w / 2 + (w * (i + 0.5)) / cols;
        const win = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.5), windowMat);
        win.position.set(wx, 0.35 + h * 0.72, z + d / 2 + 0.01);
        this.group.add(win);
        glow(new THREE.Vector3(wx, 0.35 + h * 0.72, z + d / 2 + 0.1), 1.2, WINDOW, 0.45);
      }
      // the shop front: a warm glowing opening + a lantern on each side of the eave
      const front = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, h * 0.36), shopMat);
      front.position.set(x, 0.35 + h * 0.22, z + d / 2 + 0.01);
      this.group.add(front);
      glow(new THREE.Vector3(x, 0.35 + h * 0.22, z + d / 2 + 0.3), w * 1.1, 0xffa050, 0.5);
      lantern(x - w * 0.42, 0.35 + h * 0.5, z + d / 2 + 0.35, 0.26);
      lantern(x + w * 0.42, 0.35 + h * 0.5, z + d / 2 + 0.35, 0.26, LANTERN_2);
    };
    for (const side of [-1, 1]) {
      let x = 4.2;
      while (x < 46) {
        const w = 2.6 + rnd() * 1.8, h = 3.0 + rnd() * 1.8;
        if (!(side > 0 && x > 9 && x < 15)) house(side * (x + w / 2), w, h, -4.2 - rnd() * 1.2);
        x += w + 0.15;
      }
    }

    // ---- the corner café on the right (teal facade, a big lit window full of lanterns)
    const cafeX = 12, cafeZ = -3.6;
    const cafe = new THREE.Mesh(new THREE.BoxGeometry(6, 3.6, 3), mat(0x1f4a4f, { emissive: new THREE.Color(0x0e2426), emissiveIntensity: 0.6 }));
    cafe.position.set(cafeX, 0.35 + 1.8, cafeZ);
    this.group.add(cafe);
    const cafeRoof = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.4, 3.4), roofMat);
    cafeRoof.position.set(cafeX, 0.35 + 3.8, cafeZ);
    this.group.add(cafeRoof);
    const bigWin = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 1.6), basic(0xffbf78));
    bigWin.position.set(cafeX - 0.9, 0.35 + 1.5, cafeZ + 1.51);
    this.group.add(bigWin);
    glow(new THREE.Vector3(cafeX - 0.9, 0.35 + 1.5, cafeZ + 1.8), 5.5, 0xffb060, 0.5);
    for (let i = 0; i < 8; i++) lantern(cafeX - 2.5 + i * 0.46, 0.35 + 2.55, cafeZ + 1.62, 0.17, i % 2 ? LANTERN : LANTERN_2);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.6), basic(0xffd29a));
    door.position.set(cafeX + 2, 0.35 + 0.95, cafeZ + 1.51);
    this.group.add(door);
    glow(new THREE.Vector3(cafeX + 2, 0.35 + 1.0, cafeZ + 1.8), 2.4, 0xffc070, 0.6);
    glow(new THREE.Vector3(cafeX + 1.2, 0.35 + 3.1, cafeZ + 1.7), 1.3, 0xff7a4a, 0.9); // a round glowing sign

    // ---- the market lane: rows of paper lanterns strung across, receding into the distance
    for (let row = 0; row < 9; row++) {
      const z = -4 - row * 3.2;
      const span = 5.2 - row * 0.12;
      const y = 3.6 + row * 0.12;
      const n = 6;
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        const sag = Math.sin(t * Math.PI) * 0.6;
        lantern(-span + 2 * span * t, y - sag, z, 0.3 - row * 0.012, i % 2 ? LANTERN : LANTERN_2);
      }
    }
    // the lane itself, faintly lit, and its far end glowing
    const lane = new THREE.Mesh(new THREE.PlaneGeometry(8, 30), basic(0x3a2a2a));
    lane.rotation.x = -Math.PI / 2;
    lane.position.set(0, 0.36, -18);
    this.group.add(lane);
    glow(new THREE.Vector3(0, 1.4, -32), 10, 0xff9a55, 0.55);
    // little houses lining the lane, getting smaller into the distance
    for (let row = 0; row < 7; row++) {
      for (const side of [-1, 1]) {
        const z = -7.5 - row * 3.6;
        const w = 2.2, h = 2.6 + rnd() * 1.4;
        const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 3), wood);
        b.position.set(side * 5.6, 0.35 + h / 2, z);
        this.group.add(b);
        const r = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 2.2, 1, 4), roofMat);
        r.rotation.y = Math.PI / 4;
        r.position.set(side * 5.6, 0.35 + h + 0.45, z);
        this.group.add(r);
        glow(new THREE.Vector3(side * 4.45, 0.35 + h * 0.3, z), 1.6, 0xffa050, 0.6);
      }
    }

    // ---- market stalls with striped awnings along the water
    const awning = [stripeTexture("#c0392b", "#f3e3c8"), stripeTexture("#e0679a", "#f9e6ee"), stripeTexture("#e8b23a", "#fff3d0"),
      stripeTexture("#2f9a9a", "#e6f6f2"), stripeTexture("#d9824a", "#f3e3c8"), stripeTexture("#7b4fc4", "#f3e3c8")];
    const goodsCols = [0xff6a6a, 0xffc34a, 0x6ad1a0, 0xff9ad0, 0x8ab4ff, 0xffe08a];
    for (const side of [-1, 1]) {
      for (let k = 0; k < 6; k++) {
        const x = side * (7.5 + k * 6.2 + rnd() * 1.5);
        if (side > 0 && Math.abs(x - cafeX) < 4) continue;
        const counter = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.8, 1), woodLight);
        counter.position.set(x, 0.75, 0.6);
        const roof = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 1.1), mat(0xffffff, { map: awning[(k + (side > 0 ? 3 : 0)) % awning.length], emissive: new THREE.Color(0x2a1410), emissiveIntensity: 0.6, side: THREE.DoubleSide }));
        roof.position.set(x, 2.1, 0.75);
        roof.rotation.x = -0.6;
        for (const px of [-1.05, 1.05]) {
          const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.8, 0.08), wood);
          post.position.set(x + px, 1.25, 0.2);
          this.group.add(post);
        }
        this.group.add(counter, roof);
        // little colourful goods piled on the counter
        for (let g = 0; g < 6; g++) {
          const c = goodsCols[Math.floor(rnd() * goodsCols.length)];
          const box = new THREE.Mesh(new THREE.BoxGeometry(0.22 + rnd() * 0.15, 0.16 + rnd() * 0.18, 0.25), mat(c, { emissive: new THREE.Color(c), emissiveIntensity: 0.45 }));
          box.position.set(x - 0.85 + g * 0.34, 1.25, 0.75 + (rnd() - 0.5) * 0.2);
          this.group.add(box);
        }
        glow(new THREE.Vector3(x, 1.4, 1.1), 2.6, 0xffa858, 0.55);
        lantern(x, 2.3, 1.2, 0.2, k % 2 ? LANTERN : LANTERN_2);
      }
    }

    // ---- fairy lights strung along the row of houses, end to end
    for (const side of [-1, 1]) {
      for (let k = 0; k < 9; k++) {
        const x0 = side * (5 + k * 4.6), x1 = side * (5 + (k + 1) * 4.6);
        for (let i = 0; i <= 10; i++) {
          const t = i / 10;
          glow(new THREE.Vector3(x0 + (x1 - x0) * t, 4.7 - Math.sin(t * Math.PI) * 0.45, -2.4), 0.3, i % 2 ? WARM : 0xfff1d6, 0.9);
        }
      }
    }

    // ---- colourful paper lanterns strung in swags over the market, from tall poles
    const LCOLS = [LANTERN, LANTERN_2, 0xffc24a, 0xff4f4f, 0xfff0c8];
    const pMat = mat(0x2a1c18, { emissive: new THREE.Color(0x120a06), emissiveIntensity: 0.5 });
    for (const row of [{ z: -1.2, y: 6.2 }, { z: -7.5, y: 9.2 }]) {
      const poleXs = [];
      for (let x = -46; x <= 46; x += 7.5) poleXs.push(x);
      for (const x of poleXs) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, row.y + 0.5, 6), pMat);
        pole.position.set(x, 0.35 + (row.y + 0.5) / 2, row.z);
        this.group.add(pole);
      }
      for (let k = 0; k < poleXs.length - 1; k++) {
        const x0 = poleXs[k], x1 = poleXs[k + 1];
        // keep the very middle open so the swags frame the lane, not the ghost
        const n = 5;
        for (let i = 0; i <= n; i++) {
          const t = i / n;
          const x = x0 + (x1 - x0) * t;
          const y = row.y + 0.35 - Math.sin(t * Math.PI) * 1.2;
          if (i > 0 && i < n) lantern(x, y - 0.35, row.z, 0.3 + rnd() * 0.12, LCOLS[(i + k) % LCOLS.length], 2.4, 0.55);
          // fairy lights along the cable
          for (let f = 0; f < 3; f++) {
            const tt = t + f / (3 * n);
            if (tt > 1) break;
            glow(new THREE.Vector3(x0 + (x1 - x0) * tt, row.y + 0.35 - Math.sin(tt * Math.PI) * 1.2, row.z + 0.02), 0.22, 0xfff1d6, 0.9);
          }
        }
      }
    }

    // ---- a distant skyline of blue towers with tiny lit windows
    const towerMat = mat(0x34478f, { emissive: new THREE.Color(0x24357a), emissiveIntensity: 0.75 });
    for (let i = 0; i < 22; i++) {
      const x = -55 + i * 5 + (rnd() - 0.5) * 2.5;
      if (Math.abs(x) < 6) continue;
      const h = 8 + rnd() * 8, w = 2.4 + rnd() * 2.4;
      const t = new THREE.Mesh(new THREE.BoxGeometry(w, h, 1.5), towerMat);
      t.position.set(x, h / 2, -26);
      this.group.add(t);
      for (let k = 0; k < 6; k++) {
        if (rnd() < 0.4) continue;
        glow(new THREE.Vector3(x + (rnd() - 0.5) * w * 0.7, 2 + rnd() * (h - 2.5), -25.2), 0.6, 0xffd9a0, 0.7);
      }
    }

    // ---- leafy trees and palm silhouettes between the houses and at both ends
    const leafMat = mat(0x1d3d2c, { emissive: new THREE.Color(0x10261a), emissiveIntensity: 0.6 });
    const trunkMat = mat(0x2a1c14, { emissive: new THREE.Color(0x120a06), emissiveIntensity: 0.4 });
    const tree = (x, z, s) => {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.2 * s, 2.2 * s, 6), trunkMat);
      tr.position.set(x, 0.35 + 1.1 * s, z);
      this.group.add(tr);
      for (let i = 0; i < 6; i++) {
        const c = new THREE.Mesh(new THREE.SphereGeometry((0.8 + rnd() * 0.5) * s, 10, 8), leafMat);
        c.position.set(x + (rnd() - 0.5) * 1.6 * s, 0.35 + (2.4 + rnd() * 1.0) * s, z + (rnd() - 0.5) * 0.8);
        this.group.add(c);
      }
    };
    const palm = (x, z, s, lean) => {
      const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.1 * s, 0.18 * s, 5 * s, 6), trunkMat);
      tr.position.set(x + lean * 0.8 * s, 0.35 + 2.5 * s, z);
      tr.rotation.z = -lean * 0.3;
      this.group.add(tr);
      const top = new THREE.Vector3(x + lean * 1.6 * s, 0.35 + 5 * s, z);
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2;
        const frond = new THREE.Mesh(new THREE.ConeGeometry(0.28 * s, 2.6 * s, 4), leafMat);
        frond.position.copy(top).add(new THREE.Vector3(Math.cos(a) * 1.1 * s, -0.35 * s, Math.sin(a) * 0.4));
        frond.rotation.z = Math.PI / 2 + Math.cos(a) * 0.9;
        frond.rotation.x = Math.sin(a) * 0.5;
        this.group.add(frond);
      }
    };
    for (const x of [-15, -27, 16, 30]) tree(x, -2.6, 1.3 + rnd() * 0.3);
    // palms framing the edges of the screen (desktop and phones turned sideways)
    palm(-19, 1.2, 1.4, 1);
    palm(-25, 0.4, 1.2, 0.6);
    palm(19.5, 1.2, 1.4, -1);
    palm(25.5, 0.4, 1.2, -0.6);

    // ---- warm light pooling on the lane and the quay
    glow(new THREE.Vector3(0, 0.6, -6), 14, 0xffb060, 0.35);
    for (const x of [-22, -11, 11, 22]) glow(new THREE.Vector3(x, 0.5, 0.8), 9, 0xffa858, 0.25);

    // warm light from the lanterns washing over the town
    this.light = new THREE.PointLight(0xff9a55, 0, 60, 1.2);
    this.light.position.set(0, 5, 2);
    this.group.add(this.light);
  }

  // vis: 0 (gone) .. 1 (fully lit)
  update(vis, elapsed) {
    this.group.visible = vis > 0.001;
    if (!this.group.visible) return;
    for (const m of this.mats) m.opacity = vis;
    for (const g of this.glows) {
      g.s.material.opacity = vis * g.base * (0.82 + 0.18 * Math.sin(elapsed * 1.3 + g.phase));
      if (g.sway) g.s.position.y = g.y0 + Math.sin(elapsed * 0.8 + g.phase) * g.sway;
    }
    this.light.intensity = 50 * vis;
  }
}
