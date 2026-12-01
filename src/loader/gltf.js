// One GLTFLoader for the whole site that can read the compressed models:
// their shapes are Draco-compressed (decoded by the small WebAssembly decoder
// in public/draco/) and their textures are JPEG (never WebP: iPhone Safari
// renders WebP-textured models black / blown-out). Use this everywhere instead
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

// bump when the model files change, so browsers (iPhones especially) fetch
// the new files instead of reusing old cached copies
const MODELS_VERSION = "3";

export class GLTFLoader extends BaseGLTFLoader {
  constructor(manager) {
    super(manager);
    this.setDRACOLoader(sharedDraco());
  }

  load(url, onLoad, onProgress, onError) {
    const v = /^(blob:|data:)/.test(url) ? url : url + (url.includes("?") ? "&" : "?") + "v=" + MODELS_VERSION;
    return super.load(v, onLoad, onProgress, onError);
  }
}
