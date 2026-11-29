import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { Reflector } from "three/examples/jsm/objects/Reflector.js";

// Landing diorama, rebuilt in 3D from the reference render: a mossy island on
// dark reflective water, the big glowing creature, three small creatures, the
// yellow flower cluster, three cyan droplets, plus 2-3 fireflies roaming the page.
// Animation is deliberately minimal: glow breathing, tiny bobs, a gentle sway.

const MODELS = {
  island: "models/island.glb",
  creature: "models/creature.glb",
  small: "models/small.glb",
  flowers: "models/flowers.glb",
};

// The whole island arrangement is built at this size, then scaled up as one.
const DIORAMA_SCALE = 1.5;

// Placement in diorama units (island centred on the origin, water at y = 0).
// `h` = target height, `w` = target width; y is lifted onto the moss surface.
const LAYOUT = {
  island: { w: 3.7, pos: [0.05, -0.1, 0] },
  creature: { h: 1.3, pos: [-0.02, 0.12, -0.15] },
  smalls: [
    { h: 0.3, pos: [-0.8, 0.17, 0.25], ry: 0.25 },   // left, beside the flowers
    { h: 0.36, pos: [0.55, 0.05, 0.62], ry: -0.15 }, // front right
    { h: 0.17, pos: [0.8, 0.13, 0.38], ry: -0.35 },  // tiny one, far right
  ],
  flowers: { h: 1.5, pos: [-1.0, 0.08, -0.05] },
  droplets: [
    [0.3, 1.42, -0.1],
    [0.27, 1.32, -0.12],
    [0.4, 1.25, -0.08],
  ],
};

const GHOST_OPACITY = 0.68; // softly translucent body; edges glow up to solid
const GLOW_COLOR = 0x7fcfff; // halo / rim / creature light tint

export class Landing {
  constructor(renderer) {
    this.group = new THREE.Group();
    this.group.name = "landing";
    // the island arrangement (scaled as one); water, sky glow + fireflies stay outside
    this.diorama = new THREE.Group();
    this.diorama.scale.setScalar(DIORAMA_SCALE);
    this.group.add(this.diorama);

    this.loader = new GLTFLoader();
    this.ghostMats = []; // { uGlow, phase }
    this.halos = []; // { s, base, phase }
    this.bobs = []; // { obj, baseY, amp, phase }
    this.flowers = null;
    this.ready = false;

    this._glowTex = makeGlowTexture();
    this._buildSky();
    this._buildWater();
    this._buildLights();
    this._buildDroplets();
    this._buildFireflies();
    this._load();
  }

