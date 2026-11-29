// The night sky shared by the side pages (Work Experience, Illustrations):
// twinkling stars and drifting, blinking yellow fireflies on a 2D canvas.
function rand(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
// pre-painted sprites (drawn once, then just stamped each frame)
function sprite(size, paint) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  paint(c.getContext("2d"), size / 2);
  return c;
}
// a muted glass pebble, like the passage's ambient ones: clear middle, warm
// translucent rim, a small moonlit highlight
const GLASS = sprite(256, (g, r) => {
  const body = g.createRadialGradient(r, r, r * 0.2, r, r, r);
  body.addColorStop(0, "rgba(217,195,168,0.04)");
  body.addColorStop(0.72, "rgba(201,141,92,0.10)");
  body.addColorStop(0.93, "rgba(255,196,130,0.34)");
  body.addColorStop(1, "rgba(255,196,130,0)");
  g.fillStyle = body; g.beginPath(); g.arc(r, r, r, 0, Math.PI * 2); g.fill();
  const hl = g.createRadialGradient(r * 0.62, r * 0.55, 0, r * 0.62, r * 0.55, r * 0.32);
  hl.addColorStop(0, "rgba(255,246,228,0.32)"); hl.addColorStop(1, "rgba(255,246,228,0)");
  g.fillStyle = hl; g.beginPath(); g.arc(r * 0.62, r * 0.55, r * 0.32, 0, Math.PI * 2); g.fill();
});
// a glowing content-bubble far away: warm core + wide halo
const ORB = sprite(256, (g, r) => {
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, "rgba(255,238,200,0.95)");
  grd.addColorStop(0.16, "rgba(255,200,120,0.75)");
  grd.addColorStop(0.24, "rgba(255,178,102,0.28)");
  grd.addColorStop(0.6, "rgba(255,160,80,0.07)");
  grd.addColorStop(1, "rgba(255,160,80,0)");
  g.fillStyle = grd; g.fillRect(0, 0, r * 2, r * 2);
});
// a far sky lantern: a tiny warm point with a soft glow
const LANTERN = sprite(64, (g, r) => {
  const grd = g.createRadialGradient(r, r, 0, r, r, r);
  grd.addColorStop(0, "rgba(255,226,170,1)");
  grd.addColorStop(0.18, "rgba(255,190,110,0.7)");
  grd.addColorStop(0.5, "rgba(255,170,90,0.12)");
  grd.addColorStop(1, "rgba(255,170,90,0)");
  g.fillStyle = grd; g.fillRect(0, 0, r * 2, r * 2);
});

