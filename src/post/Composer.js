import * as THREE from "three";
import {
  EffectComposer,
  RenderPass,
  EffectPass,
  Effect,
  BloomEffect,
  NoiseEffect,
  VignetteEffect,
  SMAAEffect,
  BlendFunction,
} from "postprocessing";
import { PERF } from "../perf.js";

// --- Custom radial chromatic aberration (non-convolution, merges freely) ---
// Samples the input buffer at a radial offset for R and B. `offset` is driven by
// scroll velocity in the loop to create lens stress on fast camera moves.
const chromaFrag = /* glsl */ `
  uniform float offset;
  void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor) {
    vec2 dir = uv - 0.5;
    float d = dot(dir, dir);            // stronger toward edges
    vec2 o = dir * offset * (0.4 + d * 2.2);
    float r = texture2D(inputBuffer, uv - o).r;
    float b = texture2D(inputBuffer, uv + o).b;
    outputColor = vec4(r, inputColor.g, b, inputColor.a);
  }
`;

class ChromaticAberration extends Effect {
  constructor(offset = 0.0018) {
    super("ChromaticAberration", chromaFrag, {
      uniforms: new Map([["offset", new THREE.Uniform(offset)]]),
    });
  }
  set offset(v) { this.uniforms.get("offset").value = v; }
  get offset() { return this.uniforms.get("offset").value; }
}

export function createComposer(renderer, scene, camera) {
  const composer = new EffectComposer(renderer, {
    frameBufferType: THREE.HalfFloatType,
  });
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new BloomEffect({
    intensity: PERF.bloomIntensity,
    luminanceThreshold: 0.35,
    luminanceSmoothing: 0.25,
    mipmapBlur: true,
    radius: 0.7,
  });

  const chroma = new ChromaticAberration(0.0018);

  const noise = new NoiseEffect({
    blendFunction: BlendFunction.OVERLAY,
    premultiply: true,
  });
  noise.blendMode.opacity.value = 0.22;

  const vignette = new VignetteEffect({ offset: 0.3, darkness: 0.62 });

  // bloom is a convolution effect -> its own pass. The rest merge fine.
  // SMAA is skipped on low-tier devices to save fill rate.
  if (PERF.useSMAA) composer.addPass(new EffectPass(camera, new SMAAEffect()));
  composer.addPass(new EffectPass(camera, bloom));
  composer.addPass(new EffectPass(camera, chroma, noise, vignette));

  return { composer, chroma, bloom, vignette };
}
