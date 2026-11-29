// Sound for the whole portfolio, synthesised live with the Web Audio API (no
// audio files), in a hand-made, storybook-film mood: a soft string pad that
// drifts slowly through warm chords, a breeze over the grass, and music-box
// twinkles for the fireflies. The effects are little acoustic voices: music
// box tines, a kalimba, a harp-like pluck and an airy flute, all through a
// warm hall reverb so everything feels like the same dreamy place.
// (Original sounds and phrases, written for this site.)
//
// Sound is off until the visitor turns it on; the choice is remembered across
// pages (localStorage) so the side pages follow the main toggle.

const KEY = "soundOn";
// D major with its 9ths, warm and never "wrong" together
const SCALE = [293.66, 329.63, 369.99, 440.0, 493.88, 587.33, 659.25, 739.99, 880.0, 987.77];

let ctx = null, master = null, dry = null, wet = null;
let enabled = false;
try { enabled = localStorage.getItem(KEY) === "1"; } catch (e) {}
const reduced = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const listeners = new Set();

// a warm hall: long, soft tail with the highs rolling off
function impulse(c, seconds = 3.6, decay = 2.6) {
  const len = Math.floor(c.sampleRate * seconds);
  const buf = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < len; i++) {
      const k = i / len;
      lp += ((Math.random() * 2 - 1) - lp) * (0.55 - 0.45 * k); // darker as it fades
      d[i] = lp * Math.pow(1 - k, decay);
    }
  }
  return buf;
}

function ensure() {
  if (ctx) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 3;
  // a gentle tilt toward warmth
  const warm = ctx.createBiquadFilter(); warm.type = "highshelf"; warm.frequency.value = 5200; warm.gain.value = -4;
  master.connect(warm).connect(comp).connect(ctx.destination);
  dry = ctx.createGain(); dry.gain.value = 0.78; dry.connect(master);
  const verb = ctx.createConvolver(); verb.buffer = impulse(ctx);
  wet = ctx.createGain(); wet.gain.value = 0.55;
  wet.connect(verb).connect(master);
  return ctx;
}

// browsers only let audio start after a click / key / tap
function unlock() {
  if (!enabled) return;
  ensure();
  if (ctx && ctx.state !== "running") ctx.resume();
  applyMaster();
  startAmbient();
}
["pointerdown", "keydown", "touchstart"].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));

function applyMaster() {
  if (!ctx) return;
  const t = ctx.currentTime;
  master.gain.cancelScheduledValues(t);
  master.gain.setTargetAtTime(enabled ? 0.9 : 0, t, enabled ? 0.25 : 0.12);
}
const live = () => enabled && ctx && ctx.state === "running";

// ---------- voices ----------
function out(node, reverb = 0.5, pan = 0) {
  let n = node;
  if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
  n.connect(dry);
  if (reverb > 0) { const s = ctx.createGain(); s.gain.value = reverb; n.connect(s).connect(wet); }
}
function env(t, peak, attack, dur) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  return g;
}

// a music-box tine: bright, pure, with a faint metallic overtone that fades first
function musicBox(freq, { at = 0, dur = 1.8, gain = 0.06, reverb = 0.7, pan = 0 } = {}) {
  const t = ctx.currentTime + at;
  const g = env(t, gain, 0.004, dur);
  [[1, 1, 1], [3.01, 0.22, 0.35], [5.97, 0.06, 0.18]].forEach(([m, a, life]) => {
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = freq * m;
    o.detune.value = (Math.random() - 0.5) * 6; // tiny mechanical wobble
    const og = ctx.createGain();
    og.gain.setValueAtTime(a, t);
    og.gain.exponentialRampToValueAtTime(0.0001, t + dur * life);
    o.connect(og).connect(g); o.start(t); o.stop(t + dur + 0.05);
  });
  out(g, reverb, pan);
}

// a kalimba: a woody, round note that "boings" a hair flat into pitch
function kalimba(freq, { at = 0, dur = 0.9, gain = 0.08, reverb = 0.45, pan = 0 } = {}) {
  const t = ctx.currentTime + at;
  const g = env(t, gain, 0.006, dur);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass";
  lp.frequency.setValueAtTime(freq * 6, t); lp.frequency.exponentialRampToValueAtTime(freq * 1.6, t + dur * 0.6);
  [[1, "triangle", 1], [2, "sine", 0.25], [4.2, "sine", 0.06]].forEach(([m, type, a]) => {
    const o = ctx.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(freq * m * 0.985, t);
    o.frequency.exponentialRampToValueAtTime(freq * m, t + 0.03);
    const og = ctx.createGain(); og.gain.value = a;
    o.connect(og).connect(lp); o.start(t); o.stop(t + dur + 0.05);
  });
  lp.connect(g);
  out(g, reverb, pan);
}

