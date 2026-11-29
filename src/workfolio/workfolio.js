import "../experience/experience.css"; // shared HUD, back link, warm veil
import "../illustrations/illustrations.css"; // shared up-close view
import "./workfolio.css";
import { createLightbox } from "../ui/lightbox.js";
import * as THREE from "three";
import { cloudTexture } from "../world/cloudTexture.js";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { EffectComposer, RenderPass, EffectPass, BloomEffect, VignetteEffect, NoiseEffect, BlendFunction } from "postprocessing";
import { WORKFOLIO } from "../config.js";
import { PERF } from "../perf.js";
import { Stars } from "../world/Stars.js";
import { initSidePage } from "../ui/sidePage.js";
import { sfx } from "../audio/sfx.js";

// Workfolio: three floating islands in the portfolio's night sky, one for each
// chapter of work. They bob gently
// and fireflies drift around.
// Hover an island for its card; click to step closer; click again / Esc to
// step back.

// ---------- renderer / scene ----------
const canvas = document.getElementById("wf-canvas");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PERF.dprCap));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x060a18);
scene.fog = new THREE.FogExp2(0x0a1024, 0.028);

const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 200);
const HOME = { pos: new THREE.Vector3(0, 1.9, 12.5), target: new THREE.Vector3(0, 0.35, 0) };
camera.position.copy(HOME.pos);

// lights: cool moonlight from above, warm key from the front, cool rim behind
scene.add(new THREE.HemisphereLight(0x8fa6d8, 0x1a1230, 0.7));
const key = new THREE.DirectionalLight(0xffd6a0, 1.5);
key.position.set(-4, 6, 8);
scene.add(key);
const rim = new THREE.DirectionalLight(0x7f8fe8, 0.9);
rim.position.set(3, 4, -8);
scene.add(rim);

const stars = new Stars();
scene.add(stars.group);

// ---------- post ----------
const composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType });
composer.addPass(new RenderPass(scene, camera));
const bloom = new BloomEffect({ intensity: PERF.bloomIntensity * 0.95, luminanceThreshold: 0.5, luminanceSmoothing: 0.3, mipmapBlur: true, radius: 0.7 });
const vignette = new VignetteEffect({ offset: 0.3, darkness: 0.62 });
const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY, premultiply: true });
noise.blendMode.opacity.value = 0.18;
composer.addPass(new EffectPass(camera, bloom, vignette, noise));

