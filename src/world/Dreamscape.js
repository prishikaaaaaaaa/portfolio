import * as THREE from "three";
import { PERF } from "../perf.js";
import { PLAYGROUND } from "../config.js";
import { makeGlowGlass } from "./glowGlass.js";

// The passage: softly glowing translucent pebbles drifting over the night water,
// in the same warm-ghost material as the landing creatures. Original geometry —
// smoothly squashed spheres, so they read as soft stones / spirit lanterns.
// Some of them are CONTENT bubbles (see PLAYGROUND in config): rounder, and
// they swell + brighten when hovered. All are shared out evenly on four sides.
export class Dreamscape {
  constructor() {
    this.group = new THREE.Group();
    this.shards = [];
    this.bubbles = []; // { mesh, mat, def, h (hover 0..1), base, phase }
    this.hovered = -1;
    this._build();
  }

  _build() {
    const rng = mulberry32(5150);

    // Layout: an even ring of bubbles around the middle of the explore zone,
    // split into four equal sides — ahead (toward the portal), right, behind,
    // left — each with 2 content bubbles + a few smaller ambient pebbles,
    // spaced so none crowd each other. Kept clear of the flight line and of
    // the view onto the portal.
    const C = new THREE.Vector3(0, 0.5, -4.2);
    // ambient pebbles per side (plus the 2 content bubbles each); the view
    // ahead gets the most, since that's where you look the longest
    const perSide = { ahead: PERF.tier === "low" ? 9 : 16, other: PERF.tier === "low" ? 6 : 10 };
    const sides = [
      { a: -Math.PI / 2, name: "ahead" },
      { a: 0, name: "right" },
      { a: Math.PI / 2, name: "behind" },
      { a: Math.PI, name: "left" },
    ];
    const placed = []; // { p: Vector3, r }
    const fits = (p, r, gap) => {
      // spacing between bubbles
      if (placed.some((q) => q.p.distanceTo(p) < q.r + r + gap)) return false;
      // off the flight line (camera travels along x ≈ 0 from z ≈ 1.5 to -14.5)
      // (wide berth, so nothing swells up huge right next to the camera)
      if (p.z > -14.8 && p.z < 2.6 && Math.hypot(p.x, p.y - 0.4) < r + 2.0) return false;
      // keep the view onto the portal ring clear
      if (p.z < -7 && Math.abs(p.x) < r + 2.6 && p.y < 3.2) return false;
      // and keep the Spirit section beyond the portal uncluttered
      if (p.z < -13.5 && Math.abs(p.x) < r + 4.5) return false;
      return true;
    };
    const tryPlace = (side, rMin, rMax, yMin, yMax, size, gap = 1.0, spread = 0.92) => {
      for (let k = 0; k < 500; k++) {
        const ang = side.a + (rng() - 0.5) * (Math.PI / 2) * spread;
        const rad = rMin + rng() * (rMax - rMin);
        const p = new THREE.Vector3(C.x + Math.cos(ang) * rad, yMin + rng() * (yMax - yMin), C.z + Math.sin(ang) * rad);
        if (fits(p, size, gap)) {
          placed.push({ p, r: size });
          return p;
        }
      }
      return null;
    };

    // content bubbles first (closer, around eye level), two per side. They're
    // the bright ones: a rich golden inner light, a soft halo of light around
    // them that slowly breathes, so they stand out from the muted pebbles.
    const bubbleGeo = new THREE.SphereGeometry(1, 48, 32);
    const haloTex = makeHaloTexture();
    PLAYGROUND.forEach((def, i) => {
      const side = sides[Math.floor(i / 2) % 4];
      const r = def.size ?? 0.58; // size: per-pebble radius (outer ones bigger, for depth)
      // (ahead they sit wider, either side of the portal)
      const far = side.name === "ahead";
      // a pebble with a fixed spot (at: [x, y, z]) skips the ring placement,
      // so the others keep exactly where they were
      let p;
      if (def.at) { p = new THREE.Vector3(...def.at); placed.push({ p, r }); }
      else p = tryPlace(side, far ? 4.6 : 3.4, far ? 6.4 : 5.2, 0.2, 1.5, r);
      if (!p) return;
      // a pebble can ask to sit midway between two others (by title), e.g.
      // Game Design between Illustrations and UI / UX, in plain view
      // moveTo: take its usual random spot (so every other pebble stays put),
      // then move to a fixed one
      if (def.moveTo) { placed.pop(); p = new THREE.Vector3(...def.moveTo); placed.push({ p, r }); }
      if (def.between) {
        const [a, b] = def.between.map((t) => this.bubbles.find((x) => x.def.title === t));
        if (a && b) {
          placed.pop(); // drop the ring spot it was given
          p = a.mesh.position.clone().lerp(b.mesh.position, 0.5);
          p.y += 0.15;
          placed.push({ p, r });
        }
      }
      // pebbles without a tag (tag: false) look like the muted ambient ones:
      // same dusky amber glass, no inner light, no halo
      const muted = def.tag === false;
      const mat = muted
        ? makeGlowGlass({ opacity: 0.34, inner: 0.14, rim: 1.05, warm: 0xc98d5c, color: 0xd9c3a8 })
        : makeGlowGlass({ opacity: 0.78, inner: 0.85, rim: 3.4, warm: 0xffbe62 });
      const mesh = new THREE.Mesh(bubbleGeo, mat);
      mesh.position.copy(p);
      mesh.scale.set(r, r * 0.9, r);
      mesh.renderOrder = 3;
      mesh.userData.bubbleIndex = this.bubbles.length;
      this.group.add(mesh);
      if (muted) {
        this.bubbles.push({ mesh, mat, halo: null, def, h: 0, base: r, phase: i * 1.7, baseY: p.y, muted: true });
        return;
      }
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: haloTex, color: 0xffb35a, transparent: true, opacity: 0,
          depthWrite: false, blending: THREE.AdditiveBlending,
        })
      );
      halo.renderOrder = 2;
      halo.position.copy(p);
      this.group.add(halo);
      this.bubbles.push({ mesh, mat, halo, def, h: 0, base: r, phase: i * 1.7, baseY: p.y });
    });

    // ambient pebbles (one shared material): the same count on every side.
    // Kept muted — a dim, dusky amber — so the content bubbles read as the
    // lit-up ones.
    this.mat = makeGlowGlass({ opacity: 0.34, inner: 0.14, rim: 1.05, warm: 0xc98d5c, color: 0xd9c3a8 });
    for (const side of sides) {
      const ahead = side.name === "ahead";
      const count = ahead ? perSide.ahead : perSide.other;
      for (let n = 0; n < count; n++) {
        const sc = 0.3 + rng() * 0.55;
        // ahead: a wider arc, farther out and higher, framing the portal ring
        const p = ahead
          ? tryPlace(side, 4.0, 11, -0.2, 5.0, 0.6 * sc, 0.75, 1.25)
          : tryPlace(side, 3.0, 7.8, -0.2, 2.8, 0.6 * sc, 0.75);
        if (!p) continue;
        const m = new THREE.Mesh(makeShard(rng), this.mat);
        m.position.copy(p);
        m.scale.setScalar(sc);
        m.rotation.set(rng() * 6, rng() * 6, rng() * 6);
        m.userData = {
          spin: new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.25),
          phase: rng() * 6.283,
          baseY: p.y,
        };
        this.shards.push(m);
        this.group.add(m);
      }
    }

    // a soft arc of pebbles framing the portal ring (what you see ahead as you
    // close in on it), up and over the ring, a little in front of / behind it
    const framing = PERF.tier === "low" ? 8 : 14;
    for (let n = 0; n < framing; n++) {
      const sc = 0.28 + rng() * 0.45;
      const r = 0.6 * sc;
      for (let k = 0; k < 300; k++) {
        const ang = THREE.MathUtils.degToRad(8 + rng() * 164); // upper half, above the water
        const rad = 3.4 + rng() * 2.6;
        const p = new THREE.Vector3(Math.cos(ang) * rad, 0.25 + Math.sin(ang) * rad * 0.85, -9.5 - rng() * 3.9);
        if (fits(p, r, 0.7)) {
          placed.push({ p, r });
          this.shards.push(this._pebble(rng, p, sc));
          break;
        }
      }
    }
  }

  _pebble(rng, p, sc) {
    const m = new THREE.Mesh(makeShard(rng), this.mat);
    m.position.copy(p);
    m.scale.setScalar(sc);
    m.rotation.set(rng() * 6, rng() * 6, rng() * 6);
    m.userData = {
      spin: new THREE.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).multiplyScalar(0.25),
      phase: rng() * 6.283,
      baseY: p.y,
    };
    this.group.add(m);
    return m;
  }

  // portrait screens: move the pebbles that have an `atTall` spot into two
  // columns (the wide row doesn't fit a tall screen); back again when wide
  setPortrait(on) {
    if (this._portrait === on) return;
    this._portrait = on;
    for (const b of this.bubbles) {
      const spot = on ? b.def.atTall : b.def.at;
      if (!spot) continue;
      b.mesh.position.set(spot[0], spot[1], spot[2]);
      b.baseY = spot[1];
      if (b.halo) b.halo.position.copy(b.mesh.position);
    }
  }

  // index into PLAYGROUND, or -1
  setHovered(i) {
    this.hovered = i;
  }

  get bubbleMeshes() {
    return this.bubbles.map((b) => b.mesh);
  }

  update(progress, elapsed) {
    // Only present for the passage + threshold; skip rendering when invisible.
    const vis = THREE.MathUtils.smoothstep(progress, 0.46, 0.54);
    this.visibility = vis;
    this.group.visible = vis > 0.001;
    if (!this.group.visible) return;
    this.mat.opacity = vis * 0.34;
    this.mat.userData.glow.value = 0.62 + 0.06 * Math.sin(elapsed * 1.4);

    for (const m of this.shards) {
      const u = m.userData;
      m.rotation.x += u.spin.x * 0.01;
      m.rotation.y += u.spin.y * 0.01;
      m.position.y = u.baseY + Math.sin(elapsed * 0.4 + u.phase) * 0.16;
    }

    // content bubbles: gentle float; on hover they ease up in size + glow
    this.bubbles.forEach((b, i) => {
      const target = i === this.hovered ? 1 : 0;
      b.h += (target - b.h) * 0.1;
      const e = b.h * b.h * (3 - 2 * b.h); // smooth
      const s = b.base * (1 + 0.16 * e) * (1 + 0.02 * Math.sin(elapsed * 1.2 + b.phase));
      b.mesh.scale.set(s, s * 0.9, s);
      b.mesh.position.y = b.baseY + Math.sin(elapsed * 0.45 + b.phase) * 0.12;
      if (b.muted) {
        b.mat.opacity = vis * 0.34;
        b.mat.userData.glow.value = 0.62 + 0.06 * Math.sin(elapsed * 1.4 + b.phase);
        return;
      }
      // a slow, natural breathing glow (each on its own rhythm)
      const breath = 0.5 + 0.5 * Math.sin(elapsed * 1.1 + b.phase);
      b.mat.opacity = vis * (0.78 + 0.16 * e);
      b.mat.userData.glow.value = (1.15 + 0.25 * breath) * (1 + 0.45 * e);
      // halo of light around it, breathing with it
      b.halo.position.copy(b.mesh.position);
      const hs = s * (3.9 + 0.5 * breath + 1.0 * e);
      b.halo.scale.set(hs, hs, 1);
      b.halo.material.opacity = vis * (0.42 + 0.2 * breath + 0.25 * e);
    });
  }
}

// soft radial glow for the content bubbles' halos
function makeHaloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.18, "rgba(255,255,255,0.55)");
  grd.addColorStop(0.45, "rgba(255,255,255,0.16)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeShard(rng) {
  // a soft pebble: a sphere squashed per axis (no facets)
  const g = new THREE.SphereGeometry(0.6, 32, 20);
  const fx = 0.75 + rng() * 0.5, fy = 0.55 + rng() * 0.35, fz = 0.75 + rng() * 0.5;
  g.scale(fx, fy, fz);
  g.computeVertexNormals();
  return g;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
