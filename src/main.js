import "./style.css";
import { initRotateGate } from "./ui/rotateGate.js";
import * as THREE from "three";

import { PALETTE, HERO_MODEL, PLAYGROUND } from "./config.js";
import { PERF, hasWebGL } from "./perf.js";
import { Panels } from "./ui/panels.js";
import { loadModelMesh } from "./loader/ModelLoader.js";
import { VirtualScroll } from "./scroll/VirtualScroll.js";
import { sampleCamera } from "./scroll/cameraPath.js";
import { createLighting } from "./world/Lighting.js";
import { createTerrain } from "./world/Terrain.js";
import { Dreamscape } from "./world/Dreamscape.js";
import { Fireflies } from "./world/Fireflies.js";
import { Stars } from "./world/Stars.js";
import { Lanterns } from "./world/Lanterns.js";
import { Grass } from "./world/Grass.js";
import { Landing } from "./objects/Landing.js";
import { Portal } from "./objects/Portal.js";
import { Mascot } from "./objects/Mascot.js";
import { createComposer } from "./post/Composer.js";
import { HUD } from "./ui/hud.js";
import { BubbleLabels } from "./ui/bubbleLabels.js";
import { sfx, resumeIfEnabled } from "./audio/sfx.js";
import { Preloader } from "./loader/Preloader.js";

// phones held upright: ask to turn sideways (the layout is made for wide screens)
initRotateGate();

const prefersReduced = PERF.reduced;

// ---------- WebGL fallback ----------
// No WebGL (or it's blocked) → show a static title card instead of a dead canvas.
if (!hasWebGL()) {
  showFallback();
  throw new Error("WebGL unavailable — showing fallback.");
}

function showFallback() {
  const pre = document.getElementById("preloader");
  if (pre) pre.style.display = "none";
  const hud = document.getElementById("hud");
  if (hud) {
    hud.innerHTML = `
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;
        align-items:center;justify-content:center;gap:14px;text-align:center;
        padding:0 24px;">
        <div style="font-size:clamp(28px,6vw,54px);letter-spacing:.14em;">STUDIO</div>
        <div style="color:var(--ice-dim);max-width:46ch;line-height:1.7;">
          This portfolio is a real-time 3D experience. Your browser or device
          couldn't start WebGL — try a recent Chrome, Edge, Safari or Firefox.
        </div>
      </div>`;
    hud.classList.add("ready");
  }
}

// ---------- Renderer ----------
const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false, // SMAA handles AA in post
  powerPreference: "high-performance",
  stencil: false,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, PERF.dprCap));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.localClippingEnabled = true; // lets the portal stand on the ground (cut below it)
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

// ---------- Scene / camera ----------
const scene = new THREE.Scene();
scene.background = new THREE.Color(PALETTE.bg);
scene.fog = new THREE.FogExp2(PALETTE.fog, 0.055);

// Minimal night-space journey: a near-black starry sky over the island and the
// water (passage, portal); the finale lifts to a deep violet night before the
// loop's white blink.
const _bgDark = new THREE.Color(0x060a18);
const _bgLight = new THREE.Color(0x1d1838);
const _fogDark = new THREE.Color(0x0a1024);
const _fogLight = new THREE.Color(0x2c2650);
const _bgLanding = new THREE.Color(0x050a16); // deep night-space sky for the landing
const veilEl = document.getElementById("veil");
const glowVeilEl = document.getElementById("glowveil");

const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);
camera.position.set(0, 1.2, 6.4);

// ---------- World ----------
const lights = createLighting(scene, renderer);
const baseLight = {
  hemi: lights.hemi.intensity, key: lights.key.intensity,
  rim: lights.rim.intensity, fill: lights.fill.intensity,
};
const terrain = createTerrain();
scene.add(terrain);
// grass meadow over the ground beyond the landing
const grass = new Grass();
scene.add(grass.group);

