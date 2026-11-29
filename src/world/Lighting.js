import * as THREE from "three";
import { PALETTE } from "../config.js";

// Cold studio-ish lighting + a procedural gradient environment so ice/transmission
// materials have something to reflect — no external HDRI file needed to start.
export function createLighting(scene, renderer) {
  const group = new THREE.Group();

  // Twilight: blue sky above, mossy bounce below (matches the landing island)
  const hemi = new THREE.HemisphereLight(0x9cc0ff, 0x1d3a2c, 0.75);
  scene.add(hemi);

  // Key light: soft moonlight
  const key = new THREE.DirectionalLight(0xd6e0ff, 1.8);
  key.position.set(4, 6, 3);
  group.add(key);

  // Rim light from behind: warm, like the creatures' glow
  const rim = new THREE.DirectionalLight(0xffb878, 1.4);
  rim.position.set(-5, 2, -4);
  group.add(rim);

  // Soft violet fill
  const fill = new THREE.DirectionalLight(0x9a86d8, 0.5);
  fill.position.set(0, -2, 4);
  group.add(fill);

  scene.add(group);

  // Procedural environment map (gradient) for reflections
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envScene = gradientEnv();
  const envTex = pmrem.fromScene(envScene, 0.04).texture;
  scene.environment = envTex;

  return { group, hemi, key, rim, fill, envTex };
}

function gradientEnv() {
  const s = new THREE.Scene();
  const geo = new THREE.SphereGeometry(50, 32, 32);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: {
      top: { value: new THREE.Color(0x26366a) },
      mid: { value: new THREE.Color(0x182444) },
      bot: { value: new THREE.Color(0x0b1610) },
    },
    vertexShader: `
      varying vec3 vPos;
      void main(){ vPos = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: `
      varying vec3 vPos;
      uniform vec3 top; uniform vec3 mid; uniform vec3 bot;
      void main(){
        float h = normalize(vPos).y;
        vec3 c = mix(bot, mid, smoothstep(-0.6, 0.1, h));
        c = mix(c, top, smoothstep(0.1, 0.8, h));
        gl_FragColor = vec4(c, 1.0);
      }
    `,
  });
  s.add(new THREE.Mesh(geo, mat));
  return s;
}
