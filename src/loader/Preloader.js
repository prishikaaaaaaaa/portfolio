// Minimal preloader driven by THREE.DefaultLoadingManager + a synthetic ramp so
// the bar always reaches 100 even with few real assets. Line-tick aesthetic.
export class Preloader {
  constructor() {
    this.el = document.getElementById("preloader");
    this.line = document.getElementById("preloader-line");
    this.pct = document.getElementById("preloader-pct");
    this._p = 0;
    this._target = 0.15;
    this._done = false;
  }

  setProgress(v) {
    this._target = Math.max(this._target, Math.min(1, v));
  }

  tick() {
    if (this._done) return;
    this._p += (this._target - this._p) * 0.08;
    const pct = Math.round(this._p * 100);
    this.line.style.width = `${this._p * 100}%`;
    this.pct.textContent = pct;
  }

  finish(cb) {
    this._target = 1;
    const wait = () => {
      this._p += (1 - this._p) * 0.12;
      this.line.style.width = `${this._p * 100}%`;
      this.pct.textContent = Math.round(this._p * 100);
      if (this._p > 0.995) {
        this._done = true;
        this.el.classList.add("done");
        setTimeout(() => { this.el.style.display = "none"; cb && cb(); }, 900);
      } else {
        requestAnimationFrame(wait);
      }
    };
    wait();
  }
}
