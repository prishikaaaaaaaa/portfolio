import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

// The props as real 3D models. One transparent WebGL canvas covers the
// window; each prop is drawn into the rectangle of its own tile (scissored
// viewports), so the tiles stay ordinary buttons for hover, focus and click.
//
//  · the whole board leans a little toward the cursor, wherever it is
//  · hovering a prop turns it all the way round: sweep the cursor from the
//    left edge of its tile to the right edge for a full 360°
//  · on touch screens, drag across a prop to spin it
//  · up close (focus), the same prop fills a big stage in the lightbox: sweep
//    across it to turn it, or drag to spin it freely
//
// Until a model has loaded, the tile keeps showing its painted image.

const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const TAU = Math.PI * 2;

// a view's pose: where it's turned to, eased toward where it should be
const pose = () => ({ spin: 0, spinTarget: 0, tilt: 0, tiltTarget: 0, hover: false, u: 0.5, v: 0.5, drag: null });

// pointer + touch handling shared by the tiles and the up-close stage:
// hovering sweeps a full turn across the element; dragging spins it freely
function bindTurn(el, s, { dragWithMouse = false } = {}) {
  const at = (x, y) => {
    const r = el.getBoundingClientRect();
    s.u = Math.min(1, Math.max(0, (x - r.left) / r.width));
    s.v = Math.min(1, Math.max(0, (y - r.top) / r.height));
  };
  el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") { s.hover = true; at(e.clientX, e.clientY); } });
  el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") { s.hover = false; s.drag = null; } });
  el.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && !dragWithMouse) return;
    s.drag = { x: e.clientX, s: s.spinTarget, moved: false };
    if (dragWithMouse) el.setPointerCapture?.(e.pointerId);
  });
  el.addEventListener("pointermove", (e) => {
    if (s.drag) {
      const r = el.getBoundingClientRect();
      const dx = e.clientX - s.drag.x;
      if (Math.abs(dx) > 3) s.drag.moved = true;
      s.spinTarget = s.drag.s + (dx / r.width) * TAU;
    } else if (e.pointerType === "mouse") at(e.clientX, e.clientY);
  });
  const end = () => { if (s.drag) { s.base = s.spinTarget - (s.u - 0.5) * TAU; s.drag = null; } };
  el.addEventListener("pointerup", end);
  el.addEventListener("pointercancel", end);
}

