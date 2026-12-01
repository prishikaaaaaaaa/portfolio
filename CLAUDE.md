# Prishika's portfolio: guide for Claude Code

A scroll-driven WebGL portfolio built with Vite, Three.js r169, pmndrs `postprocessing` and Lenis.
The whole home page is one continuous 3D film:
- scrolling moves the camera, not the page
- six side pages hold the actual work

- **Live site:** https://prishikaaaaaaaa.github.io/portfolio/
- **Repo:** https://github.com/prishikaaaaaaaa/portfolio (branch `main`)
- **Owner:** Prishika Anikesh, a designer, not a developer. Explain things in plain words, show results visually (screenshots), and avoid jargon.

## Everyday commands

```bash
npm install          # first time on a new machine (needs Node 20+)
npm run dev          # local dev server -> http://localhost:5173 (or the port it prints)
npm run build        # production build into dist/
npm run preview      # serve dist/ to check the real build
```

`.claude/launch.json` defines a `portfolio-dev` server on port 5178 for the Claude desktop app's browser preview.

## Deploying (how the live site updates)

1. Push to `main`.
2. `.github/workflows/deploy.yml` builds with Node 20 (`npm ci` then `npm run build`) and publishes `dist/` to GitHub Pages.
3. The live link updates in about a minute.

Check the run with `gh run list --limit 3` or `gh run watch`. Always build locally first (`npm run build`) so you don't push a broken site.

The site is served from a subfolder (`/portfolio/`), so:
- `vite.config.js` uses `base: "./"`
- every asset path in code must be **relative**: `"models/x.glb"` and `"images/x.webp"`, never `"/models/x.glb"`

Commit identity: name `Prishika Anikesh`, email `362487341+prishikaaaaaaaa@users.noreply.github.com`. Never use a personal email in commits.

## Rules that must not break (each one has bitten us before)

1. **No WebP textures inside `.glb` models.** iPhone Safari renders them black, or as a blown-out white glow.
   - Model textures are JPEG.
   - WebP is fine for ordinary page images in `public/images/`.
2. **When any model file changes, bump `MODELS_VERSION` in `src/loader/gltf.js`.** It is appended as `?v=` to every model URL, so phones drop cached old copies.
3. **Compress models only from the originals, never from `public/models/`.**
   - Command: `bash scripts/compress-models.sh [originals-folder] [one-file.glb]`. The originals folder defaults to `../model-originals`.
   - The pipeline: resize to 2048 → JPEG → Draco.
   - The full-quality originals are **not** in git. They live in the `model-originals/` folder next to this project (the handoff zip includes it).
4. **Always load models through `src/loader/gltf.js`**, not three's GLTFLoader directly. It wires up the Draco decoder in `public/draco/` and adds the cache-bust.
5. **Test the phone layout.** The site must keep working on iPhone and Android.
   - Phones held upright see a "rotate your phone" gate (`src/ui/rotateGate.js`); sideways they get the desktop layout.
   - Phones get lighter settings from `src/perf.js`: lower pixel ratio, fewer grass blades, a cheaper river reflection.
   - `adaptResolution()` in `main.js` lowers the resolution on the fly when frames drop.
   - Touch devices show the hint "Tap a pebble" instead of "Hover around to find more".

## How the home page works

- `index.html` → `src/main.js`, which creates the renderer, the scene and every object, and runs the render loop.
- `src/scroll/VirtualScroll.js` sets up a Lenis virtual scroll that loops.
  - It turns page scroll ("raw") into **story progress `p` from 0 to 1**, and everything else is keyed to `p`.
  - The landing (story progress 0 → 0.44) takes `LANDING_PAGES` screens; the rest of the journey is stretched over the remaining screens.
  - Lengths are in `config.js` (`SCROLL_PAGES` 14.4, `LANDING_PAGES` 3.7).
  - Smoothness comes from Lenis `lerp` plus a frame-rate-independent damping of `p` in `raf`.
- `src/scroll/cameraPath.js` plus `CAMERA_KEYFRAMES` in `config.js` set where the camera is at each `p`.

### Beats (in `config.js`, `BEATS`)

| p range | Beat | What you see | Main file |
|---|---|---|---|
| 0.00–0.44 | Index / Intro / Glow | Landing diorama: mossy island, big glowing ghost creature, small creatures, flowers, intro text on the left | `src/objects/Landing.js`, `src/ui/panels.js` |
| 0.44–0.62 | Passage | Glowing pebbles over grass and water. Six are clickable "content bubbles" linking to the side pages | `src/world/Dreamscape.js`, `PLAYGROUND` in `config.js` |
| 0.62–0.78 | Threshold | Glowing glass ring portal, white-out dive | `src/objects/Portal.js` |
| 0.78–1.00 | Spirit / Disperse | Final river scene, then the ghost dissolves into points | `src/objects/Mascot.js` |

