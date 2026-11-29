import "../experience/experience.css"; // shared HUD, back link, warm veil
import "../illustrations/illustrations.css"; // shared stage, tiles, up-close view
import "../uiux/uiux.css"; // the continuous case-study column
import "./gamedesign.css";
import { startSky } from "../ui/nightSky.js";
import { createLightbox } from "../ui/lightbox.js";
import { initSidePage } from "../ui/sidePage.js";
import { sfx } from "../audio/sfx.js";

// Game Design: "The Larvas" case study from Behance, panel by panel in the
// same order. The two environment panels now carry new level illustrations
// drawn in the same inked-cartoon style as the larvas and their enemies.
// The page itself plays like the game: its signs, chunky buttons and a strip
// of grass where little larvas crawl about (click one and it hops).

const PANELS = [
  { f: "larvas-01", w: 1920, h: 1080 }, // intro
  { f: "larvas-02", w: 1920, h: 1080 }, // moodboard
  { f: "larvas-03", w: 1920, h: 1080 }, // main characters
  { f: "larvas-04", w: 1920, h: 2160 }, // enemies & NPCs
  // environment: new levels, each tagged with its place in the game
  // (tag positions are in the panel's own 1920 × 2160 pixels)
  { f: "larvas-05", w: 1920, h: 2160, tags: [
    { x: 139, y: 275, t: "LV 1 · The Hatchery" },
    { x: 138, y: 1009, t: "LV 2 · Puddle Pond" },
    { x: 138, y: 1730, t: "Bonus · Mushroom Hollow" },
    { x: 938, y: 1730, t: "LV 3 · Root Tunnels" },
  ] },
  { f: "larvas-06", w: 1920, h: 2160, tags: [
    { x: 138, y: 139, t: "LV 4 · Compost Kingdom" },
    { x: 138, y: 859, t: "LV 5 · The Garden Shed" },
    { x: 138, y: 1616, t: "Boss · The Toad’s Throne" },
    { x: 924, y: 1616, t: "Ending · Night Meadow" },
  ] },
];
const src = (p) => `images/gamedesign/${p.f}.webp`;

const study = document.getElementById("study");
PANELS.forEach((p, i) => {
  const btn = document.createElement("button");
  btn.className = "il-art ux-panel";
  btn.style.aspectRatio = `${p.w} / ${p.h}`;
  btn.style.setProperty("--d", "0s");
  btn.setAttribute("aria-label", `Open panel ${i + 1} of ${PANELS.length}`);
  btn.innerHTML = `<img src="${src(p)}" alt="" ${i < 2 ? 'fetchpriority="high"' : 'loading="lazy"'} draggable="false" />` +
    (p.tags || []).map((g, k) =>
      `<span class="gd-tag" style="left:${(g.x / p.w) * 100}%;top:${(g.y / p.h) * 100}%;--td:${0.3 + k * 0.15}s">${g.t}</span>`
    ).join("");
  btn.addEventListener("click", () => openAt(i));
  btn.addEventListener("mouseenter", () => sfx.tick());
  study.appendChild(btn);
});
const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
  { threshold: 0.08 }
);
study.querySelectorAll(".il-art").forEach((el) => io.observe(el));

const openAt = createLightbox(PANELS.map(src), {
  onOpen: () => sfx.open(),
  onStep: () => sfx.page(),
  onClose: () => sfx.back(),
});

// ---------- the ground: swaying grass + crawling larvas ----------
const ground = document.getElementById("ground");
const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function grassSVG(n, seed, cls) {
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  let blades = "";
  for (let i = 0; i < n; i++) {
    const x = (i / n) * 1600 + r() * 12;
    const h = 18 + r() * 42, lean = (r() - 0.5) * 16, w = 4 + r() * 4;
    const shade = ["#1f3a24", "#27482c", "#305a34", "#3d6b3a"][Math.floor(r() * 4)];
    blades += `<path d="M${x - w / 2},60 Q${x + lean * 0.4},${60 - h * 0.6} ${x + lean},${60 - h} Q${x + lean * 0.5},${60 - h * 0.5} ${x + w / 2},60 Z" fill="${shade}" stroke="#0b140c" stroke-width="1.4" stroke-linejoin="round"/>`;
  }
  return `<svg class="gd-grass ${cls}" viewBox="0 0 1600 60" preserveAspectRatio="none">${blades}</svg>`;
}
ground.innerHTML = grassSVG(150, 7, "gd-grass--back") + grassSVG(120, 31, "gd-grass--front");

