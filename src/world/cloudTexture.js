import * as THREE from "three";

// A soft painted cumulus billboard texture (moonlit tops, deep blue-grey
// bellies). Shared by the Workfolio sky and the final river scene.
export function cloudTexture(seed) {
  let s = seed;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  const W = 512, H = 256;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const g = c.getContext("2d");
  // a cumulus: a cluster of dense round puffs (soft only at their edges),
  // rounder and taller in the middle, flatter underneath
  const puffs = [];
  for (let k = 0; k < 22; k++) {
    const px = W * (0.16 + rnd() * 0.68);
    const spread = 1 - Math.abs(px / W - 0.5) * 1.7;
    const py = H * (0.64 - rnd() * 0.3 * Math.max(0.15, spread));
    const r = H * (0.12 + rnd() * 0.14) * (0.55 + 0.7 * Math.max(0.1, spread));
    puffs.push({ px, py, r });
    const grd = g.createRadialGradient(px, py, 0, px, py, r);
    grd.addColorStop(0, "rgba(255,255,255,1)");
    grd.addColorStop(0.62, "rgba(255,255,255,0.92)");
    grd.addColorStop(0.86, "rgba(255,255,255,0.4)");
    grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd;
    g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
  }
  // shade it: moonlit tops, deep blue-grey bellies (only where cloud is)
  g.globalCompositeOperation = "source-atop";
  const shade = g.createLinearGradient(0, H * 0.15, 0, H * 0.75);
  shade.addColorStop(0, "rgb(235,236,248)");
  shade.addColorStop(0.5, "rgb(165,168,200)");
  shade.addColorStop(1, "rgb(70,74,110)");
  g.fillStyle = shade;
  g.fillRect(0, 0, W, H);
  // a bright rim along the top of each puff
  puffs.forEach(({ px, py, r }) => {
    const hl = g.createRadialGradient(px - r * 0.15, py - r * 0.55, 0, px, py - r * 0.4, r * 0.75);
    hl.addColorStop(0, "rgba(255,255,255,0.55)");
    hl.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = hl;
    g.beginPath(); g.arc(px, py, r, 0, Math.PI * 2); g.fill();
  });
  // soften the flat underside
  g.globalCompositeOperation = "destination-out";
  const fade = g.createLinearGradient(0, H * 0.58, 0, H);
  fade.addColorStop(0, "rgba(0,0,0,0)");
  fade.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = fade;
  g.fillRect(0, 0, W, H);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
