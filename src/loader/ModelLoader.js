import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Loads a .glb/.gltf (DRACO supported) and returns a single MERGED mesh so a point
// cloud can sample the WHOLE model (body + hat + scarf …), not just the first part.
let _draco = null;

export function loadModelMesh(url) {
  if (!_draco) {
    _draco = new DRACOLoader();
    _draco.setDecoderPath("https://www.gstatic.com/draco/versioned/decoders/1.5.7/");
  }
  const loader = new GLTFLoader();
  loader.setDRACOLoader(_draco);

  return new Promise((resolve, reject) => {
    loader.load(
      url,
      (gltf) => {
        // collect every mesh's geometry, baked into world space, position-only
        const geos = [];
        gltf.scene.updateWorldMatrix(true, true);
        gltf.scene.traverse((o) => {
          if (o.isMesh && o.geometry) {
            let g = o.geometry.clone();
            g.applyMatrix4(o.matrixWorld);
            if (g.index) g = g.toNonIndexed();
            const posGeo = new THREE.BufferGeometry();
            posGeo.setAttribute("position", g.attributes.position.clone());
            geos.push(posGeo);
          }
        });
        if (!geos.length) return reject(new Error("No mesh geometry in model"));

        let merged = geos.length === 1 ? geos[0] : mergeGeometries(geos, false);
        if (!merged) return reject(new Error("Geometry merge failed"));

        // center + uniform scale
        merged.computeBoundingBox();
        const box = merged.boundingBox;
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);
        const s = 1.4 / (Math.max(size.x, size.y, size.z) || 1);
        merged.translate(-center.x, -center.y, -center.z);
        merged.scale(s, s, s);

        resolve(new THREE.Mesh(merged, new THREE.MeshBasicMaterial()));
      },
      undefined,
      (err) => reject(err)
    );
  });
}
