import Lenis from "lenis";
import { SCROLL_PAGES, LANDING_PAGES, STORY_LANDING_END } from "../config.js";

// The scroll is paced unevenly: the landing + intro keep their original,
// unhurried length (LANDING_PAGES screens for story progress 0 → 0.44); the
// rest of the journey (passage, threshold, the river) is stretched over the
// remaining screens, so it no longer rushes past. raw = how far down the page
// you are (0..1); story = the progress the scenes are keyed to (0..1).
const RAW_LANDING_END = LANDING_PAGES / SCROLL_PAGES;
const SLOPE_A = STORY_LANDING_END / RAW_LANDING_END; // landing pace
const SLOPE_B = (1 - STORY_LANDING_END) / (1 - RAW_LANDING_END); // the rest
const lineA = (r) => r * SLOPE_A;
const lineB = (r) => STORY_LANDING_END + (r - RAW_LANDING_END) * SLOPE_B;
// where the two paces meet, the speed eases from one to the other over a
// short stretch (instead of changing all at once, which felt like a jolt)
const BLEND = 0.035;
const toStory = (r) => {
  const a = RAW_LANDING_END - BLEND, b = RAW_LANDING_END + BLEND;
  if (r <= a) return lineA(r);
  if (r >= b) return lineB(r);
  // cubic Hermite between the two lines: same value and speed at both ends
  const h = b - a, t = (r - a) / h, t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * lineA(a) + (t3 - 2 * t2 + t) * h * SLOPE_A
    + (-2 * t3 + 3 * t2) * lineB(b) + (t3 - t2) * h * SLOPE_B;
};
// the inverse (for jumping to a story point): toStory only ever increases
const toRaw = (p) => {
  let lo = 0, hi = 1;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    if (toStory(m) < p) lo = m; else hi = m;
  }
  return (lo + hi) / 2;
};

// Wraps Lenis smooth scroll and exposes a normalized progress 0..1.
// We size an invisible #scroll-length element to SCROLL_PAGES * viewport height
// so native scroll range exists; Lenis smooths it; we read scroll / max.
export class VirtualScroll {
  constructor() {
    this.progress = 0;
    this.velocity = 0;

    this._sizer = document.getElementById("scroll-length");
    this._resize();

    this.lenis = new Lenis({
      // a continuous glide (each wheel tick adds to the same smooth motion,
      // rather than restarting a timed ease), so it never feels steppy
      lerp: 0.075,
      smoothWheel: true,
      syncTouch: true,
      // phones / tablets: a swipe (and its glide) carries less far, so one
      // flick doesn't throw you through a whole section
      touchMultiplier: 0.46,
      wheelMultiplier: 0.83, // mouse wheel / trackpad: each notch moves a little less
      syncTouchLerp: 0.09, // follows the finger closely (less floaty lag)
      infinite: true, // seamless loop: past the end wraps back to the start
    });

    this._prevP = 0;
    this._target = 0; // where the scroll says the story is; progress glides to it
    this._lastT = 0;
    this._touch = window.matchMedia("(hover: none)").matches; // touch screens: Lenis already glides

    this.lenis.on("scroll", (e) => {
      const max = this.lenis.limit || 1;
      // in infinite mode Lenis provides a wrapping progress; fall back to scroll/limit
      let p = typeof e.progress === "number" ? e.progress : e.scroll / max;
      // normalize into [0,1) in case scroll overruns the limit
      p = ((p % 1) + 1) % 1;

      // ONE-WAY loop: the forward wrap (end → start) jumps progress DOWN (~0.99→0)
      // and is allowed. The backward wrap (scrolling up from the hero) jumps
      // progress UP (~0→0.99); block it so the top is a hard boundary.
      if (p - this._prevP > 0.5) {
        this.lenis.scrollTo(0, { immediate: true, force: true });
        this._prevP = 0;
        this.progress = this._target = 0;
        this.velocity = 0;
        return;
      }

      this._prevP = p;
      this._target = toStory(p);
      // the forward loop (end → start) happens under the black veil: no glide
      if (Math.abs(this._target - this.progress) > 0.5) this.progress = this._target;
      this.velocity = e.velocity || 0;
    });

    window.addEventListener("resize", () => this._resize());
    window.addEventListener("load", () => this._resize());
    // recompute the scroll range after first layout settles
    requestAnimationFrame(() => this._resize());
    setTimeout(() => this._resize(), 300);
  }

  _resize() {
    if (this._sizer) {
      this._sizer.style.height = `${SCROLL_PAGES * 100}vh`;
    }
    if (this.lenis) this.lenis.resize();
  }

  // jump straight to a progress (e.g. returning from another page) without
  // tripping the one-way loop guard
  jumpTo(p) {
    this._resize();
    const r = toRaw(p);
    this._prevP = r;
    this.progress = this._target = p;
    this.lenis.scrollTo(r * (this.lenis.limit || 1), { immediate: true, force: true });
  }

  raf(time) {
    this.lenis.raf(time);
    // a last soft layer of easing on the story itself: the camera and scenes
    // follow the scroll a touch behind it, frame-rate independent, so motion
    // stays fluid even when scroll input arrives in uneven bursts
    const dt = this._lastT ? Math.min(0.1, (time - this._lastT) / 1000) : 0.016;
    this._lastT = time;
    this.progress += (this._target - this.progress) * (1 - Math.exp(-dt * (this._touch ? 12 : 7)));
    if (Math.abs(this._target - this.progress) < 1e-6) this.progress = this._target;
  }
}
