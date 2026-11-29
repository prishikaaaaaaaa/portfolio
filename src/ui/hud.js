import { COPY, BEATS, SOCIALS } from "../config.js";

// Builds the fixed HUD layer and updates beat label + progress rail by scroll.
export class HUD {
  constructor(onToggleSound) {
    this.el = document.getElementById("hud");
    this.onToggleSound = onToggleSound;
    this.soundOn = false;
    this._build();
  }

  _build() {
    this.el.innerHTML = `
      <div class="hud__corner hud__tl">
        <div class="hud__mark"><b>${COPY.mark}</b></div>
        <div class="hud__sub">${COPY.rights.join("<br>")}</div>
      </div>

      <div class="hud__corner hud__bl">
        <div class="hud__hint"><span class="tick"></span>${COPY.hint}</div>
      </div>

      <div class="hud__corner hud__br">
        <span class="hud__sound live" id="sound-toggle">
          <span class="ico" id="sound-ico">${iconMuted()}</span>
          <span id="sound-label">Sound: Off</span>
        </span>
      </div>

      <div class="hud__rail"><i id="rail-dot"></i></div>

      <div class="hud__beat" id="beat">
        <span class="idx" id="beat-idx">00</span>
        <span class="bracket">[</span>
        <span id="beat-label">Index</span>
        <span class="bracket">]</span>
      </div>

      <div class="hud__social" id="social">
        ${SOCIALS.map((s, i) => `
          <a class="s-item${i === 0 ? " active" : ""}" data-i="${i}"
             href="${s.href}" target="_blank" rel="noopener">${s.label}</a>
        `).join('<span class="s-sep">/</span>')}
      </div>
    `;

    this.beat = this.el.querySelector("#beat");
    this.beatIdx = this.el.querySelector("#beat-idx");
    this.beatLabel = this.el.querySelector("#beat-label");
    this.railDot = this.el.querySelector("#rail-dot");
    this.tl = this.el.querySelector(".hud__tl");
    this._tlAway = false;

    const toggle = this.el.querySelector("#sound-toggle");
    toggle.addEventListener("click", () => this._toggleSound());

    this._currentBeat = null;

    // social carousel
    this.social = this.el.querySelector("#social");
    this.sItems = Array.from(this.el.querySelectorAll(".s-item"));
    this._sActive = 0;
    this._socialShown = false;
    this.sItems.forEach((a) => {
      a.addEventListener("mouseenter", () => this._setActive(+a.dataset.i, true));
    });
  }

  _setActive(i, pause = false) {
    this._sActive = (i + this.sItems.length) % this.sItems.length;
    this.sItems.forEach((a, k) => a.classList.toggle("active", k === this._sActive));
    if (pause) this._pauseUntil = performance.now() + 2500;
  }

  _tickCarousel() {
    if (!this._socialShown) return;
    const now = performance.now();
    if (this._pauseUntil && now < this._pauseUntil) return;
    if (!this._lastAdvance || now - this._lastAdvance > 2200) {
      this._lastAdvance = now;
      this._setActive(this._sActive + 1);
    }
  }

  ready() {
    this.el.classList.add("ready");
  }

  _toggleSound() {
    this.setSound(!this.soundOn);
    if (this.onToggleSound) this.onToggleSound(this.soundOn);
  }

  // show the sound state without toggling it (e.g. remembered from last visit)
  setSound(on) {
    this.soundOn = !!on;
    this.el.querySelector("#sound-ico").innerHTML = this.soundOn ? iconOn() : iconMuted();
    this.el.querySelector("#sound-label").textContent = this.soundOn ? "Sound: On" : "Sound: Off";
  }

  update(progress) {
    // progress rail dot
    this.railDot.style.top = `${progress * 100}%`;

    // the PORTFOLIO / name block slowly fades away as the intro begins and
    // stays gone for the rest of the journey; it returns only at the start
    // of the loop (the landing's first front view)
    const tlAway = progress >= 0.1;
    if (tlAway !== this._tlAway) {
      this._tlAway = tlAway;
      this.tl.classList.toggle("away", tlAway);
    }

    // active beat
    const beat = BEATS.find((b) => progress >= b.start && progress < b.end) || BEATS[BEATS.length - 1];
    if (beat && beat.id !== this._currentBeat) {
      if (this._currentBeat && this.onBeat) this.onBeat(beat);
      this._currentBeat = beat.id;
      this.beatIdx.textContent = beat.idx;
      this.beatLabel.textContent = beat.label;
      this.beat.classList.add("show");
    }

    // social carousel appears in the final chamber; swap with the beat label there
    const showSocial = false; // the links now sit under the contact line (see panels.js)
    if (showSocial !== this._socialShown) {
      this._socialShown = showSocial;
      this.social.classList.toggle("show", showSocial);
      this.beat.classList.toggle("hide", showSocial);
    }
    this._tickCarousel();
  }
}

function iconMuted() {
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6">
    <path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9l5 6M21 9l-5 6"/></svg>`;
}
function iconOn() {
  return `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.6">
    <path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 010 7M19 6a8 8 0 010 12"/></svg>`;
}