export function startSky(canvas, { bubbles = true } = {}) {
  const ctx = canvas.getContext("2d");
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  let w = 0, h = 0, stars = [], flies = [], glass = [], orbs = [], lanterns = [];
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // gentle parallax with the cursor, like the main site's camera drift
  let px = 0, py = 0, tx = 0, ty = 0;
  window.addEventListener("pointermove", (e) => { tx = e.clientX / window.innerWidth - 0.5; ty = e.clientY / window.innerHeight - 0.5; }, { passive: true });
  const resize = () => {
    w = window.innerWidth; h = window.innerHeight;
    canvas.width = w * dpr; canvas.height = h * dpr;
    canvas.style.width = w + "px"; canvas.style.height = h + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const r = rand(99);
    stars = Array.from({ length: Math.round((w * h) / 2600) }, () => ({
      x: r() * w, y: r() * h, s: 0.4 + r() * 1.2, p: r() * 6.28, k: 0.6 + r() * 1.8,
      c: r() < 0.12 ? "255,226,184" : r() < 0.3 ? "188,210,255" : "255,255,255",
    }));
    flies = Array.from({ length: Math.round(Math.min(70, (w * h) / 22000)) }, () => ({
      x: r() * w, y: r() * h, vx: (r() - 0.5) * 0.25, vy: (r() - 0.5) * 0.2, p: r() * 6.28, k: 0.6 + r(), s: 1.4 + r() * 1.6,
    }));
    if (!bubbles) return;
    const area = (w * h) / (1440 * 900);
    // muted glass pebbles at a few depths (bigger = nearer = more parallax)
    glass = Array.from({ length: Math.round(16 * Math.max(0.6, area)) }, () => {
      const d = r();
      return { x: r() * w, y: r() * h, s: 24 + d * d * 150, d, p: r() * 6.28, vy: 0.04 + r() * 0.1, sq: 0.85 + r() * 0.3 };
    });
    // a few warm glowing bubbles far away
    orbs = Array.from({ length: Math.round(5 * Math.max(0.6, area)) }, () => ({ x: r() * w, y: r() * h, s: 90 + r() * 110, p: r() * 6.28, d: 0.15 + r() * 0.2 }));
    // far sky lanterns, rising slowly
    lanterns = Array.from({ length: Math.round(46 * Math.max(0.6, area)) }, () => ({ x: r() * w, y: r() * h, s: 6 + r() * 10, vy: 0.06 + r() * 0.12, p: r() * 6.28 }));
  };
  resize();
  window.addEventListener("resize", resize);
  const t0 = performance.now();
  const frame = (now) => {
    const t = (now - t0) / 1000;
    ctx.clearRect(0, 0, w, h);
    for (const s of stars) {
      const a = 0.35 + 0.45 * (0.5 + 0.5 * Math.sin(t * s.k + s.p));
      ctx.fillStyle = `rgba(${s.c},${a})`;
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }
    px += (tx - px) * 0.05; py += (ty - py) * 0.05;
    // far lanterns rising
    for (const l of lanterns) {
      if (!reduced) { l.y -= l.vy; l.x += Math.sin(t * 0.3 + l.p) * 0.05; if (l.y < -20) { l.y = h + 20; } }
      ctx.globalAlpha = 0.55 + 0.35 * Math.sin(t * 1.3 + l.p);
      ctx.drawImage(LANTERN, l.x - px * 8 - l.s / 2, l.y - py * 6 - l.s / 2, l.s, l.s);
    }
    // warm glowing bubbles, breathing softly
    for (const o of orbs) {
      const b = 0.5 + 0.5 * Math.sin(t * 1.1 + o.p);
      const s = o.s * (0.92 + 0.12 * b);
      ctx.globalAlpha = 0.32 + 0.18 * b;
      ctx.drawImage(ORB, o.x - px * 30 * o.d - s / 2, o.y - py * 20 * o.d - s / 2, s, s);
    }
    // muted glass pebbles drifting up past the content
    for (const g of glass) {
      if (!reduced) { g.y -= g.vy * (0.5 + g.d); g.x += Math.sin(t * 0.25 + g.p) * 0.08; if (g.y < -g.s) { g.y = h + g.s; } }
      ctx.globalAlpha = 0.45 + 0.35 * g.d;
      const sx = g.s, sy = g.s * g.sq;
      ctx.drawImage(GLASS, g.x - px * 60 * g.d - sx / 2, g.y - py * 40 * g.d - sy / 2, sx, sy);
    }
    ctx.globalAlpha = 1;
    for (const f of flies) {
      if (!reduced) {
        f.x += f.vx + Math.sin(t * 0.6 + f.p) * 0.18;
        f.y += f.vy + Math.cos(t * 0.5 + f.p) * 0.14;
        if (f.x < -20) f.x = w + 20; if (f.x > w + 20) f.x = -20;
        if (f.y < -20) f.y = h + 20; if (f.y > h + 20) f.y = -20;
      }
      const blink = Math.max(0, Math.sin(t * f.k + f.p));
      const a = 0.15 + 0.85 * blink;
      const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.s * 7);
      g.addColorStop(0, `rgba(255,236,150,${a})`);
      g.addColorStop(0.25, `rgba(255,210,63,${a * 0.55})`);
      g.addColorStop(1, "rgba(255,210,63,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(f.x, f.y, f.s * 7, 0, Math.PI * 2); ctx.fill();
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