// a harp-like pluck: warm body, highs closing quickly
function pluck(freq, { at = 0, dur = 1.6, gain = 0.06, reverb = 0.65, pan = 0 } = {}) {
  const t = ctx.currentTime + at;
  const g = env(t, gain, 0.003, dur);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.Q.value = 0.6;
  lp.frequency.setValueAtTime(freq * 8, t); lp.frequency.exponentialRampToValueAtTime(freq * 1.3, t + 0.35);
  [[1, 1], [2, 0.45], [3, 0.2], [4, 0.1]].forEach(([m, a]) => {
    const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = freq * m;
    const og = ctx.createGain(); og.gain.value = a;
    o.connect(og).connect(lp); o.start(t); o.stop(t + dur + 0.05);
  });
  lp.connect(g);
  out(g, reverb, pan);
}

// an airy flute: slow breath in, gentle vibrato, a whisper of air on top
function flute(freq, { at = 0, dur = 2.2, gain = 0.035, reverb = 0.9, pan = 0 } = {}) {
  const t = ctx.currentTime + at;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + dur * 0.3);
  g.gain.setValueAtTime(gain, t + dur * 0.6);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = freq;
  const o2 = ctx.createOscillator(); o2.type = "sine"; o2.frequency.value = freq * 2;
  const o2g = ctx.createGain(); o2g.gain.value = 0.12;
  const vib = ctx.createOscillator(); vib.frequency.value = 5.2;
  const vibG = ctx.createGain(); vibG.gain.setValueAtTime(0, t); vibG.gain.linearRampToValueAtTime(freq * 0.006, t + dur * 0.5);
  vib.connect(vibG); vibG.connect(o.frequency); vibG.connect(o2.frequency);
  o.connect(g); o2.connect(o2g).connect(g);
  [o, o2, vib].forEach((x) => { x.start(t); x.stop(t + dur + 0.05); });
  out(g, reverb, pan);
  breath(freq * 3, { at, dur, gain: gain * 0.35, reverb });
}

