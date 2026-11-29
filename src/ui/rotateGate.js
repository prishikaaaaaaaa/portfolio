// Phones held upright: the portfolio is designed for a wide (landscape)
// screen, so instead of squeezing it into a tall column we ask the visitor to
// turn the phone sideways. Sideways, every page shows the same layout and
// placements as on a computer. Tablets / iPads and computers never see this.
//
// A web page can't rotate the phone itself (iPhone browsers don't allow it at
// all). On Android, the "Go fullscreen" button enters fullscreen and asks the
// browser to lock the screen sideways.

const PHONE = "(hover: none) and (pointer: coarse) and (max-width: 600px), (hover: none) and (pointer: coarse) and (max-height: 600px)";

export function initRotateGate() {
  if (typeof window === "undefined" || !window.matchMedia(PHONE).matches) return;
  if (document.getElementById("rotate-gate")) return;

  const css = document.createElement("style");
  css.textContent = `
    #rotate-gate {
      position: fixed; inset: 0; z-index: 2147483000;
      display: none; flex-direction: column; align-items: center; justify-content: center; gap: 22px;
      padding: 32px; text-align: center;
      background: radial-gradient(120% 80% at 50% 40%, #121a36 0%, #070a18 60%, #04060f 100%);
      color: #e9eef5; font-family: "IBM Plex Mono", ui-monospace, monospace;
    }
    @media (orientation: portrait) { #rotate-gate { display: flex; } }
    #rotate-gate .rg-phone {
      width: 58px; height: 96px; border-radius: 12px; position: relative;
      border: 2px solid #ffc785; box-shadow: 0 0 24px rgba(255, 178, 102, 0.35), inset 0 0 14px rgba(255, 178, 102, 0.15);
      animation: rg-turn 2.6s cubic-bezier(.65,0,.35,1) infinite;
    }
    #rotate-gate .rg-phone::after {
      content: ""; position: absolute; left: 50%; bottom: 7px; width: 14px; height: 3px; margin-left: -7px;
      border-radius: 2px; background: rgba(255, 199, 133, 0.7);
    }
    #rotate-gate .rg-glow {
      position: absolute; inset: 22px 12px; border-radius: 50% 50% 40% 40%;
      background: radial-gradient(circle at 50% 45%, #fff1d6 0%, #ffcf8f 45%, rgba(255, 173, 94, 0) 75%);
      opacity: 0.85;
    }
    @keyframes rg-turn { 0%, 20% { transform: rotate(0deg); } 50%, 75% { transform: rotate(-90deg); } 100% { transform: rotate(0deg); } }
    #rotate-gate h2 { margin: 6px 0 0; font-size: 20px; font-weight: 700; color: #ffc785; letter-spacing: 0.02em; }
    #rotate-gate p { margin: 0; max-width: 30ch; font-size: 12.5px; line-height: 1.7; color: rgba(233, 238, 245, 0.75); }
    #rotate-gate button {
      margin-top: 6px; padding: 11px 18px; border-radius: 6px; cursor: pointer;
      font: 600 11px/1 "IBM Plex Mono", ui-monospace, monospace; letter-spacing: 0.18em; text-transform: uppercase;
      color: #1a1206; background: #ffc785; border: 0; box-shadow: 0 8px 24px rgba(255, 170, 80, 0.35);
    }
    @media (prefers-reduced-motion: reduce) { #rotate-gate .rg-phone { animation: none; transform: rotate(-90deg); } }
  `;
  document.head.appendChild(css);

  const gate = document.createElement("div");
  gate.id = "rotate-gate";
  gate.setAttribute("role", "dialog");
  gate.setAttribute("aria-label", "Turn your phone sideways");
  const canLock = !!(document.documentElement.requestFullscreen && screen.orientation && screen.orientation.lock);
  gate.innerHTML =
    `<div class="rg-phone" aria-hidden="true"><div class="rg-glow"></div></div>` +
    `<h2>Turn your phone sideways</h2>` +
    `<p>This portfolio is a little world made for a wide screen. Rotate your phone to step inside.</p>` +
    (canLock ? `<button type="button">Go fullscreen</button>` : "");
  document.body.appendChild(gate);

  const btn = gate.querySelector("button");
  if (btn) {
    btn.addEventListener("click", async () => {
      try {
        await document.documentElement.requestFullscreen({ navigationUI: "hide" });
        await screen.orientation.lock("landscape");
      } catch (e) {
        /* not allowed on this browser: the prompt stays until the phone is turned */
      }
    });
  }
}
