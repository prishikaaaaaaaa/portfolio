import "../experience/experience.css"; // shared HUD, back link, warm veil
import "../illustrations/illustrations.css"; // shared stage, boards, tiles, up-close view
import "./gameasset.css";
import { startSky } from "../ui/nightSky.js";
import { createLightbox } from "../ui/lightbox.js";
import { initSidePage } from "../ui/sidePage.js";
import { sfx } from "../audio/sfx.js";
import { startProps3D } from "./props3d.js";

// Game Assets: the Behance project "Game Asset – Personal Project", module by
// module in the same order: two renders, each followed by its turntable clip,
// then the two asset boards. The props on the boards are lifted off their
// black background, so they float in the night sky where they sat on Behance
// (positions are in the boards' own 1920 × 1080 pixel grid). Hover lifts one
// with a warm glow; click opens it up close.

const BW = 1920, BH = 1080;
const MODULES = [
  { kind: "render", f: "render-1", x: 204, y: 108, w: 1512, h: 864 },
  { kind: "video", f: "clip-1" },
  { kind: "render", f: "render-2", x: 168, y: 107, w: 1580, h: 865 },
  { kind: "video", f: "clip-2" },
  // the props from both asset boards, in Behance's order, three to a row
  // with even spacing between the rows
  { kind: "props", items: [
    { f: "asset-1-1" }, { f: "asset-1-3" }, { f: "asset-1-2" },
    { f: "asset-1-4" }, { f: "asset-1-5" }, { f: "asset-1-6" },
    { f: "asset-2-2" }, { f: "asset-2-1" }, { f: "asset-2-3" },
  ] },
];
const src = (a) => `images/gameasset/${a.f}.webp`;

// everything that opens up close, in page order
const ALL = [];
MODULES.forEach((m) => {
  if (m.kind === "render") ALL.push(m);
  if (m.kind === "props") ALL.push(...m.items);
});

const place = (el, a) => {
  el.style.left = `${(a.x / BW) * 100}%`;
  el.style.top = `${(a.y / BH) * 100}%`;
  el.style.width = `${(a.w / BW) * 100}%`;
  el.style.height = `${(a.h / BH) * 100}%`;
  el.style.setProperty("--ar", `${a.w} / ${a.h}`);
};
const artButton = (a, cls, delay) => {
  const i = ALL.indexOf(a);
  const btn = document.createElement("button");
  btn.className = `il-art ${cls}`;
  if (a.x !== undefined) place(btn, a);
  btn.style.setProperty("--d", `${delay}s`);
  btn.setAttribute("aria-label", `Open asset ${i + 1} of ${ALL.length}`);
  btn.innerHTML = `<img src="${src(a)}" alt="" ${i === 0 ? 'fetchpriority="high"' : 'loading="lazy"'} draggable="false" />`;
  btn.addEventListener("click", () => openAt(i));
  btn.addEventListener("mouseenter", () => sfx.tick());
  return btn;
};

const boardsEl = document.getElementById("boards");
const videos = [];
MODULES.forEach((m) => {
  const sec = document.createElement("section");
  if (m.kind === "render") {
    sec.className = "il-board ga-solo";
    sec.appendChild(artButton(m, "ga-render", 0));
  } else if (m.kind === "video") {
    // the turntable clips play on their own, looping, like on Behance
    sec.className = "ga-clip il-art";
    sec.style.setProperty("--d", "0s");
    sec.innerHTML = `<video src="videos/gameasset/${m.f}.mp4" muted loop playsinline preload="metadata" aria-label="Asset turntable"></video>`;
    videos.push(sec.querySelector("video"));
  } else {
    sec.className = "ga-props";
    m.items.forEach((a, k) => {
      const btn = artButton(a, "ga-cut", (k % 3) * 0.08);
      btn.style.setProperty("--bob", `${(k * 1.3) % 4}s`); // each prop floats on its own beat
      sec.appendChild(btn);
    });
  }
  boardsEl.appendChild(sec);
});

// artworks drift in as they scroll into view
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
  { threshold: 0.12 }
);
document.querySelectorAll(".il-art").forEach((el) => io.observe(el));

// clips only play while on screen
const vio = new IntersectionObserver(
  (entries) => entries.forEach((e) => {
    const v = e.target;
    if (e.isIntersecting) { v.play().catch(() => {}); } else v.pause();
  }),
  { threshold: 0.2 }
);
videos.forEach((v) => vio.observe(v));

// ---------- the props in 3D: they lean toward the cursor, and hovering one
// turns it all the way round ----------
// yaw: how far each model turns so it starts facing like its painting
// (matched by eye against each painting); elev: how far above it we look
const YAW = {
  "asset-1-1": 3.9, "asset-1-2": 5.5, "asset-1-3": 5.5, "asset-1-4": 5.5, "asset-1-5": 5.5,
  "asset-1-6": 5.68, "asset-2-1": 5.5, "asset-2-2": 5.5, "asset-2-3": 5.3,
};
const ELEV = { "asset-1-5": 0.7 }; // the rock-and-grass set was painted from higher up
const props3d = startProps3D(
  [...document.querySelectorAll(".ga-cut")].map((el) => {
    const f = el.querySelector("img").getAttribute("src").match(/(asset-\d-\d)/)[1];
    return { el, model: `models/gameasset/${f}.glb`, yaw: YAW[f] || 0, elev: ELEV[f] };
  }),
  { onSpin: () => sfx.tick() }
);

// ---------- up-close view ----------
// a prop opens as its 3D model on a big stage (sweep across to turn it, drag
// to spin it); the renders still open as pictures
const lbEl = document.getElementById("lightbox");
const stage = document.getElementById("lb-3d");
const FIRST_PROP = ALL.findIndex((a) => /^asset-/.test(a.f));
props3d.bindStage(stage);
stage.addEventListener("click", (e) => e.stopPropagation()); // turning it never closes the view
const openAt = createLightbox(ALL.map(src), {
  onOpen: () => sfx.open(),
  onStep: () => sfx.page(),
  onClose: () => { sfx.back(); props3d.focus(-1); lbEl.classList.remove("lb-3d"); stage.hidden = true; },
  onShow: (i) => {
    const on = i >= FIRST_PROP && props3d.focus(i - FIRST_PROP, stage);
    if (!on) props3d.focus(-1);
    lbEl.classList.toggle("lb-3d", on);
    stage.hidden = !on;
  },
});
initSidePage({ idx: "09", label: "Game Assets" });

// ---------- the GAME ASSETS title fades away as you scroll down ----------
// (the title text itself fades; its header keeps its own arrival fade-in)
const head = document.querySelector(".il-head .xp-mark");
const fadeHead = () => {
  const k = Math.min(1, Math.max(0, window.scrollY / 260));
  head.style.opacity = String(1 - k);
  head.style.transform = `translateY(${-k * 14}px)`;
  head.style.visibility = k >= 1 ? "hidden" : "";
};
window.addEventListener("scroll", fadeHead, { passive: true });
fadeHead();

// ---------- sky, arrival, back ----------
startSky(document.getElementById("sky"));
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("ready")));

document.getElementById("back").addEventListener("click", (e) => {
  e.preventDefault();
  document.body.classList.add("leaving");
  setTimeout(() => { window.location.href = "./"; }, 600);
});
window.addEventListener("pageshow", (e) => { if (e.persisted) document.body.classList.remove("leaving"); });
