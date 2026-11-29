// ============================================================
// Single source of truth: palette, copy, scroll beats, camera.
// Swap placeholder copy / model path here without touching logic.
// ============================================================

export const PALETTE = {
  bg: 0x0b1a33,
  fog: 0x141c40,
  ice: 0xe9eef5,
  iceDim: 0x9fb0c4,
  glow: 0xffc785,
  core: 0xffffff,
};

// Total virtual scroll length as multiples of viewport height.
// Bigger = slower, more cinematic. Stage 0/1 only need the first stretch.
// The landing + intro (story 0 → 0.44) keep their original 3.08 screens; the
// passage, threshold and river get the rest (≈ 2.3× more room than before),
// so they unfold slowly instead of flashing past. See VirtualScroll.js.
export const SCROLL_PAGES = 14.4; // every part ≈ 20% more scroll than the last round
export const LANDING_PAGES = 3.7;
export const STORY_LANDING_END = 0.44;

// The center model. Drop your file at /public/models/ and set the path.
// Until then `placeholder: true` builds a procedural ice crystal.
export const HERO_MODEL = {
  path: "models/creature.glb", // the big ghost creature, sampled as warm points
  placeholder: false,
  scale: 1,
};

// Brand / HUD copy (placeholder — edit freely)
export const COPY = {
  mark: "PORTFOLIO",
  copyright: "// Copyright © 2026",
  rights: ["Prishika Anikesh,", "Creative Visualizer"],
  manifestoLabel: "////// Manifesto",
  manifesto:
    "I design calm, deliberate interfaces at the intersection of motion, systems and story.",
  hint: "Scroll down to discover.",
  // Landing intro (shown on the left while the island sits 3/4 in the corner)
  intro: {
    title: "Hey, I’m Prishika!",
    body:
      "A creatively curious designer with a head full of ideas and a passion for " +
      "bringing them to life. From branding, graphic design and UI/UX to illustration, " +
      "3D and game design (my absolute favourite playground), I love exploring different " +
      "creative worlds, experimenting with ideas, and making things a little less ordinary. " +
      "Basically, I’m here to create, explore, and turn imagination into experiences!",
  },
  about:
    "A multidisciplinary designer working across product, brand and real-time 3D. " +
    "I care about structure you can feel — interfaces that stay quiet until they need " +
    "to move, then move with intent. Previously at studios building tools, identities " +
    "and spaces for teams who sweat the details.",
};

// Contact
export const CONTACT = { email: "prishikaan@gmail.com" };

// ---------- Scroll beats ----------
// Each beat owns a progress range [start, end] in [0,1].
// `label` shows in the bottom-center HUD; camera is interpolated from keyframes.
export const BEATS = [
  { id: "hero",        start: 0.00, end: 0.10, label: "Index",        idx: "00" },
  { id: "deconstruct", start: 0.10, end: 0.30, label: "Intro",        idx: "01" },
  { id: "reform",      start: 0.30, end: 0.44, label: "Glow",         idx: "02" },
  { id: "flythrough",  start: 0.44, end: 0.62, label: "Passage",      idx: "03" },
  { id: "portal",      start: 0.62, end: 0.78, label: "Threshold",    idx: "04" },
  { id: "mascot",      start: 0.78, end: 0.92, label: "Spirit",       idx: "05" },
  { id: "finale",      start: 0.92, end: 1.00, label: "Disperse",     idx: "06" },
];