// ---------- helpers ----------
function haloTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d");
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,0.9)");
  grd.addColorStop(0.2, "rgba(255,255,255,0.45)");
  grd.addColorStop(0.5, "rgba(255,255,255,0.12)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const HALO = haloTexture();

// where each island floats (left → right in the order the chapters happened)
const SLOTS = [
  { pos: new THREE.Vector3(-5.0, -0.25, -0.4), rotY: 0.32, phase: 0.0 },
  { pos: new THREE.Vector3(0.0, 0.5, -1.6), rotY: 0.0, phase: 2.1 },
  { pos: new THREE.Vector3(5.0, -0.15, -0.4), rotY: -0.32, phase: 4.2 },
];
// on tall (portrait) screens the three islands stack top → bottom instead,
// staggered a little left / right, so each stays big enough to see
const SLOTS_WIDE = SLOTS.map((sl) => sl.pos.clone());
const SLOTS_TALL = [
  new THREE.Vector3(-0.7, 4.3, -0.6),
  new THREE.Vector3(0.8, 0.35, -1.2),
  new THREE.Vector3(-0.6, -3.7, -0.6),
];
const ISLAND_HEIGHT = 3.6; // world units, top of the grass to the tip
const FOCUS_TURN = 0.75; // up close, each island turns ~¾ toward its work on the right

// ---------- islands ----------
const islands = WORKFOLIO.map((def, i) => {
  const slot = SLOTS[i];
  const root = new THREE.Group(); // bobbing + hover lift
  root.position.copy(slot.pos);
  scene.add(root);
  const holder = new THREE.Group(); // the model, scaled + centred
  holder.rotation.y = slot.rotY;
  root.add(holder);

  const glow = new THREE.Color(def.glow);
  // a big soft glow behind the island in its own colour, and a smaller one
  // under the tip, so each world reads as its own little light source
  const back = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO, color: glow, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  back.scale.setScalar(6);
  back.position.set(0, 0.4, -1.2);
  back.renderOrder = -0.5;
  root.add(back);
  const tip = new THREE.Sprite(new THREE.SpriteMaterial({ map: HALO, color: glow, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
  tip.scale.setScalar(0.9);
  tip.position.set(0, -ISLAND_HEIGHT * 0.42, 0.2);
  root.add(tip);
  const light = new THREE.PointLight(glow, 6, 7, 1.6);
  light.position.set(0, ISLAND_HEIGHT * 0.25, 1.2);
  root.add(light);

  return { def, i, slot, root, holder, back, tip, light, glow, meshes: [], hover: 0, focus: 0, loaded: false };
});

// ---------- fireflies ----------
const FF_N = PERF.tier === "low" ? 70 : 140;
const ffPos = new Float32Array(FF_N * 3);
const ffSeed = new Float32Array(FF_N);
for (let k = 0; k < FF_N; k++) {
  ffPos[k * 3 + 0] = (Math.random() - 0.5) * 18;
  ffPos[k * 3 + 1] = -2.6 + Math.random() * 6.2;
  ffPos[k * 3 + 2] = -5 + Math.random() * 8;
  ffSeed[k] = Math.random();
}
const ffGeo = new THREE.BufferGeometry();
ffGeo.setAttribute("position", new THREE.BufferAttribute(ffPos, 3));
ffGeo.setAttribute("aSeed", new THREE.BufferAttribute(ffSeed, 1));
const ffU = { uTime: { value: 0 }, uColor: { value: new THREE.Color(0xffd23f) } };
const fireflies = new THREE.Points(ffGeo, new THREE.ShaderMaterial({
  uniforms: ffU,
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  vertexShader: /* glsl */ `
    attribute float aSeed;
    uniform float uTime;
    varying float vA;
    void main() {
      float t = uTime * (0.25 + aSeed * 0.25) + aSeed * 40.0;
      vec3 p = position + vec3(sin(t) * 0.6, sin(t * 1.3 + 1.7) * 0.35, cos(t * 0.8) * 0.6);
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      float blink = smoothstep(-0.3, 1.0, sin(uTime * (0.8 + aSeed) + aSeed * 30.0));
      vA = 0.25 + 0.75 * blink;
      gl_PointSize = (24.0 + aSeed * 16.0) * (0.6 + 0.4 * blink) * (4.0 / -mv.z);
      gl_Position = projectionMatrix * mv;
    }`,
  fragmentShader: /* glsl */ `
    uniform vec3 uColor;
    varying float vA;
    void main() {
      float d = length(gl_PointCoord - 0.5);
      if (d > 0.5) discard;
      float a = smoothstep(0.5, 0.0, d);
      a = a * a * 0.7 + smoothstep(0.14, 0.0, d);
      gl_FragColor = vec4(uColor * (1.0 + smoothstep(0.12, 0.0, d)), a * vA);
    }`,
}));
fireflies.frustumCulled = false;
scene.add(fireflies);

// ---------- clouds ----------
// A moonlit sea of clouds below the islands (like the reference: islands
// floating above the clouds), a softer bank behind them, and a few wisps in
// front. Each cloud is a soft painted billboard; the ones near an island pick
// up a little of its glow so they feel lit by it.
const CLOUD_TEX = [11, 47, 83, 131, 197].map(cloudTexture);
const cloudBase = new THREE.Color(0x6a70a8); // moonlit indigo
const clouds = [];
const lowTier = PERF.tier === "low";
function addCloud(x, y, z, w, opacity, speed) {
  const tint = cloudBase.clone();
  // pick up the glow of the nearest island
  let best = 1e9, glowCol = null;
  SLOTS.forEach((sl, i) => {
    const d = Math.hypot(x - sl.pos.x, (y - sl.pos.y) * 1.4, (z - sl.pos.z) * 0.6);
    if (d < best) { best = d; glowCol = new THREE.Color(WORKFOLIO[i].glow); }
  });
  tint.lerp(glowCol, 0.45 * Math.max(0, 1 - best / 7));
  // further away = dimmer, so the layers read with depth
  tint.multiplyScalar(THREE.MathUtils.mapLinear(Math.max(-16, Math.min(6, z)), -16, 6, 0.45, 0.85));
  const mat = new THREE.SpriteMaterial({
    map: CLOUD_TEX[clouds.length % CLOUD_TEX.length],
    color: tint,
    transparent: true,
    opacity,
    depthWrite: false,
    fog: true,
  });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(w, w * 0.5, 1);
  sp.position.set(x, y, z);
  sp.userData = { speed, base: y, phase: Math.random() * 6.28, opacity };
  scene.add(sp);
  clouds.push(sp);
}
const R = (a, b) => a + Math.random() * (b - a);
// the sea below: layered from far to near, thick enough to read as a floor
// rows from far to near, each row's clouds spread across with a little jitter
const rows = lowTier
  ? [[-15, 9, -2.6], [-10, 9, -3.4], [-5, 8, -4.0], [0, 8, -4.4], [4, 7, -4.6]]
  : [[-16, 12, -2.4], [-12, 12, -3.0], [-8, 11, -3.6], [-4, 11, -4.0], [0, 10, -4.4], [3.5, 9, -4.6], [6, 8, -4.7]];
rows.forEach(([z, n, y]) => {
  for (let k = 0; k < n; k++) {
    const x = -22 + (44 * (k + Math.random() * 0.8)) / n;
    addCloud(x, y + R(-0.4, 0.5), z + R(-1.2, 1.2), R(6, 10), R(0.82, 0.95), R(0.05, 0.12));
  }
});
// puffs hugging the islands' tips, so they rest in the clouds
SLOTS.forEach((sl) => {
  for (let k = 0; k < (lowTier ? 2 : 4); k++) addCloud(sl.pos.x + R(-2.2, 2.2), sl.pos.y - R(2.2, 2.9), sl.pos.z + R(-0.6, 1.6), R(3.5, 5.5), R(0.8, 0.92), R(0.04, 0.09));
});
// a few towering clouds far behind, between and around the islands
for (let k = 0; k < (lowTier ? 8 : 16); k++) addCloud(R(-22, 22), R(-0.5, 3.5), R(-18, -10), R(8, 14), R(0.45, 0.65), R(0.03, 0.07));
// a few thin wisps drifting in front, low so they never hide the islands
for (let k = 0; k < (lowTier ? 4 : 7); k++) addCloud(R(-14, 14), R(-4.0, -3.0), R(5, 8), R(5, 8), R(0.3, 0.45), R(0.1, 0.2));

// ---------- load the island models ----------
const loader = new GLTFLoader();
const loadingEl = document.getElementById("wf-loading");
let toLoad = islands.length;
const doneOne = () => { if (--toLoad <= 0) arrive(); };

islands.forEach((isl) => {
  loader.load(
    isl.def.model,
    (gltf) => {
      const model = gltf.scene;
      // centre it and scale it to a common height
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const centre = box.getCenter(new THREE.Vector3());
      const s = ISLAND_HEIGHT / size.y;
      model.position.sub(centre).multiplyScalar(s);
      model.scale.setScalar(s);
      model.traverse((o) => {
        if (!o.isMesh) return;
        o.userData.island = isl.i;
        isl.meshes.push(o);
        const m = o.material;
        if (m && m.map) {
          // the painted textures carry their own lantern glow: let a little of
          // it shine on its own so the islands read at night
          m.emissive = new THREE.Color(0xffffff);
          m.emissiveMap = m.map;
          m.emissiveIntensity = 0.22;
          m.roughness = Math.max(m.roughness ?? 1, 0.75);
          m.metalness = 0;
          m.userData.baseEmissive = 0.22;
        }
      });
      isl.holder.add(model);
      isl.loaded = true;
      doneOne();
    },
    undefined,
    () => { doneOne(); } // a missing model shouldn't block the page
  );
});

// ---------- cards ----------
const cardsEl = document.getElementById("wf-cards");
// each hover card takes its island's colour: garden green, ember orange, festival violet
const CARD_THEME = ["#9be07a", "#ff9a4a", "#b48cff"];
const cards = islands.map((isl, i) => {
  const el = document.createElement("div");
  el.className = "wfcard";
  el.style.setProperty("--tc", CARD_THEME[i] || `#${isl.glow.getHexString()}`);
  el.innerHTML =
    `<div class="wfcard__t">${isl.def.name}</div>` +
    `<div class="wfcard__c">${isl.def.place}</div>` +
    `<p class="wfcard__l">${isl.def.line}</p>` +
    (window.matchMedia("(hover: none)").matches
      ? `<div class="wfcard__cta"><span class="wfcard__in">Tap again to step closer →</span><span class="wfcard__out">Tap anywhere to step back</span></div>`
      : `<div class="wfcard__cta"><span class="wfcard__in">Click to step closer →</span><span class="wfcard__out">Click anywhere to step back</span></div>`);
  el.style.setProperty("--glow", `#${isl.glow.getHexString()}`);
  cardsEl.appendChild(el);
  return el;
});

// ---------- the portfolio panel (stepping closer to an island) ----------
// The island glides to the left, turned to face right, and that chapter's
// work fills a scrolling panel on the right. Images open up close.
const panel = document.getElementById("wf-panel");
const panelBody = document.getElementById("wf-panel-body");
const lbEl = document.getElementById("lightbox");
const lbSrcs = []; // refilled for whichever island is open
const openWork = createLightbox(lbSrcs, {
  onOpen: () => sfx.open(),
  onStep: () => sfx.page(),
  onClose: () => sfx.back(),
});
let panelFor = -1;

// a catalogue (Naturitik Care): just the packaging spreads, one after another
// straight on the panel (no headings, captions or backdrop), each opening up
// close on click
function catalogueHTML(d, pf) {
  let h = `<div class="nc">`;
  pf.chapters.forEach((c) => c.spreads.forEach((sp) => {
    const n = lbSrcs.push(`${pf.dir}${sp.img}.webp`) - 1;
    h += `<button class="wf-work" type="button" data-n="${n}" aria-label="Open ${sp.products.join(", ")}"><img src="${pf.dir}${sp.img}.webp" alt="" loading="lazy" draggable="false" /></button>`;
  }));
  h += `</div>`;
  return h;
}

// folders (Tessarakt): three coloured folders stacked like a filing pile; the
// first holds a project, the others wait for theirs. Click a folder's tab to
// open it. Inside: the project's days, each with groups of image rows; the
// images in a row share one height (flex by aspect ratio); w sets a lone
// image's width as a share of the row.
function foldersHTML(d, pf) {
  let dir = pf.dir; // each folder can keep its images in its own place (f.dir)
  const tile = (it) => {
    const n = lbSrcs.push(`${dir}${it.f}.webp`) - 1;
    return `<button class="wf-work fd-img${it.cut ? " fd-img--cut" : ""}${it.hero ? " fd-img--hero" : ""}" type="button" data-n="${n}" style="${it.w ? `flex:0 0 ${it.w * 100}% !important` : `flex:${it.ar} 1 0`};aspect-ratio:${it.ar}" aria-label="Open image">` +
      `<img src="${dir}${it.f}.webp" alt="" loading="lazy" draggable="false" /></button>`;
  };
  let h = `<div class="fd-stack">`;
  pf.folders.forEach((f, k) => {
    const num = String(k + 1).padStart(2, "0");
    const empty = !f.days; // a folder opens only once it has work in it
    h += `<section class="fd${empty ? " fd--empty" : ""}${f.name ? " fd--named" : ""}" style="--fc:${f.color};--fa:${f.accent || f.color};${f.labelColor ? `--la:${f.labelColor};` : ""}z-index:${10 - k}">` +
      `<button class="fd__tab" type="button" aria-expanded="false"${empty ? " disabled" : ""}>` +
      `<span class="fd__num">${num}</span>` +
      `<span class="fd__name">${f.name || "More work on its way"}</span>` +
      `<span class="fd__meta">${f.meta ? f.meta + (empty ? " · designs coming soon" : "") : "Coming soon"}</span>` +
      `<span class="fd__chev" aria-hidden="true">${empty ? "" : "+"}</span></button>`;
    if (!empty) {
      dir = f.dir || pf.dir;
      h += `<div class="fd__body"><div class="fd__inner"><p class="fd__intro">${f.intro}</p>`;
      f.days.forEach((day) => {
        h += `<section class="fd-day"${day.accent ? ` style="--da:${day.accent}"` : ""}><div class="fd-day__head"><span class="fd-day__label">${day.label}</span>` +
          `<h3 class="fd-day__name">${day.name}</h3><span class="fd-day__line">${day.line}</span></div>`;
        day.groups.forEach((g) => {
          h += `<div class="fd-group"><h4 class="wf-sec__t">${g.label}</h4>` +
            g.rows.map((row) => `<div class="fd-row">${row.map(tile).join("")}</div>`).join("") + `</div>`;
        });
        h += `</section>`;
      });
      if (f.credits) {
        h += `<dl class="fd-credits">` +
          f.credits.map((c) => `<div><dt>${c.k}</dt><dd>${c.v}</dd></div>`).join("") + `</dl>`;
      }
      h += `</div></div>`;
    }
    h += `</section>`;
  });
  h += `</div>`;
  return h;
}
function wireFolders() {
  panelBody.querySelectorAll(".fd:not(.fd--empty) .fd__tab").forEach((tab) => {
    tab.addEventListener("click", () => {
      const fd = tab.parentElement;
      const open = !fd.classList.contains("open");
      // another folder that's open snaps shut at once (no fold animation), so
      // the page doesn't shift under the one being opened
      panelBody.querySelectorAll(".fd.open").forEach((o) => {
        if (o === fd) return;
        o.classList.add("fd--snap");
        o.classList.remove("open");
        o.querySelector(".fd__tab").setAttribute("aria-expanded", "false");
        void o.offsetHeight;
        o.classList.remove("fd--snap");
      });
      fd.classList.toggle("open", open);
      tab.setAttribute("aria-expanded", String(open));
      open ? sfx.open() : sfx.back();
      // start the opened folder from its top: its name and event details
      // (it is still unfolding, so the panel can't scroll that far yet: keep
      // easing toward its top for as long as the unfold runs)
      if (open) {
        const t0 = performance.now();
        const pin = (now) => {
          const top = fd.getBoundingClientRect().top - panelBody.getBoundingClientRect().top + panelBody.scrollTop - 28;
          const want = Math.max(0, top);
          panelBody.scrollTop += (want - panelBody.scrollTop) * 0.22;
          if (now - t0 < 900 && fd.classList.contains("open")) requestAnimationFrame(pin);
        };
        requestAnimationFrame(pin);
        // and once the unfold has finished, land exactly on it
        setTimeout(() => {
          if (!fd.classList.contains("open")) return;
          const top = fd.getBoundingClientRect().top - panelBody.getBoundingClientRect().top + panelBody.scrollTop - 28;
          panelBody.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
        }, 650);
      }
    });
    tab.addEventListener("mouseenter", () => sfx.tick());
  });
}

function fillPanel(i) {
  const isl = islands[i], d = isl.def, pf = d.portfolio;
  panel.style.setProperty("--glow", `#${isl.glow.getHexString()}`);
  panel.style.setProperty("--tc", CARD_THEME[i] || `#${isl.glow.getHexString()}`); // island colour theme
  panel.classList.toggle("short", !pf); // no work yet: the panel just fits its words
  panel.classList.toggle("is-catalogue", !!(pf && pf.kind === "catalogue"));
  lbSrcs.length = 0;
  // every island's work opens with the same header: chapter, company, a few words
  let html =
    `<header class="wf-panel__head">` +
    `<h2 class="wf-panel__t">${pf ? pf.title : d.place}</h2>` +
    `<p class="wf-panel__intro">${pf ? pf.intro : d.line}</p>` +
    `</header>`;
  if (pf && pf.kind === "catalogue") {
    html += catalogueHTML(d, pf);
  } else if (pf && pf.kind === "folders") {
    html += foldersHTML(d, pf);
  } else if (pf) {
    pf.sections.forEach((s) => {
      html += `<section class="wf-sec"><h3 class="wf-sec__t">${s.name}</h3>`;
      s.images.forEach((f) => {
        const n = lbSrcs.push(`${pf.dir}${f}.webp`) - 1;
        html += `<button class="wf-work" type="button" data-n="${n}" aria-label="Open ${s.name} image"><img src="${pf.dir}${f}.webp" alt="" loading="lazy" draggable="false" /></button>`;
      });
      html += `</section>`;
    });
  } else {
    html += `<p class="wf-panel__soon">The work from this chapter is on its way.</p>`;
  }
  panelBody.innerHTML = html;
  panelBody.scrollTop = 0;
  panelBody.querySelectorAll(".wf-work").forEach((b) => {
    b.addEventListener("click", () => openWork(+b.dataset.n));
    b.addEventListener("mouseenter", () => sfx.tick());
  });
  wireFolders();
  panelFor = i;
}
document.getElementById("wf-panel-back").addEventListener("click", () => { focused = -1; });

// ---------- interaction ----------
const pointer = new THREE.Vector2(0, 0);
const ndc = new THREE.Vector2(-9, -9);
const raycaster = new THREE.Raycaster();
let hovered = -1;
let focused = -1;
const touchOnly = window.matchMedia("(hover: none)").matches;
if (touchOnly) document.getElementById("wf-hint").innerHTML = "Tap an island · <b>tap again</b> to step closer";

window.addEventListener("pointermove", (e) => {
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  // over the work panel or an up-close image, the islands behind don't react
  if (e.target.closest && e.target.closest("#wf-panel, #lightbox")) ndc.set(-9, -9);
  else ndc.copy(pointer);
});
window.addEventListener("pointerleave", () => ndc.set(-9, -9));

function pick(clientX, clientY) {
  ndc.set((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const all = islands.flatMap((i) => i.meshes);
  const hit = raycaster.intersectObjects(all, false)[0];
  return hit ? hit.object.userData.island : -1;
}

canvas.addEventListener("click", (e) => {
  const i = pick(e.clientX, e.clientY);
  if (focused >= 0) { focused = i >= 0 && i !== focused ? i : -1; return; }
  if (i < 0) return;
  if (touchOnly && hovered !== i) { hovered = i; return; } // first tap shows the card
  focused = i;
});
window.addEventListener("keydown", (e) => {
  if (!lbEl.hidden) return; // the up-close view has the keys
  if (e.key === "Escape") focused = -1;
  if (e.key === "ArrowRight") focused = Math.min(islands.length - 1, focused + 1);
  if (e.key === "ArrowLeft") focused = focused <= 0 ? -1 : focused - 1;
});

// ---------- resize ----------
function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  composer.setSize(w, h);
  camera.aspect = w / h;
  // portrait phones / tablets: stack the islands; otherwise side by side
  const tall = camera.aspect < 0.85;
  SLOTS.forEach((sl, i) => sl.pos.copy(tall ? SLOTS_TALL[i] : SLOTS_WIDE[i]));
  // widen the view just enough that all the islands fit on any screen shape
  // (side by side: half-width of the trio ≈ 7.8 units, 12.9 away; stacked:
  // one island's half-width ≈ 3.3)
  const tanHalfW = tall ? 3.3 / 12.9 : 7.8 / 12.9;
  // stacked: also fit the whole stack's height (top island's crown to the
  // bottom island's tip ≈ 6.9 units above / below the middle, 12.9 away)
  const tanHalfV = Math.max(tanHalfW / camera.aspect, tall ? 6.9 / 12.9 : 0);
  camera.fov = Math.max(35, THREE.MathUtils.radToDeg(2 * Math.atan(tanHalfV)));
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

// ---------- arrival / leaving ----------
let ready = false;
function arrive() {
  if (ready) return;
  ready = true;
  loadingEl.classList.add("hide");
  requestAnimationFrame(() => document.body.classList.add("ready"));
}
setTimeout(arrive, 12000); // never leave the visitor stuck behind the veil

document.getElementById("back").addEventListener("click", (e) => {
  e.preventDefault();
  document.body.classList.add("leaving");
  setTimeout(() => { window.location.href = "./"; }, 600);
});
window.addEventListener("pageshow", (e) => { if (e.persisted) document.body.classList.remove("leaving"); });

// ---------- loop ----------
const clock = new THREE.Clock();
const camPos = new THREE.Vector3().copy(HOME.pos);
const camTarget = new THREE.Vector3().copy(HOME.target);
const wantPos = new THREE.Vector3();
const wantTarget = new THREE.Vector3();
const tmp = new THREE.Vector3();
const reduced = PERF.reduced;
let sfxHover = -1, sfxFocus = -1;
initSidePage({ idx: "02", label: "Workfolio", grain: false });

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const t = clock.elapsedTime;

  // hover (not while a card is pinned by focus)
  let hit = -1;
  if (ready && ndc.x > -2) {
    raycaster.setFromCamera(ndc, camera);
    const h = raycaster.intersectObjects(islands.flatMap((i) => i.meshes), false)[0];
    hit = h ? h.object.userData.island : -1;
  }
  if (!touchOnly) hovered = hit;
  // sounds: each island has its own note; stepping in / back has a whoosh
  if (hovered !== sfxHover) { if (hovered >= 0) sfx.hover(hovered * 3 + 1); sfxHover = hovered; }
  if (focused !== sfxFocus) { focused >= 0 ? sfx.open() : sfx.back(); sfxFocus = focused; }
  canvas.style.cursor = hit >= 0 || focused >= 0 ? "pointer" : "";

  // islands: bob, sway, lift on hover, glow up when chosen
  const k = 1 - Math.exp(-dt * 6);
  islands.forEach((isl) => {
    const on = isl.i === hovered || isl.i === focused ? 1 : 0;
    isl.hover += (on - isl.hover) * k;
    isl.focus += ((isl.i === focused ? 1 : 0) - isl.focus) * k;
    const dim = focused >= 0 && isl.i !== focused ? 1 : 0;
    const bob = reduced ? 0 : Math.sin(t * 0.6 + isl.slot.phase) * 0.14;
    isl.root.position.set(isl.slot.pos.x, isl.slot.pos.y + bob + isl.hover * 0.18, isl.slot.pos.z);
    // up close it turns three-quarters to the right, toward its work
    isl.holder.rotation.y = THREE.MathUtils.lerp(isl.slot.rotY, isl.def.focusTurn ?? FOCUS_TURN, isl.focus) +
      (reduced ? 0 : Math.sin(t * 0.22 + isl.slot.phase) * 0.14) + isl.focus * 0.1 * Math.sin(t * 0.3);
    isl.root.scale.setScalar(1 + isl.hover * 0.04);
    const breath = 0.5 + 0.5 * Math.sin(t * 1.1 + isl.slot.phase);
    isl.back.material.opacity = (0.13 + 0.04 * breath + 0.12 * isl.hover) * (1 - 0.6 * dim);
    isl.tip.material.opacity = 0.3 + 0.15 * breath + 0.2 * isl.hover;
    isl.light.intensity = (5 + 2 * breath + 6 * isl.hover) * (1 - 0.6 * dim);
    isl.meshes.forEach((m) => {
      const mat = m.material;
      if (mat && mat.userData.baseEmissive != null) mat.emissiveIntensity = mat.userData.baseEmissive * (1 + 0.6 * isl.hover) * (1 - 0.45 * dim);
    });
  });

  // camera: home view with a little cursor parallax, or stepped close to the
  // chosen island
  if (focused >= 0) {
    const isl = islands[focused];
    // from a little above, so you look down onto the island's world, framed
    // in the left part of the screen (lower left), its work panel on the right.
    // On a phone it sits at the top, the panel below it.
    const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const tanW = tanV * camera.aspect;
    const narrow = window.innerWidth < 760 && window.innerHeight > window.innerWidth; // upright small screens only
    const R = 2.4, HALF_H = 2.0; // the island's half-width / half-height, roughly
    let dist, ox, oy, rise = 0.34;
    if (narrow) {
      dist = Math.max(R / (0.9 * tanW), HALF_H / (0.5 * tanV));
      ox = 0; oy = -0.78 * dist * tanV; // island in the top half
      rise = 0.62; // and still seen from above
    } else {
      dist = Math.max(R / (0.41 * tanW), HALF_H / (0.74 * tanV));
      ox = 0.53 * dist * tanW; // island centred about a quarter of the way in
      oy = 0.12 * dist * tanV; // and a touch below the middle
    }
    wantTarget.copy(isl.root.position).add(tmp.set(ox, oy + 0.3, 0));
    wantPos.copy(wantTarget).add(tmp.set(pointer.x * 0.5, dist * rise + pointer.y * 0.25, dist * 0.94));
  } else {
    wantTarget.copy(HOME.target);
    wantPos.copy(HOME.pos).add(tmp.set(pointer.x * 0.9, pointer.y * 0.45, 0));
  }
  const ck = reduced ? 1 : 1 - Math.exp(-dt * 2.4);
  camPos.lerp(wantPos, ck);
  camTarget.lerp(wantTarget, ck);
  camera.position.copy(camPos);
  camera.lookAt(camTarget);
  camera.updateMatrixWorld();

  // cards: only while hovering (once you step closer, the work panel takes over)
  const show = focused >= 0 ? -1 : hovered;
  islands.forEach((isl, i) => {
    const el = cards[i];
    const on = i === show && ready;
    el.classList.toggle("show", on);
    if (!on && !el.classList.contains("show")) return;
    const w = el.offsetWidth || 300;
    tmp.copy(isl.root.position).add(new THREE.Vector3(0, ISLAND_HEIGHT * 0.5, 0)).project(camera);
    const x = (tmp.x * 0.5 + 0.5) * window.innerWidth;
    const y = (-tmp.y * 0.5 + 0.5) * window.innerHeight;
    el.style.left = `${Math.min(window.innerWidth - w / 2 - 16, Math.max(w / 2 + 16, x))}px`;
    el.style.top = `${Math.max(el.offsetHeight + 90, y)}px`;
  });
  document.body.classList.toggle("wf-focused", focused >= 0);
  // the work panel follows whichever island is up close
  if (focused >= 0 && focused !== panelFor) fillPanel(focused);
  const panelOn = focused >= 0;
  if (panel.classList.contains("open") !== panelOn) {
    panel.classList.toggle("open", panelOn);
    panel.setAttribute("aria-hidden", panelOn ? "false" : "true");
    if (!panelOn) panelFor = -1;
  }

  ffU.uTime.value = t;
  // clouds drift slowly sideways (wrapping round) and breathe up and down
  if (!reduced) {
    clouds.forEach((c) => {
      const u = c.userData;
      c.position.x += u.speed * dt;
      if (c.position.x > 24) c.position.x = -24;
      c.position.y = u.base + Math.sin(t * 0.15 + u.phase) * 0.12;
    });
  }
  stars.update(camera, t);

  composer.render(dt);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

window.__wf = { scene, camera, islands, renderer };
