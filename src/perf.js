// Device tiering: scales particle counts, effects and pixel-ratio so phones and
// low-end GPUs stay smooth while desktops get the full look.
function detect() {
  const mobile =
    window.matchMedia("(max-width: 768px)").matches ||
    /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lowMem = typeof navigator.deviceMemory === "number" && navigator.deviceMemory <= 4;
  const lowCores = typeof navigator.hardwareConcurrency === "number" && navigator.hardwareConcurrency <= 4;

  let tier = "high";
  if (mobile || lowMem || (lowCores && reduced)) tier = "low";
  else if (lowCores) tier = "mid";

  return { tier, mobile, reduced };
}

const d = detect();

export const PERF = {
  ...d,
  // phones render a little under their full sharpness (the overlay text stays
  // crisp, it's HTML); main.js lowers it further on the fly if frames drop
  dprCap: d.mobile ? 1.25 : 2,
  dprMin: d.mobile ? 0.9 : 1,
  reflectRes: d.mobile ? 0.3 : 0.5,
  shardCount: d.tier === "low" ? 20 : d.tier === "mid" ? 34 : 46,
  dustCount: d.tier === "low" ? 700 : d.tier === "mid" ? 1200 : 1800,
  pointCount: d.tier === "low" ? 2800 : d.tier === "mid" ? 4500 : 6500,
  heroPointCount: d.tier === "low" ? 7000 : d.tier === "mid" ? 14000 : 24000,
  useSMAA: d.tier !== "low",
  bloomIntensity: d.tier === "low" ? 0.85 : 1.15,
  // slow the camera ease to a snap for reduced-motion users
  cameraEase: d.reduced ? 1 : 0.12,
};

// WebGL support probe for the fallback path.
export function hasWebGL() {
  try {
    const c = document.createElement("canvas");
    return !!(
      window.WebGL2RenderingContext &&
      (c.getContext("webgl2") || c.getContext("webgl"))
    );
  } catch (e) {
    return false;
  }
}