// Camera keyframes along normalized progress p.
// position & target in world units. Interpolated with Catmull-Rom-ish lerp.
export const CAMERA_KEYFRAMES = [
  // Landing: three resting angles with smooth eased moves between them.
  // A — front, centred
  { p: 0.00, pos: [0.0, 0.85, 8.6], target: [0, 1.45, 0],  fov: 30 },
  { p: 0.05, pos: [0.0, 0.85, 8.6], target: [0, 1.45, 0],  fov: 30 },
  // B — raised 3/4 view, island set in the right-hand side of the frame so the
  //     intro reads on the left (`arc` = sweep around the island, never through it)
  { p: 0.15, pos: [2.9, 2.7, 11.0], target: [-2.6, 1.0, 1.5], fov: 34, arc: true },
  { p: 0.25, pos: [2.9, 2.7, 11.0], target: [-2.6, 1.0, 1.5], fov: 34, arc: true },
  // A again — back to the front, centred
  { p: 0.35, pos: [0.0, 0.85, 8.6], target: [0, 1.45, 0],  fov: 30, arc: true },
  { p: 0.38, pos: [0.0, 0.85, 8.6], target: [0, 1.45, 0],  fov: 30 },
  { p: 0.44, pos: [0.0, 1.5, 1.4],  target: [0, 1.4, -3],  fov: 52 }, // dive into its warm glow
  { p: 0.62, pos: [0.0, 0.1, -2.2], target: [0, 0.1, -7],   fov: 64 }, // into the passage
  { p: 0.78, pos: [0.0, 0.2, -8.5], target: [0, 0.2, -13],  fov: 56 }, // approach the portal
  { p: 0.86, pos: [0.0, 0.3, -14.4],target: [0, 0.45, -19], fov: 52 }, // through the core (whiteout)
  // river: camera just above the water, tilted up, so the waterline sits low in
  // the frame (about 88% down) with open sky above the ghosts
  { p: 0.93, pos: [0.0, 0.12, -14.9],target: [0, 1.4, -19.1], fov: 46 }, // emerge, the ghosts in frame
  { p: 1.00, pos: [0.0, 0.12, -15.7],target: [0, 1.16, -19.1], fov: 44 }, // ease closer as they fade
];

// Content bubbles in the passage + threshold: hover one to reveal its card.
// They're shared out evenly around you — two on each side (ahead, right,
// behind, left), in this order. Their placement is worked out in Dreamscape.js.
// PLACEHOLDER copy — swap in your own titles / lines. A bubble with `href` is
// clickable and opens that page.
export const PLAYGROUND = [
  // The six pebbles with pages: three each side of the portal in mirrored
  // spots (low outer · high middle · low inner), read left to right.
  // atTall: on portrait phones / tablets they stand in two columns instead.
  // left side
  { kicker: "01", title: "Work Experience", line: "Follow the treasure map of where I’ve been.", href: "experience.html", at: [-4.43, -0.32, -7.1], size: 0.8, atTall: [-1.3, 2.75, -7.1] },
  { kicker: "02", title: "Game Design",    line: "The Larvas: my absolute favourite playground.", href: "gamedesign.html", at: [-3.17, 1.92, -7.1], size: 0.62, atTall: [-1.3, 1.05, -7.1] },
  { kicker: "03", title: "UI / UX",        line: "EventMate: an app for every celebration.", href: "uiux.html", at: [-2.01, 0.2, -7.1], size: 0.46, atTall: [-1.3, -0.3, -7.1] },
  // right side
  { kicker: "04", title: "Workfolio",      line: "Three floating islands of the work I’ve made.", href: "workfolio.html", at: [4.43, -0.32, -7.1], size: 0.8, atTall: [1.3, 2.75, -7.1] },
  { kicker: "05", title: "Game Assets",    line: "Mossy ruins, treasure and tiny game worlds.", href: "gameasset.html", at: [3.17, 1.92, -7.1], size: 0.62, atTall: [1.3, 1.05, -7.1] },
  { kicker: "06", title: "Illustrations",  line: "Characters, moods and little odd creatures.", href: "illustrations.html", at: [2.01, 0.2, -7.1], size: 0.46, atTall: [1.3, -0.3, -7.1] },
  // quiet pebbles / no page yet, scattered with the ambient ones
  { kicker: "07", title: "Illustration",   line: "Soft worlds and little characters.", tag: false },
  { kicker: "08", title: "3D",             line: "Glowing scenes like this one.", tag: false },
  { kicker: "09", title: "About Me",       line: "The curious mind behind the bubbles.", tag: false },
];

