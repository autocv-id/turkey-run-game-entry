// The beast is Bramble, the scarecrow-beast in tattered overalls: farmer
// heritage (denim overalls, straw hat, pitchfork), monster body (3.3 m tall,
// hunched, long arms reaching forward, glowing eyes, straw bursting out of
// the seams). Original design, built from procedural geometry like
// everything else in the game.
// His brain is a small FSM (game-ai skill): perceive on a timer into
// a blackboard, decide a state, steer toward a target. He chases the turkey's
// live position while he can see it, otherwise the last known spot — never
// omniscience, so hiding behind a haystack works.
import * as THREE from 'three';
import { CONFIG } from './config.js';

export const FARMER_PATROL = 'patrol';
export const FARMER_CHASE = 'chase';
export const FARMER_SEARCH = 'search';

function standard(color, roughness = 0.9) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

export function createFarmerMesh() {
  const denim = standard(0x2c4066);
  const plaid = standard(0x7a2418);
  const skin = standard(0xc9a06a);
  const straw = standard(0xc9a13f);
  const darkHide = standard(0x3a2a1a);
  const brown = standard(0x4a2f16);
  const steel = standard(0xb8bec6, 0.3, 0.8);
  // Glowing eyes: emissive so they burn through the dusk and the vignette.
  // Big enough to read at a glance in the caught frame (the v2 eyes were
  // 0.06 and vanished at 8 m — the monster read as a farmer from behind).
  const eyeGlow = new THREE.MeshStandardMaterial({
    color: 0x1a0800, emissive: 0xff4400, emissiveIntensity: 5.0, roughness: 0.4,
  });

  const farmer = new THREE.Group();
  farmer.name = 'farmer';

  // Legs: long, in dark denim overalls.
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.15, 0.36), denim);
    leg.position.set(side * 0.28, 0.58, 0);
    leg.castShadow = true;
    farmer.add(leg);
    legs.push(leg);
  }
  // Torso: a big hunched mass, tilted forward as it hunts.
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.35, 1.25, 0.75), plaid);
  torso.position.y = 1.85;
  torso.rotation.x = 0.22;
  torso.castShadow = true;
  farmer.add(torso);
  // Overalls bib over the chest.
  const overalls = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.78), denim);
  overalls.position.set(0, 1.75, 0.06);
  overalls.rotation.x = 0.22;
  farmer.add(overalls);
  // Shoulders: heavy dark humps.
  for (const side of [-1, 1]) {
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), darkHide);
    shoulder.position.set(side * 0.72, 2.35, 0);
    shoulder.castShadow = true;
    farmer.add(shoulder);
  }
  // Straw bursting out of the seams (scarecrow heritage).
  for (const [x, y, z, rx, rz] of [
    [-0.6, 2.1, 0.35, 0.6, 0.5], [0.55, 2.2, 0.3, -0.5, -0.6],
    [0, 1.35, 0.42, 1.1, 0], [-0.75, 1.6, -0.3, 0.4, 1.2],
  ]) {
    const tuft = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.05, 0.5, 5), straw);
    tuft.position.set(x, y, z);
    tuft.rotation.set(rx, 0, rz);
    farmer.add(tuft);
  }
  // Head: small for the body, pale straw face, sunk under the hat.
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), skin);
  head.position.set(0, 2.85, 0.18);
  head.castShadow = true;
  farmer.add(head);
  // Glowing eyes, set deep and forward.
  for (const x of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), eyeGlow);
    eye.position.set(x, 2.9, 0.52);
    farmer.add(eye);
  }
  // Tattered straw hat: tilted brim disc + squashed dome.
  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.05, 16), straw);
  brim.position.set(0.08, 3.12, 0.12);
  brim.rotation.z = -0.18;
  farmer.add(brim);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), straw);
  dome.position.set(0.08, 3.12, 0.12);
  dome.scale.y = 0.7;
  farmer.add(dome);
  // Long arms, reaching forward to grab. Each hand is a child of its arm so
  // it swings forward with it when the monster lunges.
  const arms = [];
  for (const side of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.35, 0.26), plaid);
    arm.position.set(side * 0.85, 1.85, 0.25);
    arm.castShadow = true;
    farmer.add(arm);
    arms.push(arm);
    // Big claw hand at the end of the arm.
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.3), skin);
    hand.position.set(0, -0.8, 0.12);
    hand.castShadow = true;
    arm.add(hand);
  }
  // Pitchfork in the right hand: shaft + three tines, bigger than v1's.
  const fork = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.4, 6), brown);
  fork.add(shaft);
  for (const dx of [-0.12, 0, 0.12]) {
    const tine = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.012, 0.45, 6), steel);
    tine.position.set(dx, 1.4, 0);
    fork.add(tine);
  }
  fork.position.set(0.9, 1.6, 0.5);
  fork.rotation.x = 0.35;
  farmer.add(fork);

  return { group: farmer, legs, arms, fork };
}

export function createFarmer() {
  return {
    state: FARMER_PATROL,
    stateTime: 0,
    x: 0,
    z: 8, // starts behind the turkey, at the coop
    speed: 0,
    targetX: 0,
    targetZ: -10,
    lastKnownX: 0,
    lastKnownZ: -10,
    canSee: false,
    senseTimer: 0,
    patrolTarget: -20,
    walkPhase: 0,
  };
}

// Line of sight: blocked when a haystack sits between farmer and turkey.
function hasLineOfSight(farmer, turkey, haystacks) {
  const dx = turkey.x - farmer.x;
  const dz = turkey.z - farmer.z;
  const distSq = dx * dx + dz * dz;
  if (distSq < 0.01) return true;
  for (const stack of haystacks) {
    // Distance from the stack centre to the farmer->turkey segment.
    const t = Math.max(0, Math.min(1, ((stack.x - farmer.x) * dx + (stack.z - farmer.z) * dz) / distSq));
    const px = farmer.x + dx * t;
    const pz = farmer.z + dz * t;
    const ox = stack.x - px;
    const oz = stack.z - pz;
    if (ox * ox + oz * oz < stack.radius * stack.radius) return false;
  }
  return true;
}

