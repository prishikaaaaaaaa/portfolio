import "./experience.css";
import { EXPERIENCE } from "../config.js";
import { startSky } from "../ui/nightSky.js";
import { initSidePage } from "../ui/sidePage.js";
import { sfx } from "../audio/sfx.js";

// Work Experience: a glowing, hand-painted night map of islands, its own dark
// sky faded into the page's (stars and yellow fireflies). Three ✕ marks sit on
// the map's three glowing dots along its dashed trail, oldest to newest, left
// to right: the western coast (first port), the lighthouse isle, then the
// ruins isle (now). Hover / tap a mark to unroll its log.

// The overlay uses a 927 × 600 grid with the same shape as the map art
// (1559 × 1009 painted, saved 2× for sharpness), so the marks line up with
// the drawing at any size.
const W = 927, H = 600;
const MARKS = [
  // I — the glowing dot on the western coast, where the voyage begins
  { x: 284, y: 340, label: { x: 284, y: 376, anchor: "middle" }, side: "right" },
  // II — the glowing dot below the lighthouse isle, at the top of the trail
  { x: 598, y: 169, label: { x: 562, y: 100, anchor: "end" }, side: "left" },
  // III — the glowing dot on the ruins isle: the present
  { x: 687, y: 304, label: { x: 687, y: 340, anchor: "middle" }, side: "left" },
];
const NUMERALS = ["I", "II", "III"];

function plate(x, y, anchor, lines) {
  // a small parchment label plate so the text reads over the busy drawing
  const w = Math.max(...lines.map((l) => l.text.length * (l.size * 0.5))) + 26;
  const h = lines.reduce((s, l) => s + l.size * 1.3, 0) + 12;
  const x0 = anchor === "end" ? x - w + 10 : anchor === "start" ? x - 10 : x - w / 2;
  const tx = anchor === "end" ? x : anchor === "start" ? x : x;
  let yy = y + lines[0].size;
  const texts = lines.map((l) => {
    const t = `<text x="${tx}" y="${yy}" text-anchor="${anchor}" class="${l.cls}">${l.text}</text>`;
    yy += l.size * 1.3;
    return t;
  }).join("");
  return `<rect x="${x0}" y="${y}" width="${w}" height="${h}" rx="4" class="plate"/>${texts}`;
}

function buildMap() {
  const labels = MARKS.map((m, i) => {
    const e = EXPERIENCE[i];
    return `
      <g class="mlabel" data-i="${i}" style="--d:${0.9 + i * 0.6}s">
        ${plate(m.label.x, m.label.y, m.label.anchor, [
          { text: e.role, size: 17, cls: "l-role" },
          { text: `${e.company} · ${e.years}`, size: 12.5, cls: "l-co" },
        ])}
      </g>`;
  }).join("");

  // phones: the marks are drawn bigger so they're easy to tap
  const k = window.matchMedia("(max-width: 640px) and (orientation: portrait)").matches ? 1.7 : 1;
  const xs = MARKS.map((m, i) => `
      <g class="xmark" data-i="${i}" tabindex="0" role="button" aria-label="${NUMERALS[i]}: ${EXPERIENCE[i].role}, ${EXPERIENCE[i].company}, ${EXPERIENCE[i].years}" style="--d:${0.7 + i * 0.6}s">
       <g transform="translate(${m.x} ${m.y}) scale(${k}) translate(${-m.x} ${-m.y})">
        <circle cx="${m.x}" cy="${m.y}" r="26" class="x-hit"/>
        <circle cx="${m.x}" cy="${m.y}" r="20" class="x-ring"/>
        <path d="M${m.x - 11},${m.y - 11} L${m.x + 11},${m.y + 11} M${m.x + 11},${m.y - 11} L${m.x - 11},${m.y + 11}" class="x-shadow"/>
        <path d="M${m.x - 11},${m.y - 11} L${m.x + 11},${m.y + 11} M${m.x + 11},${m.y - 11} L${m.x - 11},${m.y + 11}" class="x"/>
        <text x="${m.x + 18}" y="${m.y - 16}" class="numeral">${NUMERALS[i]}</text>
       </g>
      </g>`).join("");

  return `
    <img class="xp-art" src="images/treasure-map.webp" alt="" draggable="false"/>
    <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" class="xp-svg" role="img" aria-label="Treasure map of Prishika's work experience">
      ${labels}
      ${xs}
    </svg>`;
}

