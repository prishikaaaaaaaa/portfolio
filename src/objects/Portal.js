import * as THREE from "three";
import { PALETTE } from "../config.js";
import { makeGlowGlass } from "../world/glowGlass.js";

// The threshold: a translucent warm-glass ring with a glowing amber rim and an
// original broken-arc glyph, a warm core behind them. Fades in through the passage; as the camera
// dives in, the core swells to fill the frame (whiteout) into the next scene.
export class Portal {
  constructor() {
    this.group = new THREE.Group();
    this.group.position.set(0, 0.25, -12.5);
    this._build();
  }

  _build() {
    // bright glowing rim (picked up heavily by bloom)
    this.rimMat = new THREE.MeshBasicMaterial({
      color: 0xffb866, transparent: true, opacity: 0, depthWrite: false, // warm gold rim
    });
    // translucent glowing body of the ring (same look as the creatures)
    this.iceMat = makeGlowGlass({ opacity: 0, inner: 0.4, rim: 2.4 });

    const outerIce = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.3, 24, 120), this.iceMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.06, 16, 140), this.rimMat);
    this.group.add(outerIce, rim);

    // original broken-arc glyph (two offset partial rings — not a letterform)
    const arcA = new THREE.Mesh(
      new THREE.TorusGeometry(1.05, 0.06, 12, 80, Math.PI * 1.35), this.rimMat);
    arcA.rotation.z = Math.PI * 0.22;
    const arcB = new THREE.Mesh(
      new THREE.TorusGeometry(0.58, 0.05, 12, 64, Math.PI * 1.1), this.rimMat);
    arcB.rotation.z = -Math.PI * 0.55;
    this.group.add(arcA, arcB);

    // bright core behind the rings (what we dive into)
    this.coreMat = new THREE.MeshBasicMaterial({ color: 0xffa24a, transparent: true, opacity: 0, depthWrite: false }); // warm amber (was near-white)
    this.core = new THREE.Mesh(new THREE.SphereGeometry(0.55, 40, 40), this.coreMat);
    this.core.position.z = -2.0; // world ≈ -14.5
    this.group.add(this.core);

    this.coreLight = new THREE.PointLight(PALETTE.glow, 0, 26, 2);
    this.coreLight.position.set(0, 0, -1.8);
    this.group.add(this.coreLight);

    this._spinA = arcA;
    this._spinB = arcB;

    // the portal STANDS on the ground: everything below ground level is cut away
    // (world y = GROUND), so it reads as an arch even where there's no grass
    // under it (the Spirit approach). Below the grass this changes nothing.
    const GROUND = -0.8;
    const cut = [new THREE.Plane(new THREE.Vector3(0, 1, 0), -GROUND)];
    for (const m of [this.rimMat, this.iceMat, this.coreMat]) m.clippingPlanes = cut;
  }

  update(progress, elapsed) {
    const S = THREE.MathUtils.smoothstep;
    const appear = S(progress, 0.50, 0.66); // fades in through the passage
    const dive = S(progress, 0.74, 0.84);   // core blooms as we plunge in
    const recede = S(progress, 0.84, 0.90); // core + rings fade so the chamber shows

    const ringFade = appear * (1 - recede);
    // fully skip it while faded out: even invisible, it would still punch
    // holes in the far sky behind it
    this.group.visible = appear > 0.001 && recede < 0.999;
    if (!this.group.visible) return;
    this.rimMat.opacity = ringFade;
    this.iceMat.opacity = ringFade * 0.65;
    this.iceMat.userData.glow.value = 0.85 + 0.15 * Math.sin(elapsed * 1.4);

    // slow rotation of the whole seal + counter-spinning glyph arcs
    this.group.rotation.z = elapsed * 0.05;
    this._spinA.rotation.z += 0.004;
    this._spinB.rotation.z -= 0.006;

    // core: blooms to a whiteout on the dive, then fades as we pass through
    this.coreMat.opacity = Math.max(appear * 0.85, dive) * (1 - recede);
    this.core.scale.setScalar(0.6 + appear * 0.3 + dive * 4.2);
    this.coreLight.intensity = (appear * 4 + dive * 14) * (1 - recede); // fully off in the chamber
  }
}