The final river scene (`Mascot.js`) contains:
- a mirror-like river (`Reflector`)
- 1 big ghost in the water
- 2 ghosts on each of the two front grassy islands, placed by `GHOST_SPOTS` (`x`, `z`, and `k` for size); they sit on the ground via a raycast in `_seatGhosts()`
- islands built from `[x, z, width, turn, hostsGhosts, flattenTop]` entries
- glowing flowers and leaves from `_plantFlora()`, kept out of the line of sight to the ghosts
- grassy corner banks
- the purple mountain illustration behind it all (`src/objects/Mountains.js` + `public/images/final-mountains.webp`)
  - `setAspect()` sizes it to the screen shape
  - the image's sky is faded to transparent; only the moon is kept

The contact block ("Let's …glow", email and social links) is a panel in `src/ui/panels.js` (p 0.905 → 0.966). It is styled by `.panel--contact` and `.p-big--line` (purple `#c9a6ff`) in `src/style.css`; its `top` is 13%.

### Shared world pieces (`src/world/`)

`Terrain`, `Grass` (instanced blades, count set per device), `Fireflies`, `Stars`, `Lanterns` (sky lanterns), `Lighting`, `glowGlass` (the warm translucent ghost material), `cloudTexture`.

Other shared pieces:
- Post effects (bloom, grain, vignette …): `src/post/Composer.js`
- HUD (corner text, beat label, progress rail, sound toggle): `src/ui/hud.js`
- Sound is synthesised live in `src/audio/sfx.js` (no audio files)

### Not used right now (kept as alternatives)

None of these are imported anywhere, so they're safe to ignore or delete:
- `src/objects/Carnival.js`, `DreamWorld.js`, `LanternTown.js`: alternative far-shore scenery
- `src/objects/HeroObject.js`, `src/ui/constellation.js`

## Side pages (one HTML file + one folder in `src/` each)

| Page | Files | Content |
|---|---|---|
| Work Experience | `experience.html`, `src/experience/` | Treasure-map image with 3 marks; text in `EXPERIENCE` in `config.js` |
| Workfolio | `workfolio.html`, `src/workfolio/` | Three floating 3D islands (`public/models/workfolio/*.glb`) with project galleries; data in `WORKFOLIO` in `config.js`; images in `public/images/workfolio/` |
| Game Design | `gamedesign.html`, `src/gamedesign/` | "The Larvas" panels, `public/images/gamedesign/` |
| Game Assets | `gameasset.html`, `src/gameasset/` | Renders, turntable videos (`public/videos/gameasset/`), 3D props (`props3d.js`, `public/models/gameasset/`) |
| UI / UX | `uiux.html`, `src/uiux/` | EventMate case study + embedded Figma |
| Illustrations | `illustrations.html`, `src/illustrations/` | Artworks floating in the night sky |

The shared frame for side pages (HUD, grain, back link) is `src/ui/sidePage.js`. The shared night sky is `src/ui/nightSky.js`, and the shared image viewer is `src/ui/lightbox.js`.

**Adding a new side page:**
1. Copy an existing `xxx.html` and its `src/xxx/` folder.
2. Add the page to `rollupOptions.input` in `vite.config.js`. Without this, it won't be built.
3. Point a bubble's `href` at it in `PLAYGROUND`.

## Where to change common things

- **Text and copy:** name, intro, socials and email are in `src/config.js` (`COPY`, `CONTACT`, `SOCIALS`, `PLAYGROUND`, `EXPERIENCE`, `WORKFOLIO`).
- **Colours:** `PALETTE` in `config.js`; page styling in `src/style.css` and each side page's CSS.
- **Scroll length and speed:** `SCROLL_PAGES` and `LANDING_PAGES` in `config.js`. Lenis `lerp` and the touch/wheel multipliers are in `VirtualScroll.js`.
- **Final scene layout:** constants at the top of `src/objects/Mascot.js`.
- **Mountain picture:**
  1. Replace `public/images/final-mountains.webp`. The sky should be transparent; around 3000 px wide is enough.
  2. Update `IMG_ASPECT` in `Mountains.js` to the new width ÷ height.
- **Phone performance:** `src/perf.js` (`dprCap`, `dprMin`, `reflectRes`) and the blade count in `src/world/Grass.js`.

## Checking your work

- Run `npm run dev` and open it in the browser preview. To jump to a point in the journey, run `window.__app.vscroll.jumpTo(0.9)` in the console (any story progress 0–1).
- Check a phone-sized view with a landscape viewport around 740×360.
- After changes: `npm run build`, commit, push, then confirm the GitHub Actions run succeeded and the live site looks right.