// One fixed step of the farmer's brain. Returns events the game should react to.
export function updateFarmer(farmer, turkey, world, dt, time, stageIndex) {
  const cfg = CONFIG.farmer;
  const dx = turkey.x - farmer.x;
  const dz = turkey.z - farmer.z;
  const dist = Math.hypot(dx, dz);
  farmer.stateTime += dt;
  farmer.senseTimer -= dt;

  // Perception, on a timer (5-10 Hz): cheap distance first, then line of sight.
  // A hidden turkey cannot be seen at all — hiding is what drops the chase.
  if (farmer.senseTimer <= 0) {
    farmer.senseTimer = 0.15;
    farmer.canSee = !turkey.hidden && dist < cfg.chaseRange && hasLineOfSight(farmer, turkey, world.haystacks);
    if (farmer.canSee) {
      farmer.lastKnownX = turkey.x;
      farmer.lastKnownZ = turkey.z;
    }
  }

  // Transitions, with hysteresis so the state never flickers at a boundary.
  const minTime = 0.4;
  if (farmer.state === FARMER_PATROL) {
    if (farmer.canSee && farmer.stateTime > minTime) {
      farmer.state = FARMER_CHASE;
      farmer.stateTime = 0;
    }
  } else if (farmer.state === FARMER_CHASE) {
    // A hidden turkey drops the chase to a search even at close range: the
    // trail is lost the moment she ducks behind the hay. Otherwise the usual
    // give-up range applies.
    if (!farmer.canSee && (dist > cfg.giveUpRange || turkey.hidden) && farmer.stateTime > minTime) {
      farmer.state = FARMER_SEARCH;
      farmer.stateTime = 0;
    }
  } else if (farmer.state === FARMER_SEARCH) {
    if (farmer.canSee && farmer.stateTime > minTime) {
      farmer.state = FARMER_CHASE;
      farmer.stateTime = 0;
    } else if (farmer.stateTime > cfg.searchTime) {
      farmer.state = FARMER_PATROL;
      farmer.stateTime = 0;
    }
  }

  // Decide a target, then steer toward it.
  let targetSpeed;
  if (farmer.state === FARMER_PATROL) {
    targetSpeed = 4.0;
    farmer.targetZ = farmer.patrolTarget;
    farmer.targetX = Math.sin(time * 0.3) * 3;
    if (Math.abs(farmer.z - farmer.patrolTarget) < 1) {
      farmer.patrolTarget = farmer.patrolTarget < -40 ? -8 : farmer.patrolTarget - 16;
    }
  } else if (farmer.state === FARMER_CHASE) {
    targetSpeed = CONFIG.stages[stageIndex].farmerSpeed;
    if (stageIndex === 2) targetSpeed *= cfg.cornerSpeedBonus; // kitchen: cuts corners
    // Chase the turkey's predicted position, not its feet.
    farmer.targetX = turkey.x + turkey.lateralVelocity * 0.25;
    farmer.targetZ = turkey.z - turkey.speed * 0.15;
  } else {
    targetSpeed = 5.0;
    farmer.targetX = farmer.lastKnownX;
    farmer.targetZ = farmer.lastKnownZ;
  }

  const tx = farmer.targetX - farmer.x;
  const tz = farmer.targetZ - farmer.z;
  const tdist = Math.hypot(tx, tz);
  farmer.speed = targetSpeed;
  if (tdist > 0.05) {
    const stepLen = Math.min(tdist, targetSpeed * dt);
    farmer.x += (tx / tdist) * stepLen;
    farmer.z += (tz / tdist) * stepLen;
    farmer.walkPhase += dt * targetSpeed * 2.2;
  }
  // Spotted: the beast reached the haystack of a hidden turkey — the jig is
  // up, the hide breaks (the game ends it) and the chase resumes.
  const spotted = Boolean(turkey.hidden) && dist < CONFIG.hide.spottedRange;
  return { distance: dist, state: farmer.state, spotted };
}

export function animateFarmer(mesh, farmer, dt) {
  const { group, legs, arms, fork } = mesh;
  group.position.set(farmer.x, 0, farmer.z);
  const moving = farmer.speed > 0.5;
  const swing = moving ? Math.sin(farmer.walkPhase) * 0.55 : 0;
  legs[0].rotation.x = swing;
  legs[1].rotation.x = -swing;
  // Chasing: both arms reach forward to grab (the Temple Run loom). Any other
  // state: the arms swing with the walk.
  if (farmer.state === FARMER_CHASE) {
    arms[0].rotation.x = -1.05 + swing * 0.15;
    arms[1].rotation.x = -1.05 - swing * 0.15;
  } else {
    arms[0].rotation.x = -swing * 0.7;
    arms[1].rotation.x = swing * 0.7;
  }
  fork.rotation.x = 0.35 + (moving ? Math.sin(farmer.walkPhase) * 0.08 : 0);
  // Face the direction of travel.
  const dx = farmer.targetX - farmer.x;
  const dz = farmer.targetZ - farmer.z;
  if (Math.abs(dx) + Math.abs(dz) > 0.01) {
    group.rotation.y = Math.atan2(dx, dz);
  }
  // Hunched lunge while chasing.
  group.position.y = farmer.state === FARMER_CHASE ? Math.abs(Math.sin(farmer.walkPhase)) * 0.12 : 0;
  group.rotation.x = farmer.state === FARMER_CHASE ? 0.1 : 0;
}
