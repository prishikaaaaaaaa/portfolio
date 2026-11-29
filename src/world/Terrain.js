import * as THREE from "three";

// The ground beyond the landing: an uneven, mossy meadow. Low bumps and dips
// along the flight line, rising into soft grassy banks off to the sides and in
// the distance. The same height function drives the grass blades (Grass.js),
// so every blade sits right on the ground.
export const GROUND_GLSL = /* glsl */ `
  float g_hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float g_noise(vec2 p){
    vec2 i = floor(p), f = fract(p);
    float a = g_hash(i), b = g_hash(i + vec2(1., 0.)), c = g_hash(i + vec2(0., 1.)), d = g_hash(i + vec2(1., 1.));
    vec2 u = f * f * (3. - 2. * f);
    return mix(a, b, u.x) + (c - a) * u.y * (1. - u.x) + (d - b) * u.x * u.y;
  }
  float g_fbm(vec2 p){
    float v = 0., a = 0.5;
    for (int i = 0; i < 4; i++) { v += a * g_noise(p); p *= 2.03; a *= 0.5; }
    return v;
  }
  // world-space ground height at (x, z)
  float groundH(vec2 p){
    float nearPath = smoothstep(1.5, 5.0, abs(p.x));          // calmer right under the camera
    float bumps = g_fbm(p * 0.18) * 0.75 + g_fbm(p * 0.65 + 7.3) * 0.22 * mix(0.5, 1.0, nearPath);
    float banks = smoothstep(4.0, 22.0, abs(p.x)) * 2.4        // rising banks to the sides
                + smoothstep(10.0, 42.0, length(p - vec2(0.0, -8.0))) * 1.6; // and far away
    return -1.68 + bumps + banks;
  }
  // grass-colour patchiness
  float groundPatch(vec2 p){ return g_fbm(p * 0.33 + 3.1); }
`;

export function createTerrain() {
  const geo = new THREE.PlaneGeometry(160, 160, 320, 320);
  geo.rotateX(-Math.PI / 2);

  const mat = new THREE.MeshStandardMaterial({
    color: 0x16291d, // mossy night green
    roughness: 1,
    metalness: 0,
    envMapIntensity: 0.35,
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = { value: 0 };
    mat.userData.shader = shader;
    shader.vertexShader =
      GROUND_GLSL +
      "varying float vPatch;\nvarying float vH;\n" +
      shader.vertexShader
        .replace(
          "#include <beginnormal_vertex>",
          /* glsl */ `
          // normal from the height field (finite differences)
          float ge = 0.25;
          float hL = groundH(position.xz - vec2(ge, 0.)), hR = groundH(position.xz + vec2(ge, 0.));
          float hD = groundH(position.xz - vec2(0., ge)), hU = groundH(position.xz + vec2(0., ge));
          vec3 objectNormal = normalize(vec3(hL - hR, 2.0 * ge, hD - hU));
          #ifdef USE_TANGENT
            vec3 objectTangent = vec3(1., 0., 0.);
          #endif`
        )
        .replace(
          "#include <begin_vertex>",
          /* glsl */ `
          vec3 transformed = vec3(position);
          transformed.y = groundH(position.xz);
          vPatch = groundPatch(position.xz);
          vH = transformed.y;`
        );
    shader.fragmentShader =
      "varying float vPatch;\nvarying float vH;\n" +
      shader.fragmentShader.replace(
        "#include <color_fragment>",
        /* glsl */ `#include <color_fragment>
        // patchy moss: darker hollows, a little lighter on the rises
        diffuseColor.rgb *= mix(0.65, 1.25, vPatch) * mix(0.85, 1.15, smoothstep(-1.4, 0.4, vH));`
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = "terrain";
  mesh.receiveShadow = false;
  return mesh;
}
