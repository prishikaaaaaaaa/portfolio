import * as THREE from "three";

// The far shore: the user's moonlit mountain illustration (violet snowy
// peaks, a crescent moon, layered pine forest), standing as one big flat
// picture far behind the river. Its sky melts away at the top into the
// scene's own night sky (only the moon is kept), and its bottom edge sinks
// below the waterline so the river meets the forest and mirrors it.
// Drawn without scene fog; update(vis) fades it.

const IMG_ASPECT = 4095 / 1522;

export class Mountains {
  constructor() {
    this.group = new THREE.Group();
    const tex = new THREE.TextureLoader().load("images/final-mountains.webp");
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 4;
    this.mat = new THREE.MeshBasicMaterial({
      map: tex, transparent: true, opacity: 0, fog: false, depthWrite: false, toneMapped: false,
    });
    this.plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), this.mat);
    this.plane.position.z = -62;
    this.plane.renderOrder = -8;
    this.group.add(this.plane);
    this.setAspect(window.innerWidth / window.innerHeight);
  }

  // size the picture to the screen shape: just wider than the view (the view
  // at that distance is ~64 wide per unit of aspect), with its bottom a little
  // under the water so the forest meets the river; on very wide screens it
  // sinks a bit more so the peaks stay under the headline
  setAspect(a) {
    const W = 64.3 * a * 1.08;
    const H = W / IMG_ASPECT;
    const bottom = Math.min(-0.1 * H, 33 - 0.84 * H);
    this.plane.scale.set(W, H, 1);
    this.plane.position.y = bottom + H / 2;
  }

  update(vis) {
    this.group.visible = vis > 0.001;
    this.mat.opacity = vis;
  }
}
