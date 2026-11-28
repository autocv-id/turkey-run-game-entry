// Collision queries between the turkey and the course's dangers. Pure
// functions over positions — no rendering, no state — so the game can test them
// headless and the screenshots can stage them exactly.
import { CONFIG } from './config.js';

// A jumpable obstacle (hay bale or fence): hit only when the turkey is low.
export function hitObstacle(turkey, obstacle) {
  if (Math.abs(turkey.z - obstacle.z) > 0.9) return false;
  if (Math.abs(turkey.x - obstacle.x) > obstacle.halfWidth + 0.45) return false;
  return turkey.y < obstacle.height;
}

// The oven's hot zone on the floor: a rectangle in front of the oven.
export function inOvenZone(turkey, oven) {
  const zoneZ = oven.z + 1.9;
  const zoneX = oven.x;
  return (
    Math.abs(turkey.z - zoneZ) < CONFIG.oven.depth / 2 + 0.45 &&
    Math.abs(turkey.x - zoneX) < CONFIG.oven.width / 2 + 0.45 &&
    turkey.y < 0.5
  );
}

// A sweeping carving knife: its blade is at its group's current x.
export function hitKnife(turkey, knife) {
  if (Math.abs(turkey.z - knife.z) > 0.7) return false;
  const bladeX = knife.group.position.x;
  return Math.abs(turkey.x - bladeX) < CONFIG.knives.width / 2 + 0.45 && turkey.y < 0.6;
}

// A corn pickup, collected when the turkey runs through it.
export function hitPickup(turkey, pickup) {
  if (pickup.taken) return false;
  return Math.abs(turkey.z - pickup.z) < 0.9 && Math.abs(turkey.x - pickup.x) < 0.9;
}