export function startProps3D(tiles, { onSpin } = {}) {
  // tiles: [{ el (the button), model (url), yaw (radians the painted view faces), elev }]
  const canvas = document.createElement("canvas");
  canvas.className = "ga-3d";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  } catch (e) {
    canvas.remove();
    return { focus() {} }; // no WebGL: the painted images stay
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.setClearColor(0x000000, 0);
  renderer.setScissorTest(true);
  renderer.autoClear = false; // draw boxes overlap: clear once per frame, depth per prop

  const scene = new THREE.Scene();
  // night-sky light: soft moon from above, a warm lantern key, a cool rim
  scene.add(new THREE.HemisphereLight(0xeef0ff, 0x4a3a40, 2.2));
  const front = new THREE.DirectionalLight(0xffffff, 1.2);
  front.position.set(0, 1.5, 6);
  scene.add(front);
  const key = new THREE.DirectionalLight(0xffe2b8, 2.6);
  key.position.set(-2.5, 4, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8ea2ff, 1.4);
  rim.position.set(3, 2.5, -4);
  scene.add(rim);

  const BASE_FOV = 28;
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.01, 50);
  const loader = new GLTFLoader();

  const props = tiles.map((t, i) => {
    const pivot = new THREE.Group(); // spins
    const holder = new THREE.Group(); // centred + scaled model
    pivot.add(holder);
    pivot.visible = false;
    scene.add(pivot);
    const p = { ...t, i, pivot, holder, loaded: false, yaw: t.yaw || 0, phase: i * 1.3, pose: pose() };
    loader.load(t.model, (gltf) => {
      const m = gltf.scene;
      const box = new THREE.Box3().setFromObject(m);
      const size = box.getSize(new THREE.Vector3());
      m.position.sub(box.getCenter(new THREE.Vector3()));
      holder.add(m);
      holder.scale.setScalar(1 / Math.max(size.x, size.y, size.z));
      p.radius = 0.5 * size.length() / Math.max(size.x, size.y, size.z);
      p.loaded = true;
      t.el.classList.add("is-3d"); // hides the painted image
    });
    bindTurn(t.el, p.pose); // touch drags; mouse hover sweeps (a mouse click still opens it)
    return p;
  });

  // up close: one prop on the lightbox's stage
  const big = { prop: null, el: null, pose: pose() };
  function focus(index, el) {
    const p = index >= 0 ? props[index] : null;
    big.prop = p && p.loaded ? p : null;
    big.el = el || big.el;
    // start where the board view was, so it doesn't jump
    if (p) Object.assign(big.pose, { spin: p.pose.spin, spinTarget: p.pose.spin, tilt: 0, tiltTarget: 0, base: 0, drag: null, wasHover: false });
    canvas.classList.toggle("ga-3d--top", !!big.prop);
    return !!big.prop;
  }
  let stageBound = false;
  function bindStage(el) {
    if (stageBound) return;
    stageBound = true;
    bindTurn(el, big.pose, { dragWithMouse: true });
  }

  // the whole board leans toward the cursor
  const look = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    look.tx = (e.clientX / window.innerWidth) * 2 - 1;
    look.ty = (e.clientY / window.innerHeight) * 2 - 1;
  });

  function resize() {
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    canvas.style.width = window.innerWidth + "px";
    canvas.style.height = window.innerHeight + "px";
  }
  resize();
  window.addEventListener("resize", resize);

  // ease a pose toward its target and place the model
  function steer(p, s, k, t, idle, continuous = false) {
    // up close, a sweep picks up from wherever the prop is turned to now
    if (continuous && s.hover && !s.wasHover) s.base = s.spin - (s.u - 0.5) * TAU;
    s.wasHover = s.hover;
    if (s.drag) {
      // spinTarget is set by the drag itself
    } else if (s.hover) {
      // a full 360° across the element (plus wherever a drag left it)
      s.spinTarget = (s.base || 0) + (s.u - 0.5) * TAU;
      s.tiltTarget = (s.v - 0.5) * 0.35;
    } else if (idle) idle(s);
    s.spin += (s.spinTarget - s.spin) * k * (s.hover || s.drag ? 1 : 0.5);
    s.tilt += (s.tiltTarget - s.tilt) * k;
    p.pivot.rotation.set(s.tilt, p.yaw + s.spin, 0);
    p.pivot.position.y = reducedMotion ? 0 : Math.sin(t * 1.25 + p.phase) * 0.018; // gentle float
    const q = Math.round(s.spin / (Math.PI / 2));
    if (s.q !== undefined && q !== s.q && (s.hover || s.drag) && onSpin) onSpin();
    s.q = q;
  }

  // draw a prop into a screen rectangle (with room around it to turn freely)
  function draw(p, r, fitK, padK) {
    const H = window.innerHeight;
    const w = r.width, h = r.height;
    const fit = (p.radius || 0.7) * fitK;
    const vFov = THREE.MathUtils.degToRad(BASE_FOV);
    const dist = Math.max(fit / Math.tan(vFov / 2), fit / (Math.tan(vFov / 2) * (w / h)));
    const pad = Math.max(w, h) * padK;
    const W2 = w + pad * 2, H2 = h + pad * 2;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(vFov / 2) * (H2 / h)));
    camera.aspect = W2 / H2;
    // seen a little from above, like the painted isometric view
    const elev = p.elev || 0.32;
    camera.position.set(0, Math.sin(elev) * dist, Math.cos(elev) * dist);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
    for (const o of props) o.pivot.visible = o === p;
    const x = r.left - pad, y = H - r.bottom - pad;
    renderer.setViewport(x, y, W2, H2);
    renderer.setScissor(x, y, W2, H2);
    renderer.clearDepth();
    renderer.render(scene, camera);
  }

  const clock = new THREE.Clock();
  const touchOnly = window.matchMedia("(hover: none)").matches;
  function frame() {
    const dt = Math.min(0.05, clock.getDelta());
    const t = clock.elapsedTime;
    const k = 1 - Math.pow(0.0015, dt); // smooth follow
    look.x += (look.tx - look.x) * k * 0.6;
    look.y += (look.ty - look.y) * k * 0.6;
    const W = window.innerWidth, H = window.innerHeight;
    renderer.setScissor(0, 0, W, H);
    renderer.clear();

    if (big.prop && big.el) {
      // up close: only the focused prop, big, on the lightbox's stage
      const p = big.prop;
      steer(p, big.pose, k, t, (s) => {
        // left alone it turns slowly on its own, so you see it's 3D
        if (!reducedMotion) s.spinTarget += dt * 0.35;
        s.tiltTarget = 0;
      }, true);
      draw(p, big.el.getBoundingClientRect(), 0.62, 0.1);
    } else {
      for (const p of props) {
        if (!p.loaded || !p.el.classList.contains("in")) continue; // waits for its tile to drift in
        const r = p.el.getBoundingClientRect();
        if (r.bottom < -100 || r.top > H + 100 || r.right < 0 || r.left > W || r.width < 2) continue;
        steer(p, p.pose, k, t, touchOnly ? null : (s) => {
          s.spinTarget = look.x * 0.45 + (reducedMotion ? 0 : Math.sin(t * 0.35 + p.phase) * 0.12);
          s.tiltTarget = look.y * 0.12;
        });
        draw(p, r, 0.74, 0.3);
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  return { focus, bindStage };
}