  // ---------- atmosphere: deep teal/indigo night glow behind the island
  _buildSky() {
    const glow = (color, opacity, pos, sx, sy) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this._glowTex,
          color,
          transparent: true,
          opacity,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          fog: false,
        })
      );
      s.position.set(...pos);
      s.scale.set(sx, sy, 1);
      this.group.add(s);
      return s;
    };
    // minimal night-space sky: the stars do most of the work (see Stars.js);
    // just a faint deep-blue haze low behind the island so it doesn't float in a void
    glow(0x16305e, 0.55, [0, 1.6, -9], 26, 9);
    glow(0x1b3f6e, 0.35, [0, 0.6, -6.5], 18, 3.5);
  }

  // ---------- water: real reflection, teal-tinted + faded to black with distance
  _buildWater() {
    const geo = new THREE.PlaneGeometry(80, 80);
    this.water = new Reflector(geo, {
      clipBias: 0.003,
      textureWidth: Math.round(window.innerWidth * 0.35),
      textureHeight: Math.round(window.innerHeight * 0.35),
      color: 0x6f9e92, // teal water tint
    });
    // Reflector's overlay blend keeps bright reflections bright; the water should
    // be a dim, teal-tinted mirror, so multiply instead.
    this.water.material.fragmentShader = this.water.material.fragmentShader.replace(
      "gl_FragColor = vec4( blendOverlay( base.rgb, color ), 1.0 );",
      "gl_FragColor = vec4( base.rgb * color * 0.62, 1.0 );"
    );
    this.water.rotation.x = -Math.PI / 2;
    this.group.add(this.water);

    // radial fade overlay: clear near the island, blending into the twilight
    // horizon colour far away (not black, so there's no dark band at the horizon)
    const fade = new THREE.Mesh(
      new THREE.PlaneGeometry(80, 80),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          uInner: { value: 3.9 },
          uOuter: { value: 14 },
          uColor: { value: new THREE.Color(0x050a16) }, // = landing sky, so no horizon seam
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
          uniform vec3 uColor;
          varying vec2 vXZ;
          void main() {
            // stretch so the far water (behind the island) fades sooner
            vec2 d = vec2(vXZ.x * 0.8, vXZ.y < 0.0 ? vXZ.y * 1.6 : vXZ.y);
            float a = smoothstep(uInner, uOuter, length(d));
            gl_FragColor = vec4(uColor, a);
            #include <colorspace_fragment>
          }`,
      })
    );
    fade.rotation.x = -Math.PI / 2;
    fade.position.y = 0.002;
    this.group.add(fade);
  }

  // NB: light `distance` is in world units and isn't scaled by the diorama,
  // so these are sized for the 1.5x arrangement.
  _buildLights() {
    // warm, soft key light from the front-left: gives everything clear, cheerful
    // shape and colour (the characters' faces read instead of melting into glow)
    this.keyLight = new THREE.DirectionalLight(0xfff1dc, 2.9);
    this.keyLight.position.set(-3, 6, 7);
    this.keyLight.target.position.set(0, 1, 0);
    this.group.add(this.keyLight, this.keyLight.target);

    // the big creature throws a cyan-white pool of light on the moss
    this.creatureLight = new THREE.PointLight(0xffb066, 1.0, 5, 2);
    this.diorama.add(this.creatureLight);

    // softer glow from behind it, lighting the moss at its back
    this.backLight = new THREE.PointLight(0xffa458, 0.5, 5, 2);
    this.diorama.add(this.backLight);

    // warm golden side light so the flowers pop
    this.warmLight = new THREE.DirectionalLight(0xffcf7a, 0.9);
    this.warmLight.position.set(-4.5, 4.5, 3.8);
    this.warmLight.target.position.set(-1.5, 0.9, 0);
    this.group.add(this.warmLight, this.warmLight.target);

    // cool rim light from behind to outline the moss and creatures
    this.rimLight = new THREE.DirectionalLight(0x6cc8ff, 1.2);
    this.rimLight.position.set(2, 3, -6);
    this.group.add(this.rimLight);

    // bright sky-blue / moss-green ambient so nothing sinks into murk
    this.fill = new THREE.HemisphereLight(0xa6dcff, 0x2a5a40, 0.7);
    this.group.add(this.fill);
  }

  // the three small cyan droplets floating above the creature
  _buildDroplets() {
    this.droplets = LAYOUT.droplets.map((p, i) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this._glowTex,
          color: 0x4fd8ff,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      s.scale.setScalar(0.08 - i * 0.008);
      s.position.set(...p);
      this.diorama.add(s);
      return { s, base: new THREE.Vector3(...p), phase: i * 2.1 };
    });
  }

  // 2-3 glowing insects that roam freely around the landing page
  _buildFireflies() {
    this.flies = [];
    const rng = mulberry32(4242);
    for (let i = 0; i < 3; i++) {
      const g = new THREE.Group();
      const halo = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this._glowTex,
          color: 0xffd23f,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      halo.scale.setScalar(0.24);
      const core = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: this._glowTex,
          color: 0xfffbe0,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      core.scale.setScalar(0.055);
      const light = new THREE.PointLight(0xffc94a, 1.0, 2.6, 2);
      g.add(halo, core, light);
      this.group.add(g);
      this.flies.push({
        g,
        halo,
        core,
        light,
        p: Array.from({ length: 7 }, () => rng() * Math.PI * 2),
        speed: 0.75 + rng() * 0.5,
      });
    }
  }

  async _load() {
    const [island, creature, small, flowers] = await Promise.all(
      Object.values(MODELS).map((u) =>
        this.loader.loadAsync(u).catch((e) => {
          console.warn("Landing model failed:", u, e);
          return null;
        })
      )
    );

    if (island) {
      const h = fit(island.scene, { width: LAYOUT.island.w });
      h.position.set(...LAYOUT.island.pos);
      h.scale.y = 1.25; // a little chunkier than the model, like the render
      matte(island.scene, 0.75);
      // push the moss toward a rich, saturated teal-green
      tint(island.scene, 0.58, 1.36, 1.16);
      this.diorama.add(h);
      this._island = h;
      this.group.updateMatrixWorld(true);
    }

    // seat an object on the moss: raycast down onto the island at its x/z,
    // then sink it by a fraction of its height (the render hides their bases)
    const seat = (holder, height, sink) => {
      const y = this._surfaceY(holder.position.x, holder.position.z);
      if (y !== null) holder.position.y = y - height * sink;
    };

    if (creature) {
      const cfg = LAYOUT.creature;
      const h = fit(creature.scene, { height: cfg.h });
      h.position.set(...cfg.pos);
      seat(h, cfg.h, 0.08);
      this._ghost(creature.scene, 0);
      this.diorama.add(h);
      // warm light from inside the see-through body pools onto the moss around it
      this.creatureLight.position.set(h.position.x, h.position.y + cfg.h * 0.25, h.position.z + 0.15);
      this.backLight.position.set(h.position.x, h.position.y + cfg.h * 0.45, h.position.z - 0.5);
      this.bobs.push({ obj: h, baseY: h.position.y, amp: 0.008, phase: 0 });
    }

    if (small) {
      LAYOUT.smalls.forEach((cfg, i) => {
        const inst = small.scene.clone(true);
        const h = fit(inst, { height: cfg.h });
        h.position.set(...cfg.pos);
        h.rotation.y = cfg.ry;
        seat(h, cfg.h, 0.12);
        const phase = 1.3 + i * 1.7;
        this._ghost(inst, phase);
        this.diorama.add(h);
        // each little one throws its own small pool of warm light on the moss
        const l = new THREE.PointLight(0xffb066, 0.45 * (cfg.h / 0.3), 2.4, 2);
        l.position.set(h.position.x, h.position.y + cfg.h * 0.3, h.position.z);
        this.diorama.add(l);
        this.bobs.push({ obj: h, baseY: h.position.y, amp: 0.01, phase: 0.9 + i * 1.4 });
      });
    }

    if (flowers) {
      const h = fit(flowers.scene, { height: LAYOUT.flowers.h });
      h.position.set(...LAYOUT.flowers.pos);
      seat(h, LAYOUT.flowers.h, 0.04);
      matte(flowers.scene, 0.35);
      tint(flowers.scene, 1.12, 1.05, 0.86); // brighter, sunnier yellow
      this.flowers = h;
      this.diorama.add(h);
    }

    this.ready = true;
  }

  // highest island surface point under (x, z) in diorama space, or null
  _surfaceY(x, z) {
    if (!this._island) return null;
    if (!this._ray) this._ray = new THREE.Raycaster();
    const origin = this.diorama.localToWorld(new THREE.Vector3(x, 10, z));
    this._ray.set(origin, new THREE.Vector3(0, -1, 0));
    const hit = this._ray.intersectObject(this._island, true)[0];
    return hit ? this.diorama.worldToLocal(hit.point.clone()).y : null;
  }

  // soft light halo around a creature: a camera-facing glow behind its body,
  // so the body itself hides the centre and the light spills around the edges
  _halo(holder, height, opacity, phase, spread = 2.6) {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this._glowTex,
        color: GLOW_COLOR,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    s.scale.set(height * spread, height * spread * 0.88, 1);
    s.position.set(holder.position.x, holder.position.y + height * 0.5, holder.position.z - 0.05);
    this.diorama.add(s);
    this.halos.push({ s, base: opacity, phase });
  }

  // Ghost creatures: 85% transparent bodies lit by a warm inner glow that is
  // brightest at the silhouette (light spilling out through the edges). The
  // black eyes stay solid so the faces read.
  _ghost(root, phase) {
    root.traverse((o) => {
      if (!o.isMesh) return;
      const src = o.material;
      const mat = new THREE.MeshStandardMaterial({
        map: src.map || null,
        normalMap: src.normalMap || null,
        color: 0xfff1e0,
        metalness: 0,
        roughness: 0.5,
        envMapIntensity: 0.4,
        transparent: true,
        opacity: GHOST_OPACITY,
        depthWrite: false,
      });
      const uGlow = { value: 1 };
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uGlow = uGlow;
        shader.fragmentShader = "uniform float uGlow;\n" + shader.fragmentShader.replace(
          "#include <dithering_fragment>",
          /* glsl */ `#include <dithering_fragment>
          float ndv = saturate(dot(normalize(normal), normalize(vViewPosition)));
          float rim = pow(1.0 - ndv, 1.8);
          vec3 warm = vec3(1.0, 0.7, 0.38);
          // warm light through the whole body, strongest at the edges
          gl_FragColor.rgb = gl_FragColor.rgb * 0.6 + warm * (0.6 + 2.6 * rim) * uGlow;
          gl_FragColor.a = clamp(opacity + rim * 0.85 * uGlow, 0.0, 1.0);
          ${src.map ? `
          vec3 eyeTc = texture2D( map, vMapUv ).rgb;
          float eye = smoothstep(0.12, 0.3, (eyeTc.g + eyeTc.b) * 0.5 - eyeTc.r);
          gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.012, 0.012, 0.018), eye); // black eyes
          gl_FragColor.a = max(gl_FragColor.a, eye * 0.95);` : ""}`
        );
      };
      o.material = mat;
      o.renderOrder = 2; // after the island + water, so they show through
      this.ghostMats.push({ uGlow, phase });
    });
  }

  // progress: overall scroll 0..1; returns visibility so the caller can dim
  // the global lights while the landing is on screen.
  update(progress, elapsed) {
    const vis = 1 - THREE.MathUtils.smoothstep(progress, 0.4, 0.5);
    this.group.visible = vis > 0.01;
    if (!this.group.visible) return vis;

    // slow glow breathing (body, halo and the light it throws all together)
    for (const g of this.ghostMats) {
      g.uGlow.value = 0.85 + 0.15 * Math.sin(elapsed * 1.4 + g.phase);
    }
    for (const h of this.halos) {
      h.s.material.opacity = h.base * (0.8 + 0.2 * Math.sin(elapsed * 1.4 + h.phase));
    }
    const breathe = 0.88 + 0.12 * Math.sin(elapsed * 1.4);
    this.creatureLight.intensity = 1.0 * breathe;
    this.backLight.intensity = 0.5 * breathe;

    // tiny bobs
    for (const b of this.bobs) {
      b.obj.position.y = b.baseY + Math.sin(elapsed * 1.1 + b.phase) * b.amp;
    }

    // flowers sway very gently from their base
    if (this.flowers) {
      this.flowers.rotation.z = Math.sin(elapsed * 0.7) * 0.018;
      this.flowers.rotation.x = Math.sin(elapsed * 0.5 + 1.2) * 0.01;
    }

    // droplets hover in place
    for (const d of this.droplets) {
      d.s.position.y = d.base.y + Math.sin(elapsed * 0.9 + d.phase) * 0.03;
      d.s.material.opacity = 0.75 + 0.25 * Math.sin(elapsed * 1.7 + d.phase);
    }

    // fireflies: wandering paths across the whole frame + soft blinking
    for (const f of this.flies) {
      const t = elapsed * f.speed;
      const [a, b, c, d, e, g, h] = f.p;
      f.g.position.set(
        4.2 * Math.sin(t * 0.13 + a) + 0.9 * Math.sin(t * 0.41 + b),
        1.7 + 1.2 * Math.sin(t * 0.21 + c) + 0.3 * Math.sin(t * 0.87 + d),
        0.9 + 1.6 * Math.sin(t * 0.17 + e) + 0.35 * Math.sin(t * 0.63 + g)
      );
      const blink = 0.55 + 0.45 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.9 + h), 3);
      f.halo.material.opacity = blink;
      f.core.material.opacity = 0.6 + 0.4 * blink;
      f.light.intensity = 1.0 * blink;
    }

    return vis;
  }
}

// The generator exported the island and flowers as fully metallic, which made
// them mirror the dark scene and turn gray. They're organic: make them matte.
// Self-illumination from their own texture keeps the real teal / yellow vivid
// in the dark scene, instead of whatever the coloured lights make of it.
function matte(root, selfLit = 0) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    for (const m of mats) {
      m.metalness = 0;
      m.metalnessMap = null;
      m.roughness = 0.9;
      m.envMapIntensity = 0.4;
      if (selfLit > 0 && m.map) {
        m.emissive = new THREE.Color(0xffffff);
        m.emissiveMap = m.map;
        m.emissiveIntensity = selfLit;
      }
      m.needsUpdate = true;
    }
  });
}

// multiply a model's texture colour (values > 1 brighten / saturate)
function tint(root, r, g, b) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => {
      m.color.setRGB(r, g, b);
      if (m.emissiveMap) m.emissive.setRGB(r, g, b);
    });
  });
}

// scale a model to a target height/width, then sit it on y = 0, centred in x/z
function fit(root, { height, width }) {
  const box = new THREE.Box3().setFromObject(root);
  const size = box.getSize(new THREE.Vector3());
  const s = height ? height / (size.y || 1) : width / (Math.max(size.x, size.z) || 1);
  root.scale.multiplyScalar(s);
  const b2 = new THREE.Box3().setFromObject(root);
  const c = b2.getCenter(new THREE.Vector3());
  root.position.x -= c.x;
  root.position.z -= c.z;
  root.position.y -= b2.min.y;
  const holder = new THREE.Group();
  holder.add(root);
  return holder;
}

function makeGlowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.2, "rgba(255,255,255,0.75)");
  grad.addColorStop(0.5, "rgba(255,255,255,0.18)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
