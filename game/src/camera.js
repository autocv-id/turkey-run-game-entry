// The follow camera: exponential smoothing (same feel at any frame rate),
// a deadzone plus look-ahead so it leads the turkey, a mouse-orbit offset,
// and a trauma-based shake offset written by game-feel (shake rides on top of
// the smooth follow, never inside it).
import * as THREE from 'three';
import { CONFIG } from './config.js';

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 200);
  const focus = new THREE.Vector3(0, 1.2, 0);
  let trauma = 0;
  let shakeTime = 0;
  let orbitYaw = 0;

  return {
    camera,
    addTrauma(amount) {
      trauma = Math.min(1, trauma + amount);
    },
    addOrbit(deltaPixels) {
      orbitYaw = THREE.MathUtils.clamp(orbitYaw - deltaPixels * 0.0022, -0.45, 0.45);
    },
    reset(turkeyX, turkeyZ) {
      focus.set(turkeyX, 1.2, turkeyZ);
      trauma = 0;
      orbitYaw = 0;
    },
    update(turkey, dt, realDt) {
      // Deadzone: the focus only chases once the turkey leaves a small box.
      const dz = 1.2;
      const dx = turkey.x - focus.x;
      if (Math.abs(dx) > dz) focus.x += (Math.abs(dx) - dz) * Math.sign(dx);
      // Look-ahead: aim ahead of travel, eased so direction flips don't whip.
      const leadX = THREE.MathUtils.clamp(turkey.lateralVelocity * 0.25, -1.5, 1.5);
      const targetX = focus.x + leadX;
      const targetZ = turkey.z + CONFIG.camera.lookAhead;
      const rate = CONFIG.camera.followRate;
      const t = 1 - Math.exp(-rate * dt);
      focus.x += (targetX - focus.x) * t;
      focus.z += (targetZ - focus.z) * t;
      focus.y = 1.2;

      // Shake decays in real time so it never freezes off-centre in hit-stop.
      trauma = Math.max(0, trauma - 1.4 * realDt);
      shakeTime += realDt * 30;
      const shake = trauma * trauma;
      const offsetX = 0.55 * shake * Math.sin(shakeTime * 1.7);
      const offsetY = 0.4 * shake * Math.sin(shakeTime * 2.3);

      const camX = focus.x + Math.sin(orbitYaw) * CONFIG.camera.distance + offsetX;
      const camZ = focus.z + Math.cos(orbitYaw) * CONFIG.camera.distance;
      camera.position.set(camX, CONFIG.camera.height + offsetY, camZ);
      camera.lookAt(focus.x, 1.4, focus.z - 4);
    },
  };
}
