import "../experience/experience.css"; // shared HUD, back link, warm veil
import "./illustrations.css";
import { startSky } from "../ui/nightSky.js";
import { createLightbox } from "../ui/lightbox.js";
import { initSidePage } from "../ui/sidePage.js";
import { sfx } from "../audio/sfx.js";

// Illustrations: the artworks from the Behance project "Artwork – Personal
// Project", each cut out of its board and placed back exactly where it sits
// there (positions are in the boards' own 1920 × 1080 pixel grid), floating in
// the portfolio's night sky. Hover lifts an artwork with a warm glow; click
// opens it up close.

const BW = 1920, BH = 1080;
const BOARDS = [
  [
    { f: "a-01", x: 36, y: 0, w: 1012, h: 574 },
    { f: "a-02", x: 1072, y: 0, w: 826, h: 560 },
    { f: "a-03", x: 37, y: 599, w: 802, h: 452 },
    { f: "a-04", x: 858, y: 599, w: 302, h: 452 },
    { f: "a-05", x: 1179, y: 599, w: 705, h: 452 },
  ],
  [
    { f: "b-01", x: 54, y: 24, w: 417, h: 668 },
    { f: "b-02", x: 497, y: 24, w: 373, h: 668 },
    { f: "b-03", x: 895, y: 24, w: 471, h: 668 },
    { f: "b-04", x: 1390, y: 24, w: 477, h: 668 },
    { f: "b-05", x: 54, y: 706, w: 349, h: 349 },
    { f: "b-06", x: 417, y: 706, w: 447, h: 349 },
    { f: "b-07", x: 878, y: 706, w: 292, h: 349 },
    { f: "b-08", x: 1183, y: 706, w: 367, h: 349 },
    { f: "b-09", x: 1563, y: 706, w: 303, h: 350 },
  ],
];
// the opening piece: one wide artwork, full width, above the boards
const HERO = { f: "hero", w: 1970, h: 753 };
const ALL = [HERO, ...BOARDS.flat()];
const src = (a) => `images/illustrations/${a.f}.webp`;

// ---------- layout ----------
const boardsEl = document.getElementById("boards");
{
  const sec = document.createElement("section");
  sec.className = "il-hero";
  sec.style.aspectRatio = `${HERO.w} / ${HERO.h}`;
  const btn = document.createElement("button");
  btn.className = "il-art il-art--hero";
  btn.style.setProperty("--d", "0s");
  btn.setAttribute("aria-label", `Open artwork 1 of ${ALL.length}`);
  btn.innerHTML = `<img src="${src(HERO)}" alt="" draggable="false" fetchpriority="high" />`;
  btn.addEventListener("click", () => openAt(0));
  sec.appendChild(btn);
  boardsEl.appendChild(sec);
}
let n = 1;
BOARDS.forEach((board) => {
  const b = document.createElement("section");
  b.className = "il-board";
  board.forEach((a) => {
    const i = n++;
    const btn = document.createElement("button");
    btn.className = "il-art";
    btn.style.left = `${(a.x / BW) * 100}%`;
    btn.style.top = `${(a.y / BH) * 100}%`;
    btn.style.width = `${(a.w / BW) * 100}%`;
    btn.style.height = `${(a.h / BH) * 100}%`;
    btn.style.setProperty("--ar", `${a.w} / ${a.h}`);
    btn.style.setProperty("--d", `${(i % 9) * 0.07}s`);
    btn.setAttribute("aria-label", `Open artwork ${i + 1} of ${ALL.length}`);
    btn.innerHTML = `<img src="${src(a)}" alt="" loading="lazy" draggable="false" />`;
    btn.addEventListener("click", () => openAt(i));
    b.appendChild(btn);
  });
  boardsEl.appendChild(b);
});

// artworks drift in as they scroll into view
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
  { threshold: 0.12 }
);
document.querySelectorAll(".il-art").forEach((el) => io.observe(el));

// ---------- up-close view ----------
const openAt = createLightbox(ALL.map(src), {
  onOpen: () => sfx.open(),
  onStep: () => sfx.page(),
  onClose: () => sfx.back(),
});
document.querySelectorAll(".il-art").forEach((el) => el.addEventListener("mouseenter", () => sfx.tick()));
initSidePage({ idx: "01", label: "Illustrations" });

// ---------- sky, arrival, back ----------
startSky(document.getElementById("sky"));
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("ready")));

document.getElementById("back").addEventListener("click", (e) => {
  e.preventDefault();
  document.body.classList.add("leaving");
  setTimeout(() => { window.location.href = "./"; }, 600);
});
window.addEventListener("pageshow", (e) => { if (e.persisted) document.body.classList.remove("leaving"); });
