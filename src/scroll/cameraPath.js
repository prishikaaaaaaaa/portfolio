import * as THREE from "three";
import { CAMERA_KEYFRAMES } from "../config.js";

// Smoothly interpolate camera pos/target/fov across keyframes by progress p∈[0,1].
const kfs = CAMERA_KEYFRAMES;

const _posA = new THREE.Vector3();
const _posB = new THREE.Vector3();
const _tgtA = new THREE.Vector3();
const _tgtB = new THREE.Vector3();

function smootherstep(t) {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function sampleCamera(p, outPos, outTarget) {
  p = Math.min(1, Math.max(0, p));

  // find bracketing keyframes
  let i = 0;
  while (i < kfs.length - 1 && p > kfs[i + 1].p) i++;
  const a = kfs[i];
  const b = kfs[Math.min(i + 1, kfs.length - 1)];
  const span = b.p - a.p || 1;
  const localT = smootherstep((p - a.p) / span);

  _posA.fromArray(a.pos);
  _posB.fromArray(b.pos);
  _tgtA.fromArray(a.target);
  _tgtB.fromArray(b.target);

  if (b.arc) {
    // orbit segment: sweep around the island centre (angle, radius, height),
    // eased in and out so each move settles softly into its resting angle
    const t = localT;
    const angA = Math.atan2(_posA.x, _posA.z), angB = Math.atan2(_posB.x, _posB.z);
    let dA = angB - angA;
    if (dA > Math.PI) dA -= Math.PI * 2;
    if (dA < -Math.PI) dA += Math.PI * 2;
    const ang = angA + dA * t;
    const rad = THREE.MathUtils.lerp(Math.hypot(_posA.x, _posA.z), Math.hypot(_posB.x, _posB.z), t);
    outPos.set(Math.sin(ang) * rad, THREE.MathUtils.lerp(_posA.y, _posB.y, t), Math.cos(ang) * rad);
    outTarget.lerpVectors(_tgtA, _tgtB, t);
    return a.fov + (b.fov - a.fov) * t;
  }
  outPos.lerpVectors(_posA, _posB, localT);
  outTarget.lerpVectors(_tgtA, _tgtB, localT);

  const fov = a.fov + (b.fov - a.fov) * localT;
  return fov;
}