// two of the larvas, drawn like the ink sketches: Vibug (a plump grub) and
// Mimic Meemo (an inch-worm that arches as it goes)
const VIBUG = `<svg viewBox="0 0 120 56" class="gd-larva__svg">
  <g stroke="#111" stroke-width="3" stroke-linejoin="round" fill="#ffdf6e">
    <ellipse cx="96" cy="34" rx="15" ry="13"/><ellipse cx="74" cy="32" rx="16" ry="16"/>
    <ellipse cx="51" cy="32" rx="16" ry="17"/><ellipse cx="28" cy="34" rx="17" ry="16"/>
  </g>
  <g fill="#fff3b8" opacity="0.8"><ellipse cx="74" cy="24" rx="8" ry="4"/><ellipse cx="51" cy="23" rx="8" ry="4"/><ellipse cx="96" cy="27" rx="6" ry="3"/></g>
  <g fill="#f4a15c"><circle cx="70" cy="34" r="4"/><circle cx="50" cy="40" r="3.5"/><circle cx="96" cy="38" r="3"/><circle cx="82" cy="40" r="2.5"/></g>
  <circle cx="22" cy="27" r="7" fill="#fff" stroke="#111" stroke-width="2.5"/><circle cx="34" cy="26" r="7" fill="#fff" stroke="#111" stroke-width="2.5"/>
  <circle cx="24" cy="28" r="3" fill="#111"/><circle cx="36" cy="27" r="3" fill="#111"/>
  <path d="M22 40 Q28 46 34 40" fill="none" stroke="#111" stroke-width="2.5" stroke-linecap="round"/>
  <path d="M27 43 q2 6 6 1" fill="#e86b7a" stroke="#111" stroke-width="2"/>
  <path d="M10 48 H112" stroke="#111" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;
const MEEMO = `<svg viewBox="0 0 120 70" class="gd-larva__svg">
  <path class="gd-meemo__arch" d="M18 56 C22 6, 92 6, 100 56" fill="none" stroke="#111" stroke-width="22" stroke-linecap="round"/>
  <path class="gd-meemo__arch" d="M18 56 C22 6, 92 6, 100 56" fill="none" stroke="#9fdc8f" stroke-width="16" stroke-linecap="round"/>
  <path class="gd-meemo__arch" d="M18 56 C22 6, 92 6, 100 56" fill="none" stroke="#d4f39a" stroke-width="16" stroke-linecap="butt" stroke-dasharray="5 9"/>
  <circle cx="14" cy="52" r="8" fill="#fff" stroke="#111" stroke-width="2.5"/><circle cx="27" cy="52" r="8" fill="#fff" stroke="#111" stroke-width="2.5"/>
  <circle cx="15" cy="53" r="3.5" fill="#111"/><circle cx="28" cy="53" r="3.5" fill="#111"/>
  <path d="M2 64 H118" stroke="#111" stroke-width="2.5" stroke-linecap="round"/>
</svg>`;
const narrow = window.innerWidth < 760 && window.innerHeight > window.innerWidth;
const larvas = [
  { svg: VIBUG, cls: "gd-larva--vibug", w: 74 },
  { svg: MEEMO, cls: "gd-larva--meemo", w: 70 },
  { svg: VIBUG, cls: "gd-larva--vibug gd-larva--small", w: 52 },
].slice(0, narrow ? 2 : 3).map((d, k) => {
  const el = document.createElement("button");
  el.type = "button";
  el.className = `gd-larva ${d.cls}`;
  el.setAttribute("aria-label", "A little larva");
  el.style.width = `${d.w}px`;
  el.innerHTML = `<span class="gd-larva__body">${d.svg}</span>`;
  ground.appendChild(el);
  const state = { el, x: Math.random() * window.innerWidth, dir: k % 2 ? -1 : 1, speed: 14 + Math.random() * 12, w: d.w, pause: 0 };
  el.addEventListener("click", () => {
    el.classList.remove("hop"); void el.offsetWidth; el.classList.add("hop");
    sfx.squeak();
    state.dir *= -1; // startled: turns round
  });
  return state;
});

let last = performance.now();
function crawl(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!reduced) {
    for (const l of larvas) {
      if (l.pause > 0) { l.pause -= dt; l.el.classList.add("rest"); }
      else {
        l.el.classList.remove("rest");
        l.x += l.dir * l.speed * dt;
        if (Math.random() < 0.002) l.pause = 1 + Math.random() * 2; // stop for a look around
        if (l.x > window.innerWidth + 20) l.dir = -1;
        if (l.x < -l.w - 20) l.dir = 1;
      }
      l.el.style.transform = `translateX(${l.x}px) scaleX(${-l.dir})`;
    }
  }
  requestAnimationFrame(crawl);
}
requestAnimationFrame(crawl);

// ---------- the chunky game buttons click and pop ----------
document.querySelectorAll(".gd-btn, .gd-sign").forEach((el) => el.addEventListener("mouseenter", () => sfx.hint()));

// ---------- sky, arrival, back ----------
startSky(document.getElementById("sky"));
initSidePage({ idx: "06", label: "Game Design" });
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("ready")));

document.getElementById("back").addEventListener("click", (e) => {
  e.preventDefault();
  document.body.classList.add("leaving");
  setTimeout(() => { window.location.href = "./"; }, 600);
});
window.addEventListener("pageshow", (e) => { if (e.persisted) document.body.classList.remove("leaving"); });