// Landing diorama (island, creatures, flowers, water, fireflies)
const landing = new Landing(renderer);
scene.add(landing.group);

const dreamscape = new Dreamscape();
scene.add(dreamscape.group);

const stars = new Stars();
scene.add(stars.group);

// far-off floating lantern bubbles all round the passage + threshold sky
const lanterns = new Lanterns();
scene.add(lanterns.group);

const fireflies = new Fireflies();
scene.add(fireflies.group);

const portal = new Portal();
scene.add(portal.group);

const mascot = new Mascot();
scene.add(mascot.group);
// like the landing: only the small fireflies + ghosts glint in the river; the
// big glass pebbles and point-sprite stars would mirror as large blurry circles
mascot.hideFromReflection([stars.group, fireflies.group, dreamscape.group, lanterns.group]);

// ---------- Post ----------
const { composer, chroma, bloom } = createComposer(renderer, scene, camera);
const baseBloom = { intensity: bloom.intensity, threshold: bloom.luminanceMaterial.threshold };

// ---------- UI / scroll / audio ----------
const preloader = new Preloader();
const hud = new HUD((on) => sfx.setEnabled(on));
hud.setSound(sfx.enabled); // remembered from earlier / the side pages
hud.onBeat = () => sfx.beat(); // a soft chime as each new chapter begins
resumeIfEnabled();
let sfxLastP = 0;
let glowingBubbles = null;
const panels = new Panels();
const bubbleLabels = new BubbleLabels();

// game-style instruction: pops up in the lower centre the moment the warm
// dive light has faded and stays for the whole passage; fades out as the
// threshold begins (and comes back if you scroll back into the passage)
const hintEl = document.createElement("div");
hintEl.className = "explore-hint";
const touchOnly = window.matchMedia("(hover: none)").matches;
hintEl.innerHTML = `<span class="explore-hint__txt">${touchOnly ? "Tap a pebble" : "Hover around to find more"}</span>`;
document.body.appendChild(hintEl);
let hintShown = false;
// the warm dive light is fully gone by here: bubble names only after this
const WARM_GONE = 0.54;
const THRESHOLD_START = 0.62;
const PORTAL_CROSSED = 0.824; // the camera is through the portal's core: meadow -> river
const vscroll = new VirtualScroll();
if (import.meta.env.DEV) window.__vs = vscroll; // dev-only: lets tooling jump the timeline

// The finale shows the big ghost creature, then dissolves it into warm points
// sampled from the same model.
if (HERO_MODEL.path) {
  mascot.loadCreature(HERO_MODEL.path);
  loadModelMesh(HERO_MODEL.path)
    .then((mesh) => mascot.setSourceMesh(mesh))
    .catch((err) => console.warn("Centerpiece model load failed, keeping placeholder:", err));
}

// loading manager -> preloader
THREE.DefaultLoadingManager.onProgress = (_u, loaded, total) => {
  preloader.setProgress(total ? loaded / total : 0.5);
};

// ---------- Resize ----------
function onResize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
  dreamscape.setPortrait(w / h < 0.85); // pebbles in two columns on tall screens
  mascot.setAspect(w / h);
}
window.addEventListener("resize", onResize);
dreamscape.setPortrait(window.innerWidth / window.innerHeight < 0.85);
mascot.setAspect(window.innerWidth / window.innerHeight);

// ---------- Pointer (subtle landing parallax) ----------
const pointer = { x: 0, y: 0 };
const setPointer = (e) => {
  pointer.x = (e.clientX / window.innerWidth) * 2 - 1;   // -1 (left) .. 1 (right)
  pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;  // +1 (top) .. -1 (bottom)
};
window.addEventListener("pointermove", (e) => {
  // touch: a swipe is a scroll, not a "look" — only taps move the pointer
  if (e.pointerType === "touch") return;
  setPointer(e);
});
window.addEventListener("pointerdown", setPointer); // taps (touch) aim at what was tapped
let landingVis = 1;

