import * as THREE from "three";
import { PLAYGROUND } from "../config.js";

// Floating cards for the content bubbles: each card sits just above its bubble
// (projected to the screen every frame) and fades / rises in when the bubble
// is hovered.
export class BubbleLabels {
  constructor() {
    this.root = document.createElement("div");
    this.root.id = "bubble-labels";
    document.body.appendChild(this.root);
    const touch = window.matchMedia("(hover: none)").matches;
    this.cards = PLAYGROUND.map((d) => {
      const el = document.createElement("div");
      el.className = "bcard";
      el.innerHTML =
        `<div class="bcard__t">${d.title}</div>` +
        `<div class="bcard__l">${d.line}</div>` +
        (d.href ? `<div class="bcard__cta">${touch ? "Tap again to open" : "Click to open"} <span>→</span></div>` : "");
      this.root.appendChild(el);
      return { el, shown: false };
    });
    this._v = new THREE.Vector3();
  }

  // bubbles: Dreamscape.bubbles; hovered: index or -1
  update(camera, bubbles, hovered) {
    const w = window.innerWidth, h = window.innerHeight;
    bubbles.forEach((b, i) => {
      const card = this.cards[i];
      const show = i === hovered;
      if (show !== card.shown) {
        card.shown = show;
        card.el.classList.toggle("show", show);
      }
      if (!show && !card.el.classList.contains("show") && b.h < 0.02) return;
      // anchor: the top of the bubble
      this._v.copy(b.mesh.position);
      this._v.y += b.mesh.scale.y * 1.05;
      this._v.project(camera);
      const behind = this._v.z > 1;
      let x = (this._v.x * 0.5 + 0.5) * w;
      let y = (-this._v.y * 0.5 + 0.5) * h;
      // keep the card on screen (small phones): it's centred on x and sits above y
      const cw = card.el.offsetWidth || 220, ch = card.el.offsetHeight || 120, m = 12;
      x = Math.min(Math.max(x, m + cw / 2), w - m - cw / 2);
      y = Math.max(y, m + ch + 4);
      card.el.style.left = `${x}px`;
      card.el.style.top = `${y}px`;
      card.el.style.visibility = behind ? "hidden" : "visible";
    });
  }
}