// Work experience — the marks on the treasure map (experience.html), in order.
// Workfolio: three floating islands, one per chapter of work. Each is its own
// world (a different foundation) but they share the same rock, moss and warm
// night glow, and a trail of light links them in order.
export const WORKFOLIO = [
  {
    numeral: "I",
    name: "The Apothecary Garden",
    place: "Naturitik Care",
    years: "2020 – 2022",
    line: "Where my roots grew: packaging for skincare and haircare, learning how a brand blooms from a single label.",
    model: "models/workfolio/garden.glb",
    glow: 0xffd9a0, // cream gold
    // the packaging: spreads from the catalogue "NATURITIK CARE.pdf", shown on
    // their own, one after another (grouped and named here for reference only)
    portfolio: {
      kind: "catalogue",
      title: "Naturitik Care",
      intro:
        "At Naturitik Care, an <b>organic skincare and haircare</b> brand, I worked on <b>product packaging design</b> " +
        "and branding elements for new product launches, creating cohesive visuals that strengthen brand identity " +
        "and enhance product appeal.",
      dir: "images/workfolio/naturitik/",
      chapters: [
        {
          name: "Skin Care",
          spreads: [
            { img: "nc-03", products: [
              "Vitamin C Facewash",
              "Vitamin C Serum",
              "Vitamin C Toner",
            ] },
            { img: "nc-04", products: [
              "Moisture Melt Lip Balm",
              "Pure Radiance Eye Gel",
            ] },
            { img: "nc-05", products: [
              "Sunscreen SPF 50+",
              "Kumkumadi Oil",
            ] },
            { img: "nc-06", products: [
              "Carbon Clear Facewash",
              "Rose Face Toner",
            ] },
            { img: "nc-07", products: [
              "Multipurpose Cream",
              "Radiant Glow Cream",
            ] },
            { img: "nc-08", products: [
              "Lavender Reverie Facewash",
              "Lavender Reverie Serum",
              "Lavender Reverie Cream",
              "Lavender Reverie Toner",
            ] },
          ],
        },
        {
          name: "Hair Care",
          spreads: [
            { img: "nc-09", products: [
              "Hair Butter",
              "Scalp Scrub",
            ] },
            { img: "nc-10", products: [
              "Anti-Hairfall Shampoo",
              "Anti-Hairfall Oil",
            ] },
            { img: "nc-11", products: [
              "Pure Strands Hair Treatment",
              "Pure Strands Shampoo",
            ] },
          ],
        },
        {
          name: "Body & Bath",
          spreads: [
            { img: "nc-12", products: [
              "Tea Tree Roll On",
              "White Chocolate Wax",
            ] },
            { img: "nc-13", products: [
              "Nature Nest Shampoo",
              "D-Tan Soap",
            ] },
          ],
        },
      ],
    },
  },
  {
    numeral: "II",
    name: "The Ember Studio",
    place: "Maxburn Pvt. Ltd.",
    years: "2023 – 2025",
    line: "Intern to Senior Designer: a busy little studio of social media, packaging, video and a team of three.",
    model: "models/workfolio/studio.glb",
    glow: 0xff9a4a, // ember orange
    // the work itself, from the Behance project "Maxburn – Work Portfolio",
    // shown beside the island when you step closer
    portfolio: {
      title: "Maxburn Pvt. Ltd.",
      intro:
        "At Maxburn Pvt. Ltd., a company spanning <b>fitness, food, and fashion</b>, I led creative design for the food segment, " +
        "<b>Espressoulster Coffee India</b>. My role covered product design, packaging, branding, social media content and " +
        "merchandise design, where I crafted cohesive brand visuals and engaging campaigns that elevated the customer experience " +
        "and strengthened brand identity.",
      dir: "images/workfolio/maxburn/",
      sections: [
        { name: "Statics", images: ["mb-01", "mb-02", "mb-03", "mb-04"] },
        // the cups and the bags & boxes, together under one heading
        { name: "Packaging Design", images: ["mb-05", "mb-06", "mb-07", "mb-08", "mb-09", "mb-10", "mb-11"] },
        // Very Berry and Super Strength left out; the Buy 1 Get 1 and Unlimited
        // Coffee boards (once the bottom row) took their places in mb-13 / mb-14
        { name: "Sunboard Designs", images: ["mb-12", "mb-13", "mb-14"] },
        { name: "Merchandise", images: ["mb-16"] },
      ],
    },
  },
  {
    numeral: "III",
    name: "The Festival Grounds",
    place: "Tessarakt Experiential",
    years: "2025 – Present",
    line: "Ideas made life-size: key visuals, spatial graphics and events taken from concept to the final spotlight.",
    model: "models/workfolio/festival.glb",
    focusTurn: 2.1, // up close, the tent and stage turn ¾ toward the work panel
    glow: 0xb48cff, // twilight violet
    // the work, as three coloured folders stacked on top of each other; each
    // opens to one project. Rows of images share a height (ar = width / height);
    // cut-out mockups (cut: true) float with no backdrop behind them.
    portfolio: {
      kind: "folders",
      title: "Tessarakt Experiential",
      intro: "Ideas made life-size: key visuals, spatial graphics and events taken from concept to the final spotlight.",
      dir: "images/workfolio/jeppesen/",
      folders: [
        {
          color: "#2a52be", // navy blue
          accent: "#6f95ff", // text: navy blue (lifted to read on the dark folder) + white
          labelColor: "#fff", // section titles above the creatives
          name: "Siemens",
          meta: "Energize · annual technology conference",
          dir: "images/workfolio/siemens/",
          intro:
            "<b>ENERGIZE</b> was Siemens SGI's annual technology conference, bringing together industry leaders, developers " +
            "and internal teams to explore innovation, emerging technologies and the future of smart infrastructure, alongside " +
            "employee recognition and celebrations. The event carried three key visuals: <b>Energize</b>, <b>DevCon</b> and " +
            "the <b>Radiance Awards</b>.",
          days: [
            {
              label: "Identity", name: "Three key visuals", line: "Energize · DevCon · Radiance Awards",
              groups: [
                { label: "Energize", rows: [[{ f: "en-kv-energize", ar: 1.779 }]] },
                { label: "DevCon & Radiance Awards", rows: [[{ f: "en-kv-devcon", ar: 1.779 }, { f: "en-kv-radiance", ar: 1.779 }]] },
              ],
            },
            {
              label: "On ground", name: "Event branding", line: "Stage, entrance, photo-ops & more",
              groups: [
                { label: "Stage design", rows: [[{ f: "en-stage-main", ar: 1.793 }]] },
                { label: "Entrance", rows: [[{ f: "en-entrance", ar: 1.775 }]] },
                { label: "Photo-ops", rows: [
                  [{ f: "en-stage-round", ar: 1.333 }],
                  [{ f: "en-infowall", ar: 1.333 }],
                ] },
                { label: "Snapbot backdrop", rows: [[{ f: "en-photowall", ar: 1.485 }]] },
                { label: "Wristbands", rows: [[{ f: "en-wristband", ar: 2.041, cut: true }]] },
              ],
            },
          ],
          credits: [
            { k: "Event for", v: "Siemens" },
            { k: "Project manager", v: "Supriya" },
            { k: "Designer", v: "Prishika" },
          ],
        },
        {
          color: "#5b21b6", // dark purple
          accent: "#c9a8ff", // text: purple + white
          name: "Infosys",
          meta: "Petit Infoscion Day · family celebration",
          dir: "images/workfolio/infosys/",
          intro:
            "<b>Petit Infoscion Day</b> was an annual family celebration hosted by Infosys, bringing together employees and " +
            "their children for a day of creativity, games, interactive experiences and entertainment, celebrating family " +
            "bonds and the spirit of togetherness. The edition was set in an <b>Enchanted Forest</b>.",
          days: [
            {
              label: "Petit", name: "Enchanted Forest", line: "Event branding",
              groups: [
                { label: "Installations", rows: [[{ f: "pt-install-wood", ar: 1.826 }], [{ f: "pt-install-green", ar: 1.844 }]] },
                { label: "Entry pillars", rows: [[{ f: "pt-pillars", ar: 1.827 }]] },
                { label: "Curved flags", rows: [[{ f: "pt-flags-outdoor", ar: 1.768 }]] },
                { label: "DJ console", rows: [[{ f: "pt-counter", ar: 2.62 }]] },
                { label: "Photo-op", rows: [[{ f: "pt-booth", ar: 2.067 }]] },
                { label: "Coupon", rows: [[{ f: "pt-tickets", ar: 1.355, cut: true }]] },
                { label: "Amphitheatre", rows: [[{ f: "pt-backdrop", ar: 2.601 }]] },
                { label: "Wristband", rows: [[{ f: "pt-wristband", ar: 1.947, cut: true, w: 0.9 }]] },
              ],
            },
          ],
          credits: [
            { k: "Event for", v: "Infosys" },
            { k: "Project manager", v: "Komal" },
            { k: "Designer", v: "Prishika" },
          ],
        },
        {
          color: "#ff8a3d",
          accent: "#ff9a52", // orange for the event; each day has its own colour
          name: "Jeppesen ForeFlight",
          meta: "New office inauguration · 2-day event",
          intro:
            "A two-day event celebrating Jeppesen ForeFlight's new office. Day 1, <b style='color:#ff9a52'>Beyond the Horizon</b>, was the " +
            "corporate day with a minimal brand; Day 2, <b style='color:#4ed38c'>Namma Terminal</b>, turned the office into a fun family day. " +
            "Every design for the event was created solely and independently by me.",
          days: [
            {
              label: "Day 1", name: "Beyond the Horizon", accent: "#ff9a52", line: "The corporate day · minimal branding",
              groups: [
                { label: "Key visual", rows: [[{ f: "bth-kv", ar: 1.779, hero: true }]] },
              ],
            },
            {
              label: "Day 2", name: "Namma Terminal", accent: "#4ed38c", line: "The family fun day · key visual & branding",
              groups: [
                { label: "Key visual", rows: [[{ f: "nt-kv", ar: 1.779 }]] },
                { label: "Registration desk", rows: [[{ f: "nt-table", ar: 1.495 }]] },
                { label: "Office branding", rows: [[{ f: "nt-office", ar: 1.768 }]] },
                { label: "Invitation · boarding pass", rows: [[{ f: "nt-boarding", ar: 1.375, cut: true }]] },
                { label: "Activity details · family passport", rows: [[{ f: "nt-passports", ar: 2.417, cut: true, w: 1 }]] },
                { label: "Activity easel stands", rows: [
                  [{ f: "nt-easels", ar: 1.768 }],
                  ["03", "04", "08", "12"].map((n) => ({ f: `nt-game-${n}`, ar: 0.667 })),
                ] },
              ],
            },
          ],
          // the project's credits, shown at the end of the folder
          credits: [
            { k: "Event for", v: "Jeppesen ForeFlight" },
            { k: "Project manager", v: "Supriya" },
            { k: "Designer", v: "Prishika" },
          ],
        },
      ],
    },
  },
];

