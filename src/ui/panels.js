import { COPY, CONTACT, SOCIALS } from "../config.js";

// Scroll-triggered content overlays (Intro, Contact), keyed to
// progress ranges so they fade in over the matching 3D beats. HUD-styled, minimal.
export class Panels {
  constructor() {
    this.root = document.createElement("div");
    this.root.id = "panels";
    document.body.appendChild(this.root);

    this.defs = [
      {
        id: "intro",
        start: 0.125,
        end: 0.275,
        pos: "left panel--intro",
        html:
          `<h1 class="p-title">${COPY.intro.title}</h1>` +
          `<p class="p-body">${COPY.intro.body}</p>`,
      },
      {
        id: "contact",
        start: 0.905, // once the camera is low over the river, so it never sits on the ghosts
        end: 0.966,   // stays through the start of the scatter, fades once the points spray up
        pos: "center-top panel--contact",
        html:
          `<div class="p-big p-big--line">Let’s make something that glows.</div>` +
          `<nav class="p-links">` +
          [
            { label: "Email", href: `mailto:${CONTACT.email}` },
            SOCIALS.find((s) => s.label === "LinkedIn"),
            SOCIALS.find((s) => s.label === "Instagram"),
          ]
            .filter(Boolean)
            .map((l) => `<a class="p-link" href="${l.href}"${l.href.startsWith("mailto:") ? "" : ' target="_blank" rel="noopener"'}>${l.label}</a>`)
            .join('<span class="p-link-sep">/</span>') +
          `</nav>`,
      },
    ];

    this.panels = this.defs.map((def) => {
      const el = document.createElement("div");
      el.className = `panel panel--${def.pos}`;
      el.id = `panel-${def.id}`;
      el.innerHTML = def.html;
      this.root.appendChild(el);
      return { def, el, shown: false };
    });
  }

  update(progress) {
    for (const p of this.panels) {
      const show = progress >= p.def.start && progress < p.def.end;
      if (show !== p.shown) {
        p.shown = show;
        p.el.classList.toggle("show", show);
      }
    }
  }
}