// ---------- log cards (one per mark) ----------
function buildCards(mapEl) {
  return EXPERIENCE.map((e, i) => {
    const el = document.createElement("div");
    el.className = "xcard";
    el.innerHTML =
      `<div class="xcard__k">${e.years}</div>` +
      `<div class="xcard__t">${e.role}</div>` +
      `<div class="xcard__c">${e.company}</div>` +
      `<p class="xcard__p">${e.text}</p>`;
    const m = MARKS[i];
    el.style.left = `${(m.x / W) * 100}%`;
    el.style.top = `${(m.y / H) * 100}%`;
    el.dataset.side = m.side;
    mapEl.appendChild(el);
    return el;
  });
}

// ---------- boot ----------
const mapEl = document.getElementById("map");
mapEl.innerHTML = buildMap();
const cards = buildCards(mapEl);
// phones: the job-title plates are too small to read on the map, so a short
// list of the three stops sits under it instead (tap one to open its log)
const legend = document.createElement("nav");
legend.className = "xp-legend";
legend.innerHTML = EXPERIENCE.map((e, i) =>
  `<button type="button" class="xp-leg" data-i="${i}"><span class="xp-leg__n">${NUMERALS[i]}</span>` +
  `<span class="xp-leg__t">${e.role}</span><span class="xp-leg__c">${e.company} · ${e.years}</span></button>`).join("");
mapEl.after(legend);
startSky(document.getElementById("sky"));
initSidePage({ idx: "08", label: "Work Experience" });

// a mark's card shows only while the cursor is on that ✕ or its job-title
// plate; anywhere else it disappears (tap on touch screens, focus by keyboard)
let open = -1;
// keep a card on screen on its own side: narrow it to the room there, and
// nudge it in only if it still doesn't fit
const fit = (el, i) => {
  if (window.innerWidth <= 760 && window.innerHeight > window.innerWidth) return; // phones: cards dock to the bottom
  el.style.width = ""; el.style.translate = "";
  const m = MARKS[i], mr = mapEl.getBoundingClientRect();
  const mx = mr.left + (m.x / W) * mr.width;
  const room = el.dataset.side === "left" ? mx - 44 - 12 : window.innerWidth - mx - 44 - 12;
  const w = Math.max(230, Math.min(340, room));
  el.style.width = `${w}px`;
  const over = w - room;
  if (over > 0) el.style.translate = `${el.dataset.side === "left" ? over : -over}px 0`;
};
const show = (i) => {
  if (open === i) return;
  open = i;
  if (i >= 0) { fit(cards[i], i); sfx.coin(); } // a little treasure "ting"
  cards.forEach((c, k) => c.classList.toggle("show", k === i));
  mapEl.querySelectorAll(".xmark").forEach((m, k) => m.classList.toggle("on", k === i));
};
mapEl.querySelectorAll(".xmark, .mlabel").forEach((m) => {
  const i = +m.dataset.i;
  m.addEventListener("mouseenter", () => show(i));
  m.addEventListener("mouseleave", () => { if (open === i) show(-1); });
  m.addEventListener("click", (e) => { e.stopPropagation(); show(i); });
});
mapEl.querySelectorAll(".xmark").forEach((m) => {
  const i = +m.dataset.i;
  m.addEventListener("focus", () => show(i));
  m.addEventListener("blur", () => { if (open === i) show(-1); });
  m.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); show(open === i ? -1 : i); } });
});
legend.querySelectorAll(".xp-leg").forEach((b) => {
  b.addEventListener("click", (e) => { e.stopPropagation(); const i = +b.dataset.i; show(open === i ? -1 : i); });
});
document.addEventListener("click", () => show(-1));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") show(-1); });

// arrive once the map art has loaded: warm glow fades out, the map unrolls,
// the marks drop in one by one
const art = mapEl.querySelector(".xp-art");
const arrive = () => requestAnimationFrame(() => document.body.classList.add("ready"));
if (art.complete) arrive(); else { art.addEventListener("load", arrive); art.addEventListener("error", arrive); }

// back: fade out warm, then return to the passage (the portfolio picks up
// where you left off)
document.getElementById("back").addEventListener("click", (e) => {
  e.preventDefault();
  document.body.classList.add("leaving");
  setTimeout(() => { window.location.href = "./"; }, 600);
});
window.addEventListener("pageshow", (e) => { if (e.persisted) document.body.classList.remove("leaving"); });
