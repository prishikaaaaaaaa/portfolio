import "../experience/experience.css"; // shared HUD, back link, warm veil
import "../illustrations/illustrations.css"; // shared stage, artwork tiles, up-close view
import "./uiux.css";
import { startSky } from "../ui/nightSky.js";
import { createLightbox } from "../ui/lightbox.js";
import { initSidePage } from "../ui/sidePage.js";
import { sfx } from "../audio/sfx.js";

// UI / UX: the EventMate case study from Behance, panel by panel in the same
// order (and edge to edge, as it reads there), with the live Figma file
// embedded where it sits in the project and the prototype link at the end.

const PANELS = [
  { f: "eventmate-01", w: 1920, h: 1080 },
  { f: "eventmate-02", w: 1920, h: 1080 },
  { f: "eventmate-03", w: 1920, h: 1080 },
  { f: "eventmate-04", w: 1920, h: 2160 },
  { f: "eventmate-05", w: 1920, h: 2160 },
  { f: "eventmate-06", w: 1920, h: 2160 },
  { figma: "https://embed.figma.com/design/6gcMgc5v1z4zpxH8WC5Fgk/EventMate-?node-id=0-1&embed-host=share" },
  { f: "eventmate-07", w: 1920, h: 2160 },
  { f: "eventmate-08", w: 1920, h: 1080 },
];
const IMAGES = PANELS.filter((p) => p.f);
const src = (p) => `images/uiux/${p.f}.webp`;

const study = document.getElementById("study");
let k = 0;
PANELS.forEach((p) => {
  if (p.figma) {
    const wrap = document.createElement("div");
    wrap.className = "ux-figma il-art";
    wrap.innerHTML = `<iframe src="${p.figma}" title="EventMate design file in Figma" loading="lazy" allowfullscreen></iframe>`;
    study.appendChild(wrap);
    return;
  }
  const i = k++;
  const btn = document.createElement("button");
  btn.className = "il-art ux-panel";
  btn.style.aspectRatio = `${p.w} / ${p.h}`;
  btn.style.setProperty("--d", "0s");
  btn.setAttribute("aria-label", `Open panel ${i + 1} of ${IMAGES.length}`);
  btn.innerHTML = `<img src="${src(p)}" alt="" ${i < 2 ? 'fetchpriority="high"' : 'loading="lazy"'} draggable="false" />`;
  btn.addEventListener("click", () => openAt(i));
  study.appendChild(btn);
});

const io = new IntersectionObserver(
  (entries) => entries.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }),
  { threshold: 0.08 }
);
study.querySelectorAll(".il-art").forEach((el) => io.observe(el));

const openAt = createLightbox(IMAGES.map(src), {
  onOpen: () => sfx.open(),
  onStep: () => sfx.page(),
  onClose: () => sfx.back(),
});
study.querySelectorAll(".ux-panel").forEach((el) => el.addEventListener("mouseenter", () => sfx.tick()));
document.getElementById("proto").addEventListener("mouseenter", () => sfx.hover(4));
initSidePage({ idx: "03", label: "UI / UX" });

// ---------- sky, arrival, back ----------
startSky(document.getElementById("sky"));
requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.add("ready")));

document.getElementById("back").addEventListener("click", (e) => {
  e.preventDefault();
  document.body.classList.add("leaving");
  setTimeout(() => { window.location.href = "./"; }, 600);
});
window.addEventListener("pageshow", (e) => { if (e.persisted) document.body.classList.remove("leaving"); });
