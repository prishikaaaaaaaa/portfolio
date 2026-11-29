import { initRotateGate } from "./rotateGate.js";
import { sfx, resumeIfEnabled } from "../audio/sfx.js";

// The shared frame of every project page, so they feel like rooms of the same
// world as the main site: the same HUD pieces (the "01 [ LABEL ]" chapter tag
// at the bottom centre, the progress rail on the right, the "Sound: On / Off"
// toggle with the same icons), film grain + a soft vignette, and sounds for
// the back link.
export function initSidePage({ idx, label, grain = true } = {}) {
  initRotateGate(); // phones held upright: ask to turn sideways
  const hud = document.createElement("div");
  hud.className = "xp-chrome";
  hud.innerHTML = `
    <div class="xp-rail" aria-hidden="true"><i></i></div>
    <button type="button" class="xp-sound" id="xp-sound"></button>
    ${grain ? '<div class="xp-grain" aria-hidden="true"></div><div class="xp-vignette" aria-hidden="true"></div>' : ""}
  `;
  document.body.appendChild(hud);

  // sound toggle, remembered across pages
  const btn = hud.querySelector("#xp-sound");
  const render = (on) => {
    btn.innerHTML = `<span class="ico">${on ? iconOn() : iconMuted()}</span><span>Sound: ${on ? "On" : "Off"}</span>`;
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  };
  render(sfx.enabled);
  btn.addEventListener("click", () => sfx.setEnabled(!sfx.enabled));
  sfx.onChange(render);
  resumeIfEnabled();

  // progress rail follows the page scroll (pages that don't scroll keep the
  // dot at the top, like the start of the main journey)
  const dot = hud.querySelector(".xp-rail i");
  const onScroll = () => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    dot.style.top = `${max > 4 ? (window.scrollY / max) * 100 : 0}%`;
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  // leaving: the soft "step back" whoosh
  const back = document.getElementById("back");
  if (back) back.addEventListener("click", () => sfx.back());
}

function iconMuted() {
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9l5 6M21 9l-5 6"/></svg>`;
}
function iconOn() {
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8 8 0 010 12"/></svg>`;
}
