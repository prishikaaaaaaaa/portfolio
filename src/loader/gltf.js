// One GLTFLoader for the whole site that can read the compressed models:
// their shapes are Draco-compressed (decoded by the small WebAssembly decoder
// in public/draco/) and their textures are WebP. Use this everywhere instead
// of importing three's GLTFLoader directly.
import { GLTFLoader as BaseGLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";

let draco = null;
function sharedDraco() {
  if (!draco) {
    draco = new DRACOLoader();
    // relative, so it works at the site root or under a subfolder (GitHub Pages)
    draco.setDecoderPath("draco/");
    draco.setDecoderConfig({ type: "wasm" });
  }
  return draco;
}

export class GLTFLoader extends BaseGLTFLoader {
  constructor(manager) {
    super(manager);
    this.setDRACOLoader(sharedDraco());
  }
}