export const EXPERIENCE = [
  {
    role: "Packaging Designer",
    company: "Naturitik Care",
    years: "2020 – 2022",
    text:
      "Designed product packaging for skincare and haircare ranges, developed branding for new " +
      "product launches, and created marketing collaterals to strengthen brand identity and market presence.",
  },
  {
    role: "Senior Graphic Designer",
    company: "Maxburn Pvt. Ltd.",
    years: "2023 – 2025",
    text:
      "Started my journey as an intern and grew into the role of Senior Designer, leading a team of " +
      "three junior designers while overseeing social media creatives, packaging design, video editing, " +
      "and end-to-end design execution, driving creativity and collaboration across projects.",
  },
  {
    role: "Senior Visualizer",
    company: "Tessarakt Experiential",
    years: "2025 – Present",
    text:
      "Develop key visuals and creative concepts, create moodboards and pitch decks, design event " +
      "branding, spatial graphics and signage, and oversee digital and print collaterals. Collaborate " +
      "closely with project managers and production teams to execute corporate events and festivals " +
      "from concept to completion.",
  },
];

// Selected-work placeholders (surfaced later as overlay panels)
export const WORK = [
  { title: "Aurora OS",      role: "Product Design · Systems", year: "2025" },
  { title: "Field Notes",    role: "Brand · Art Direction",    year: "2024" },
  { title: "Tideline",       role: "Web · Interaction",        year: "2024" },
  { title: "Monolith",       role: "Motion · 3D",              year: "2023" },
];

export const SOCIALS = [
  { label: "Instagram", href: "https://www.instagram.com/prishu_._/" },
  { label: "X / Twitter", href: "#" },
  { label: "LinkedIn", href: "https://www.linkedin.com/in/prishikaanikesh" },
  { label: "Email", href: "mailto:prishikaan@gmail.com" },
];
