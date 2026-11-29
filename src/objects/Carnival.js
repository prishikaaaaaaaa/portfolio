import * as THREE from "three";

// A far-off carnival on the river's far shore, behind the ghosts: a big Ferris
// wheel strung with warm bulbs (slowly turning), striped tents with glowing
// doorways and little flags, festoon lights strung between poles, all on a
// low dark shoreline. Built from simple shapes so it stays light to load.
//
// It's drawn without scene fog (it's far away and would vanish): instead
// update(vis) fades the whole thing — barely there in the haze while you glide
// in over the river, fully visible once the contact block appears.

const WARM = 0xffc785;
const WARM_HOT = 0xfff1d6;

function stripeTexture(a, b, n = 10) {
  const c = document.createElement("canvas");
  c.width = 256; c.height = 64;
  const g = c.getContext("2d");
  for (let i = 0; i < n; i++) {
    g.fillStyle = i % 2 ? a : b;
    g.fillRect((i * 256) / n, 0, 256 / n + 1, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  return t;
}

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

export class Carnival {
  constructor() {
    this.group = new THREE.Group();
    this.mats = []; // { m, base } — every material, faded together
    this.bulbs = []; // sprites that twinkle
    this._glow = glowTexture();

    const solid = (color, opts = {}) => {
      const m = new THREE.MeshStandardMaterial({
        color, roughness: 0.85, metalness: 0.05, transparent: true, opacity: 0, fog: false, ...opts,
      });
      this.mats.push({ m, base: 1 });
      return m;
    };
    const bulb = (pos, size, color = WARM) => {
      const m = new THREE.SpriteMaterial({
        map: this._glow, color, transparent: true, opacity: 0, depthWrite: false,
        blending: THREE.AdditiveBlending, fog: false,
      });
      const s = new THREE.Sprite(m);
      s.position.copy(pos);
      s.scale.setScalar(size);
      this.bulbs.push({ s, base: 1, phase: Math.random() * Math.PI * 2 });
      return s;
    };

    // ---- the far shore: a low, dark, softly lit landmass
    const shore = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 16), solid(0x141a2e, { emissive: new THREE.Color(0x0c0f1c) }));
    shore.scale.set(48, 1.1, 6); // runs past both edges of the screen
    shore.position.set(0, -0.55, 0);
    this.group.add(shore);

    // ---- the Ferris wheel
    const wheel = new THREE.Group();
    wheel.position.set(0, 5.2, 0);
    this.wheel = wheel;
    const R = 4;
    const frame = solid(0x3a2f4a, { emissive: new THREE.Color(0x2a1d30), emissiveIntensity: 0.6 });
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R, 0.07, 8, 96), frame));
    wheel.add(new THREE.Mesh(new THREE.TorusGeometry(R * 0.82, 0.04, 8, 96), frame));
    wheel.add(new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.5, 20), frame).rotateX(Math.PI / 2));
    const SPOKES = 16;
    this.cars = [];
    for (let i = 0; i < SPOKES; i++) {
      const a = (i / SPOKES) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, R, 6), frame);
      spoke.position.set(Math.cos(a) * R / 2, Math.sin(a) * R / 2, 0);
      spoke.rotation.z = a - Math.PI / 2;
      wheel.add(spoke);
      // a gondola hanging from the rim (kept upright in update)
      const car = new THREE.Group();
      car.position.set(Math.cos(a) * R, Math.sin(a) * R, 0);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.42, 0.36), solid(i % 2 ? 0x8a5ad1 : 0xe0a86a, {
        emissive: new THREE.Color(i % 2 ? 0x3a2060 : 0x6a3a14), emissiveIntensity: 0.7,
      }));
      body.position.y = -0.38;
      car.add(body);
      wheel.add(car);
      this.cars.push(car);
    }
    // bulbs round the rim and along every other spoke
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      wheel.add(bulb(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0.1), 0.42, i % 3 ? WARM : WARM_HOT));
    }
    for (let i = 0; i < SPOKES; i += 2) {
      const a = (i / SPOKES) * Math.PI * 2;
      for (let k = 1; k <= 3; k++) {
        wheel.add(bulb(new THREE.Vector3(Math.cos(a) * R * k / 4, Math.sin(a) * R * k / 4, 0.1), 0.3));
      }
    }
    wheel.add(bulb(new THREE.Vector3(0, 0, 0.3), 1.1, WARM_HOT)); // the hub
    this.group.add(wheel);
    // A-frame legs
    for (const sx of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 5.6, 8), frame);
      leg.position.set(sx * 1.35, 2.55, 0.25);
      leg.rotation.z = sx * 0.27;
      this.group.add(leg);
      const leg2 = leg.clone();
      leg2.position.z = -0.25;
      this.group.add(leg2);
    }

    // ---- striped tents with glowing doorways + little flags
    // tents all along the far shore, corner to corner (leaving room for the
    // wheel in the middle), in a gentle mix of sizes, depths and colours
    const PAL = [["#7b4fc4", 0xb48cff], ["#d9824a", 0xffc785], ["#c4567a", 0xff9ab8], ["#4f6fc4", 0x9ab4ff]];
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const tents = [];
    for (const side of [-1, 1]) {
      let x = 5.6;
      let k = side > 0 ? 1 : 0;
      while (x < 36) {
        const r = 1.1 + rnd() * 1.2;
        const [a, flag] = PAL[k++ % PAL.length];
        tents.push({ x: side * (x + r), z: -2.5 + rnd() * 4, r, h: 1.7 + r * 0.55, a, b: "#f3e3c8", flag });
        x += r * 2 + 0.8 + rnd() * 1.6;
      }
    }
    for (const t of tents) {
      const tex = stripeTexture(t.a, t.b, 14);
      const wallMat = solid(0xffffff, { map: tex, emissive: new THREE.Color(0x2a1c30), emissiveIntensity: 0.55 });
      const roofTex = tex.clone(); roofTex.needsUpdate = true;
      const roofMat = solid(0xffffff, { map: roofTex, emissive: new THREE.Color(0x2a1c30), emissiveIntensity: 0.55 });
      const wall = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, t.h * 0.45, 28, 1, true), wallMat);
      wall.position.set(t.x, t.h * 0.225, t.z);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(t.r * 1.12, t.h * 0.62, 28), roofMat);
      roof.position.set(t.x, t.h * 0.45 + t.h * 0.31, t.z);
      this.group.add(wall, roof);
      // flag pole + pennant
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), frame);
      pole.position.set(t.x, t.h * 0.76 + t.h * 0.31 + 0.3, t.z);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.3), solid(t.flag, { emissive: new THREE.Color(t.flag), emissiveIntensity: 0.35, side: THREE.DoubleSide }));
      flag.position.set(t.x + 0.3, pole.position.y + 0.3, t.z);
      this.group.add(pole, flag);
      // glowing doorway, facing the river
      this.group.add(bulb(new THREE.Vector3(t.x, t.h * 0.18, t.z + t.r + 0.05), t.r * 1.1, WARM));
      // bulbs round the eave
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        this.group.add(bulb(new THREE.Vector3(t.x + Math.cos(a) * t.r * 1.1, t.h * 0.46, t.z + Math.sin(a) * t.r * 1.1), 0.26));
      }
    }

    // ---- two carousels, one each side: a striped canopy on a glowing drum
    for (const cx of [-15.5, 17]) {
      const tex = stripeTexture("#c4567a", "#f3e3c8", 18);
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(2.6, 1.4, 32), solid(0xffffff, { map: tex, emissive: new THREE.Color(0x2a1c30), emissiveIntensity: 0.55 }));
      canopy.position.set(cx, 3.2, 1.8);
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 1.9, 32, 1, true), solid(0x2c2140, { emissive: new THREE.Color(0x40281a), emissiveIntensity: 0.6, side: THREE.DoubleSide }));
      drum.position.set(cx, 1.55, 1.8);
      this.group.add(canopy, drum);
      for (let i = 0; i < 20; i++) {
        const a = (i / 20) * Math.PI * 2;
        this.group.add(bulb(new THREE.Vector3(cx + Math.cos(a) * 2.6, 2.5, 1.8 + Math.sin(a) * 2.6), 0.3, i % 2 ? WARM : WARM_HOT));
      }
      this.group.add(bulb(new THREE.Vector3(cx, 1.4, 4.2), 2.6, 0xffb066)); // warm glow from inside
    }

    // ---- festoon lights strung between poles from one end to the other
    const poles = [];
    for (let x = -38; x <= 38; x += 4.2) if (Math.abs(x) > 4.6) poles.push(x);
    for (const x of poles) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.4, 6), frame);
      p.position.set(x, 1.2, 3.2);
      this.group.add(p);
    }
    for (let k = 0; k < poles.length - 1; k++) {
      const x0 = poles[k], x1 = poles[k + 1];
      if (x1 - x0 > 6) continue; // no string across the wheel's gap
      for (let i = 0; i <= 8; i++) {
        const t = i / 8;
        const sag = Math.sin(t * Math.PI) * 0.5;
        this.group.add(bulb(new THREE.Vector3(x0 + (x1 - x0) * t, 2.35 - sag, 3.2), 0.24, i % 2 ? WARM : 0xffa86a));
      }
    }

    // a warm light pooling on the fairground from the wheel's hub
    this.light = new THREE.PointLight(0xffb066, 0, 40, 1.4);
    this.light.position.set(0, 5, 3);
    this.group.add(this.light);
  }

  // vis: 0 (gone) .. 1 (fully visible)
  update(vis, elapsed) {
    this.group.visible = vis > 0.001;
    if (!this.group.visible) return;
    this.wheel.rotation.z = elapsed * 0.05; // slow turn
    for (const car of this.cars) car.rotation.z = -this.wheel.rotation.z; // gondolas stay upright
    for (const { m } of this.mats) m.opacity = vis;
    for (const b of this.bulbs) {
      const tw = 0.75 + 0.25 * Math.sin(elapsed * 1.6 + b.phase);
      b.s.material.opacity = vis * tw;
    }
    this.light.intensity = 40 * vis;
  }
}