// filtered noise: breezes and soft swooshes
let noiseBuf = null;
function noiseSrc() {
  if (!noiseBuf) {
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  return s;
}
function breath(center, { at = 0, dur = 1, gain = 0.01, reverb = 0.6 } = {}) {
  const t = ctx.currentTime + at;
  const s = noiseSrc();
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = center; f.Q.value = 1.4;
  const g = env(t, gain, dur * 0.3, dur);
  s.connect(f).connect(g); s.start(t); s.stop(t + dur + 0.05);
  out(g, reverb);
}
function breeze(from, to, { at = 0, dur = 0.8, gain = 0.04, q = 0.7, reverb = 0.6 } = {}) {
  const t = ctx.currentTime + at;
  const s = noiseSrc();
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 3200;
  const g = env(t, gain, dur * 0.4, dur);
  s.connect(f).connect(lp).connect(g); s.start(t); s.stop(t + dur + 0.05);
  out(g, reverb);
}

// ---------- ambient: string pad through slow warm chords + a breeze ----------
// each chord is a soft voicing (low → high); they cross-fade every ~9 s
const CHORDS = [
  [146.83, 220.0, 329.63, 369.99, 440.0],   // D  · A  · E  · F# · A   (Dadd9)
  [98.0, 293.66, 369.99, 493.88, 554.37],    // G  · D  · F# · B  · C#  (Gmaj7#11)
  [123.47, 293.66, 369.99, 440.0, 554.37],   // B  · D  · F# · A  · C#  (Bm9)
  [110.0, 277.18, 329.63, 440.0, 493.88],    // A  · C# · E  · A  · B   (Aadd9)
];
let amb = null;
function makeVoice(bus) {
  // two detuned saws, softened: a quiet string section
  const g = ctx.createGain(); g.gain.value = 0.0001;
  const oscs = [-7, 7].map((cents) => {
    const o = ctx.createOscillator(); o.type = "sawtooth"; o.detune.value = cents;
    o.connect(g); o.start(); return o;
  });
  g.connect(bus);
  return { g, oscs };
}
function startAmbient() {
  if (amb || !live()) return;
  const t = ctx.currentTime;
  const bus = ctx.createGain(); bus.gain.setValueAtTime(0.0001, t); bus.gain.exponentialRampToValueAtTime(0.05, t + 5);
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 900; lp.Q.value = 0.3;
  const lfo = ctx.createOscillator(); lfo.frequency.value = 0.07;
  const lfoG = ctx.createGain(); lfoG.gain.value = 300;
  lfo.connect(lfoG).connect(lp.frequency); lfo.start();
  bus.connect(lp); out(lp, 1);
  const voices = CHORDS[0].map(() => makeVoice(bus));

  // the breeze: looping noise, lowpassed, swelling slowly like wind in grass
  const wind = noiseSrc();
  const wf = ctx.createBiquadFilter(); wf.type = "lowpass"; wf.frequency.value = 520; wf.Q.value = 0.5;
  const wg = ctx.createGain(); wg.gain.value = 0.0001;
  wg.gain.exponentialRampToValueAtTime(0.012, t + 6);
  const wl = ctx.createOscillator(); wl.frequency.value = 0.045;
  const wlG = ctx.createGain(); wlG.gain.value = 0.008;
  wl.connect(wlG).connect(wg.gain);
  const wl2 = ctx.createOscillator(); wl2.frequency.value = 0.11;
  const wl2G = ctx.createGain(); wl2G.gain.value = 220;
  wl2.connect(wl2G).connect(wf.frequency);
  wind.connect(wf).connect(wg); out(wg, 0.5);
  wind.start(); wl.start(); wl2.start();

  amb = { bus, voices, lfo, wind, wl, wl2, wg, timers: [], chord: -1 };
  nextChord();
  scheduleTwinkles();
}
function nextChord() {
  if (!amb) return;
  amb.chord = (amb.chord + 1) % CHORDS.length;
  const t = ctx.currentTime;
  CHORDS[amb.chord].forEach((f, i) => {
    const v = amb.voices[i];
    // fade the voice out, retune it, fade it back in: a gentle bow change
    v.g.gain.cancelScheduledValues(t);
    v.g.gain.setTargetAtTime(0.0001, t, 0.6);
    v.oscs.forEach((o) => o.frequency.setTargetAtTime(f, t + 1.6, 0.05));
    v.g.gain.setTargetAtTime(i === 0 ? 0.32 : 0.16, t + 1.8, 1.2);
  });
  amb.timers.push(setTimeout(nextChord, 9000));
}
function stopAmbient() {
  if (!amb) return;
  const a = amb; amb = null;
  a.timers.forEach(clearTimeout);
  const t = ctx.currentTime;
  a.bus.gain.cancelScheduledValues(t);
  a.bus.gain.setTargetAtTime(0.0001, t, 0.4);
  a.wg.gain.cancelScheduledValues(t);
  a.wg.gain.setTargetAtTime(0.0001, t, 0.4);
  setTimeout(() => {
    a.voices.forEach((v) => v.oscs.forEach((o) => o.stop()));
    [a.lfo, a.wind, a.wl, a.wl2].forEach((x) => x.stop());
  }, 2500);
}
function scheduleTwinkles() {
  if (!amb) return;
  amb.timers.push(setTimeout(() => {
    if (live() && amb && !reduced) {
      // a firefly twinkle: a music-box note somewhere off to one side, and
      // now and then a tiny two- or three-note figure
      const pan = Math.random() * 1.4 - 0.7;
      const k = 5 + Math.floor(Math.random() * 5);
      musicBox(SCALE[k] * 2, { gain: 0.02, dur: 2.2, reverb: 1, pan });
      if (Math.random() < 0.3) {
        const steps = Math.random() < 0.5 ? [-2] : [-1, -3];
        steps.forEach((s, j) => musicBox(SCALE[Math.max(0, k + s)] * 2, { at: 0.28 * (j + 1), gain: 0.016, dur: 2, reverb: 1, pan }));
      }
    }
    scheduleTwinkles();
  }, 2800 + Math.random() * 5200));
}

// ---------- public API ----------
let lastHover = 0;
function throttle(ms) {
  const now = performance.now();
  if (now - lastHover < ms) return false;
  lastHover = now; return true;
}
const note = (i) => SCALE[((i % SCALE.length) + SCALE.length) % SCALE.length];

export const sfx = {
  get enabled() { return enabled; },
  get state() { return ctx ? ctx.state : "none"; },
  setEnabled(on) {
    enabled = !!on;
    try { localStorage.setItem(KEY, enabled ? "1" : "0"); } catch (e) {}
    if (enabled) {
      ensure();
      if (ctx && ctx.state !== "running") ctx.resume();
      applyMaster();
      // "sound on": a little rising music-box hello
      setTimeout(() => { if (live()) { startAmbient(); [0, 2, 4].forEach((k, j) => musicBox(note(k + 3), { at: j * 0.12, gain: 0.05 })); } }, 60);
    } else {
      stopAmbient();
      applyMaster();
    }
    listeners.forEach((fn) => fn(enabled));
  },
  onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); },

  // hovering a glowing bubble / an island: a kalimba note, a tine above it
  hover(i = 0) { if (!live() || !throttle(70)) return; kalimba(note(i), { gain: 0.08 }); musicBox(note(i) * 2, { at: 0.04, gain: 0.018, dur: 1.2 }); },
  // hovering an artwork tile: the faintest music-box tine
  tick() { if (!live() || !throttle(50)) return; musicBox(note(5 + Math.floor(Math.random() * 4)) * 2, { gain: 0.014, dur: 0.9, reverb: 0.5 }); },
  // hovering a treasure-map ✕: two bright tines, a little "found it"
  coin() { if (!live() || !throttle(80)) return; musicBox(note(6) * 2, { gain: 0.04, dur: 1.2 }); musicBox(note(8) * 2, { at: 0.09, gain: 0.04, dur: 1.6 }); },
  // clicking into something: a breeze, then a harp rolls up a warm chord
  open() { if (!live()) return; breeze(300, 2200, { dur: 0.9, gain: 0.035 }); [0, 2, 4, 6, 8].forEach((k, j) => pluck(note(k), { at: 0.06 + j * 0.065, gain: 0.05, dur: 1.8 })); },
  // stepping back / leaving a page: the harp rolls gently down
  back() { if (!live()) return; breeze(1800, 280, { dur: 0.8, gain: 0.03 }); [7, 4, 2].forEach((k, j) => pluck(note(k), { at: 0.05 + j * 0.09, gain: 0.045, dur: 1.4 })); },
  // flicking to the next / previous artwork: a page-turn breath + one pluck
  page(dir = 1) { if (!live()) return; breeze(dir > 0 ? 900 : 1800, dir > 0 ? 1800 : 900, { dur: 0.3, gain: 0.025, q: 0.8, reverb: 0.25 }); pluck(note(dir > 0 ? 7 : 5), { at: 0.04, gain: 0.03, dur: 1 }); },
  // the "Hover around to find more" pop-up: a small music-box motif
  hint() { if (!live()) return; [[4, 0], [7, 0.16], [6, 0.32], [9, 0.5]].forEach(([k, at]) => musicBox(note(k), { at, gain: 0.04, dur: 1.8 })); },
  // the warm dive light: wind rises, a flute breathes, a harp glissando climbs
  dive() { if (!live()) return; breeze(250, 3800, { dur: 2.4, gain: 0.04, reverb: 0.9 }); flute(note(5), { at: 0.2, dur: 2.6, gain: 0.03 }); [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].forEach((k, j) => pluck(note(k), { at: 0.45 + j * 0.06, gain: 0.03, dur: 2 })); },
  // a startled little larva: a woody double chirp
  squeak() { if (!live()) return; kalimba(note(7), { gain: 0.06, dur: 0.3, reverb: 0.2 }); kalimba(note(9), { at: 0.08, gain: 0.05, dur: 0.35, reverb: 0.2 }); },
  // a new chapter of the journey (the beat label changes): a breath of flute
  beat() { if (!live()) return; flute(note(4), { dur: 2.4, gain: 0.026 }); flute(note(7), { at: 0.5, dur: 2.6, gain: 0.02 }); },
};

// main page: resume right away too if sound was left on
export function resumeIfEnabled() {
  if (!enabled) return;
  ensure();
  if (ctx) ctx.resume().then(() => { applyMaster(); startAmbient(); }).catch(() => {});
}