// ---------- Look-around (passage + threshold) ----------
// The camera's gaze follows the cursor everywhere, even small moves: the
// cursor's position aims the view (up to ~45° left/right, ~25° up/down) with a
// quick, smooth follow. Keep pushing into the left/right edge and the view keeps
// turning that way, all the way round (360°). While the cursor is on a content
// bubble the view holds still, so its card stays put under the cursor.
const look = { yaw: 0, vel: 0, off: 0, pitch: 0, lock: 0, last: 0 };
const _Y = new THREE.Vector3(0, 1, 0);
const _lookDir = new THREE.Vector3();
const _lookRight = new THREE.Vector3();
const raycaster = new THREE.Raycaster();
const _ndc = new THREE.Vector2();
let hovered = -1;

// Clicking a bubble that links somewhere (e.g. Work Experience): a warm glow
// washes over the screen, we remember where you were, and the page opens.
// Coming back drops you at the same spot in the passage.
let leavingAt = -1;
// (coming back with the browser's Back button can restore this page as it
// was — clear the glow so it isn't stuck covering the scene)
window.addEventListener("pageshow", (e) => { if (e.persisted) leavingAt = -1; });
let armed = -1; // touch: the pebble whose card the first tap showed
// which pebble is under the pointer right now (taps can land before the next
// frame has updated `hovered`)
const pickBubble = () => {
  if (!dreamscape.group.visible || (dreamscape.visibility || 0) < 0.5) return -1;
  _ndc.set(pointer.x, pointer.y);
  raycaster.setFromCamera(_ndc, camera);
  const hits = raycaster.intersectObjects(dreamscape.bubbleMeshes, false);
  const i = hits.length ? hits[0].object.userData.bubbleIndex : -1;
  return i >= 0 && PLAYGROUND[i] && PLAYGROUND[i].tag === false ? -1 : i;
};
window.addEventListener("click", () => {
  if (leavingAt >= 0) return;
  const hit = touchOnly ? pickBubble() : hovered;
  if (hit < 0) { armed = -1; return; }
  // touch screens: first tap shows the pebble's card, a second tap opens it
  if (touchOnly && armed !== hit) { armed = hit; return; }
  hovered = hit;
  const def = PLAYGROUND[hovered];
  if (!def || !def.href) return;
  leavingAt = performance.now();
  sfx.open();
  try { sessionStorage.setItem("resumeProgress", String(vscroll.progress)); } catch (e) {}
  setTimeout(() => { window.location.href = def.href; }, 650);
});

// ---------- Loop ----------
const clock = new THREE.Clock();
const _camPos = new THREE.Vector3();
const _camTarget = new THREE.Vector3();
let started = false;
let lastP = 0;
let flashStart = -10; // seconds; drives the loop-seam white dissolve

// Keep the frame rate up on weaker phones/laptops: watch how long frames take
// and, if they're slow, render at a slightly lower resolution (and back up
// when there's headroom). Starts after the first seconds (loading is jerky).
const dyn = { dpr: renderer.getPixelRatio(), max: renderer.getPixelRatio(), min: Math.min(renderer.getPixelRatio(), PERF.dprMin), acc: 0, n: 0, lastT: 0 };
function adaptResolution(time, elapsed) {
  const ft = dyn.lastT ? time - dyn.lastT : 0;
  dyn.lastT = time;
  if (elapsed < 5 || document.hidden || ft <= 0 || ft > 250) return;
  dyn.acc += ft; dyn.n++;
  if (dyn.n < 40) return;
  const avg = dyn.acc / dyn.n;
  dyn.acc = dyn.n = 0;
  let next = dyn.dpr;
  if (avg > 21 && dyn.dpr > dyn.min) next = Math.max(dyn.min, dyn.dpr - 0.15);      // under ~48 fps
  else if (avg < 12 && dyn.dpr < dyn.max) next = Math.min(dyn.max, dyn.dpr + 0.1); // lots of headroom
  if (Math.abs(next - dyn.dpr) > 0.001) {
    dyn.dpr = next;
    renderer.setPixelRatio(next);
    composer.setSize(window.innerWidth, window.innerHeight);
  }
}

