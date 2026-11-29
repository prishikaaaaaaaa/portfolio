import * as THREE from "three";

// The landing creatures' look, reusable: a softly translucent body lit from
// inside by a warm glow that is brightest at the silhouette. `uGlow` (0..1+)
// scales the glow; the material's own `opacity` stays the fade control.
export function makeGlowGlass({
  color = 0xfff1e0,
  warm = 0xffb266,
  opacity = 0.6,
  inner = 0.45, // glow through the whole body
  rim = 2.2,    // extra glow at the edges
  flatShading = false,
  map = null,     // a creature's own texture (keeps its shading + eye shapes)
  eyes = false,   // paint the texture's cyan eye texels solid on top
} = {}) {
  const mat = new THREE.MeshStandardMaterial({
    color,
    metalness: 0,
    roughness: 0.5,
    envMapIntensity: 0.4,
    transparent: true,
    opacity,
    depthWrite: false,
    flatShading,
    map,
  });
  const uniforms = {
    uGlow: { value: 1 },
    uWarm: { value: new THREE.Color(warm) },
  };
  mat.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader =
      "uniform float uGlow;\nuniform vec3 uWarm;\n" +
      shader.fragmentShader.replace(
        "#include <dithering_fragment>",
        /* glsl */ `#include <dithering_fragment>
        float gNdv = saturate(dot(normalize(normal), normalize(vViewPosition)));
        float gRim = pow(1.0 - gNdv, 1.8);
        gl_FragColor.rgb = gl_FragColor.rgb * 0.6 + uWarm * (${inner.toFixed(3)} + ${rim.toFixed(3)} * gRim) * uGlow;
        gl_FragColor.a = clamp(gl_FragColor.a + gRim * 0.8 * uGlow * opacity, 0.0, 1.0);
        ${eyes && map ? `
        vec3 eyeTc = texture2D( map, vMapUv ).rgb;
        float eye = smoothstep(0.12, 0.3, (eyeTc.g + eyeTc.b) * 0.5 - eyeTc.r);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(0.012, 0.012, 0.018), eye); // black eyes
        gl_FragColor.a = max(gl_FragColor.a, eye * min(1.0, opacity * 1.4));` : ""}`
      );
  };
  mat.userData.glow = uniforms.uGlow;
  return mat;
}