let lastFrameT = 0;
function frame(time) {
  requestAnimationFrame(frame);
  const elapsed = clock.getElapsedTime();
  const dt = clock.getDelta();
  // real time since the last frame (s), for frame-rate independent easing
  const fdt = lastFrameT ? Math.min(0.1, (time - lastFrameT) / 1000) : 1 / 60;
  lastFrameT = time;
  adaptResolution(time, elapsed);

  vscroll.raf(time);
  const p = vscroll.progress;

  // camera along the scroll path.
  // At the loop seam the progress jumps (1→0); snap the camera then (it's hidden
  // behind the opaque veil) so it doesn't fly back across the whole scene.
  const fovPath = sampleCamera(p, _camPos, _camTarget);
  // portrait phones / tablets: past the landing, widen the view so the scene
  // keeps (most of) its widescreen width — the side pebbles and side ghosts stay
  // in frame instead of falling off the edges
  const portraitK = THREE.MathUtils.clamp(Math.pow(1.6 / camera.aspect, 0.8), 1, 2.4);
  const widen = 1 + (portraitK - 1) * (1 - landingVis);
  // ...and over the river tilt up a little more, so the waterline + ghosts sit
  // low in the tall frame (as on desktop) instead of mid-screen
  _camTarget.y += ((widen - 1) / 1.4) * 0.9 * THREE.MathUtils.smoothstep(p, 0.84, 0.93);
  const fov = widen > 1.001
    ? THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(fovPath) / 2) * widen))
    : fovPath;
  // keep the landing's widescreen framing on narrower windows: pull back
  const narrow = Math.max(1, 1.7 / camera.aspect);
  _camPos.sub(_camTarget).multiplyScalar(1 + (narrow - 1) * landingVis).add(_camTarget);
  // very subtle cursor parallax on the landing so its 3D depth reads
  _camPos.x += pointer.x * 0.22 * landingVis;
  _camPos.y += pointer.y * 0.1 * landingVis;
  // look-around: rotate the gaze about the camera by the (smoothed) cursor
  // (no look-around on touch screens: swipes scroll, and the wider portrait
  // view already shows every pebble)
  const exploreW = THREE.MathUtils.smoothstep(p, 0.47, 0.53) * (1 - THREE.MathUtils.smoothstep(p, 0.74, 0.8));
  const lookW = touchOnly ? 0 : exploreW;
  const lookDt = Math.min(0.05, Math.max(0, elapsed - look.last));
  look.last = elapsed;
  if (lookW > 0.0005) {
    // hold still while a bubble is hovered (eased, so it never jolts)
    look.lock += ((hovered >= 0 ? 1 : 0) - look.lock) * (1 - Math.exp(-14 * lookDt));
    const free = 1 - look.lock;
    const follow = (1 - Math.exp(-7 * lookDt)) * free; // quick, frame-rate independent ease
    // direct aim from the cursor position (gain < 1 so a bubble you move
    // toward drifts toward the cursor instead of running away from it)
    look.off += (-pointer.x * 0.8 - look.off) * follow;
    look.pitch += (pointer.y * 0.42 - look.pitch) * follow;
    // near the left/right edge: keep turning, for the full 360°
    const edgeX = Math.sign(pointer.x) * THREE.MathUtils.smoothstep(Math.abs(pointer.x), 0.72, 1.0);
    look.vel += (-edgeX * 1.7 * free - look.vel) * (1 - Math.exp(-5 * lookDt)); // up to ~100°/s
    look.yaw += look.vel * lookDt;
    look.yaw = Math.atan2(Math.sin(look.yaw), Math.cos(look.yaw)); // keep in −π..π
    // as the section ends the gaze eases back to the path (shortest way round)
    const total = look.yaw + look.off;
    const yaw = Math.atan2(Math.sin(total), Math.cos(total)) * lookW;
    const pitch = look.pitch * lookW;
    _lookDir.copy(_camTarget).sub(_camPos).applyAxisAngle(_Y, yaw);
    _lookRight.crossVectors(_lookDir, _Y).normalize();
    _lookDir.applyAxisAngle(_lookRight, pitch);
    _camTarget.copy(_camPos).add(_lookDir);
  } else {
    look.yaw = 0; look.vel = 0; look.off = 0; look.pitch = 0;
  }
  const wrapped = Math.abs(p - lastP) > 0.4;
  // same feel as before at 60 fps, but no extra sluggishness when frames drop
  const camEase = 1 - Math.pow(1 - PERF.cameraEase, fdt * 60);
  camera.position.lerp(_camPos, wrapped ? 1 : camEase);
  camera.lookAt(_camTarget);
  camera.updateMatrixWorld(); // fresh for this frame's hover raycast + card placement
  lastP = p;
  if (Math.abs(camera.fov - fov) > 0.01) {
    camera.fov += (fov - camera.fov) * (1 - Math.pow(0.9, fdt * 60));
    camera.updateProjectionMatrix();
  }

  // scene element states
  landingVis = landing.update(p, elapsed);
  // the old snowy terrain + bright studio lights don't belong in the dark
  // landing scene: hide/dim them while it's on screen
  // the meadow gives way to the river at the Spirit scene (under the portal whiteout)
  terrain.visible = landingVis < 0.01 && p < PORTAL_CROSSED; // meadow up to the portal, river once you're through it
  grass.group.visible = terrain.visible;
  const dim = 1 - landingVis * 0.92;
  lights.hemi.intensity = baseLight.hemi * dim;
  lights.key.intensity = baseLight.key * dim;
  lights.rim.intensity = baseLight.rim * dim;
  lights.fill.intensity = baseLight.fill * dim;
  // on the landing, bloom only catches true highlights (eyes, droplets,
  // fireflies) so the characters stay readable; exposure lifts the whole scene
  bloom.intensity = baseBloom.intensity * (1 + 0.15 * landingVis);
  bloom.luminanceMaterial.threshold = baseBloom.threshold + 0.3 * landingVis;
  renderer.toneMappingExposure = 1.05 + 0.25 * landingVis;
  stars.update(camera, elapsed);
  lanterns.update(p, elapsed, camera, renderer);
  dreamscape.update(p, elapsed);
  if (p >= PORTAL_CROSSED) dreamscape.group.visible = false; // river scene: fireflies only
  // (only the glowing pebbles light the grass beneath them)
  if (grass.group.visible) grass.update(elapsed, glowingBubbles || (glowingBubbles = dreamscape.bubbles.filter((b) => !b.muted)), dreamscape.visibility || 0);
  // hover the content bubbles (only while exploring the passage + threshold)
  let hit = -1;
  // no names while the warm dive light is on screen
  if (p >= WARM_GONE && p < PORTAL_CROSSED && exploreW > 0.3 && dreamscape.visibility > 0.5) {
    _ndc.set(pointer.x, pointer.y);
    raycaster.setFromCamera(_ndc, camera);
    const hits = raycaster.intersectObjects(dreamscape.bubbleMeshes, false);
    if (hits.length) hit = hits[0].object.userData.bubbleIndex;
    if (hit >= 0 && PLAYGROUND[hit] && PLAYGROUND[hit].tag === false) hit = -1; // tagless pebbles
  }
  if (hit !== hovered) {
    hovered = hit;
    dreamscape.setHovered(hit);
    document.body.style.cursor = hit >= 0 ? "pointer" : "";
    if (hit >= 0) sfx.hover(hit); // each bubble has its own note
  }
  bubbleLabels.update(camera, dreamscape.bubbles, hovered);
  // the whole passage, once the warm light has gone, until the threshold
  const showHint = p >= WARM_GONE && p < THRESHOLD_START;
  if (showHint !== hintShown) {
    hintShown = showHint;
    hintEl.classList.toggle("show", showHint);
    if (showHint) sfx.hint();
  }
  // a rising shimmer as the warm dive light begins (scrolling forward)
  if (sfxLastP < 0.455 && p >= 0.455 && p - sfxLastP < 0.2) sfx.dive();
  sfxLastP = p;
  // the drifting swarm fades out under the portal whiteout: over the river only a
  // few landing-style fireflies fly (see Mascot)
  fireflies.update(elapsed, landingVis, THREE.MathUtils.smoothstep(p, 0.80, 0.83));
  portal.update(p, elapsed);
  mascot.update(p, elapsed, PORTAL_CROSSED);

  // fog thickens through the passage; toward the end the whole scene LIFTS from
  // the dark hero sky to a bright arctic fog so the finale reads light, not void.
  const passage = THREE.MathUtils.smoothstep(p, 0.44, 0.62);
  const lift = THREE.MathUtils.smoothstep(p, 0.80, 0.96);
  scene.background.copy(_bgDark).lerp(_bgLight, lift).lerp(_bgLanding, landingVis);
  scene.fog.color.copy(_fogDark).lerp(_fogLight, lift).lerp(_bgLanding, landingVis);
  scene.fog.density = 0.055 + passage * 0.03 + lift * 0.02;
  mascot.setHorizon(scene.fog.color);

  // veil: whites out near the end (vOut); on the loop wrap it snaps opaque and
  // fades back over ~0.8s, so the seam is a soft white dissolve while the resting
  // top of the page still shows the hero (veil = 0 at p=0 when not wrapping).
  const vOut = THREE.MathUtils.smoothstep(p, 0.95, 1.0);
  if (wrapped) flashStart = elapsed;
  const flash = Math.max(0, Math.min(1, 1 - (elapsed - flashStart) / 0.8));
  veilEl.style.opacity = Math.max(vOut, flash).toFixed(3);
  // the camera dives through the big creature's warm glow on the way out of the
  // landing: a warm amber bloom covers the hand-off to the passage
  const dive = THREE.MathUtils.smoothstep(p, 0.46, 0.495) * (1 - THREE.MathUtils.smoothstep(p, 0.505, 0.54));
  const leaving = leavingAt >= 0 ? Math.min(1, (performance.now() - leavingAt) / 600) : 0;
  glowVeilEl.style.opacity = Math.max(dive * 0.6, leaving * leaving * (3 - 2 * leaving)).toFixed(3);

  // scroll velocity -> chromatic aberration stress
  const v = Math.min(1, Math.abs(vscroll.velocity) * 0.015);
  const base = 0.0016, max = 0.012;
  chroma.offset = base + (max - base) * v;

  // terrain noise time (if needed later)
  if (terrain.material.userData.shader) {
    terrain.material.userData.shader.uniforms.uTime.value = elapsed;
  }

  // UI
  hud.update(p);
  panels.update(p);
  preloader.tick();

  composer.render(dt);
}

// ---------- Boot ----------
requestAnimationFrame(frame);

// Give the GPU a couple of frames to compile, then reveal.
let warm = 0;
function warmup() {
  warm++;
  if (warm > 6) {
    // returning from another page: pick up where you left off
    let resume = null;
    try {
      resume = sessionStorage.getItem("resumeProgress");
      sessionStorage.removeItem("resumeProgress");
    } catch (e) {}
    if (resume !== null && !Number.isNaN(parseFloat(resume))) vscroll.jumpTo(parseFloat(resume));
    preloader.finish(() => {
      hud.ready();
      started = true;
    });
  } else {
    requestAnimationFrame(warmup);
  }
}
requestAnimationFrame(warmup);

// expose for debugging
window.__app = { scene, camera, renderer, landing, vscroll, composer, frame, dreamscape, look };
