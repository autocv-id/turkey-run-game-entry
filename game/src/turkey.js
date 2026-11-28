// The turkey: a plump procedural bird — brown body, fanned tail, red wattle,
// orange beak and legs. The mesh is a view only; the game state lives in
// game.js and is copied onto it each frame (run bob, waddle, squash & stretch).
import * as THREE from 'three';

function standard(color, roughness = 0.85) {
  return new THREE.MeshStandardMaterial({ color, roughness });
}

export function createTurkeyMesh() {
  const brown = standard(0x6b4423);
  const darkBrown = standard(0x4a2c14);
  const cream = standard(0xe8dcc0);
  const orange = standard(0xe07b1f);
  const red = standard(0xc22a1e);
  const black = standard(0x1a1a1a);

  const turkey = new THREE.Group();
  turkey.name = 'turkey';

  // Body: a plump egg, tilted forward as it runs.
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 12), brown);
  body.scale.set(1, 0.95, 1.25);
  body.position.y = 0.85;
  body.castShadow = true;
  turkey.add(body);

  // Breast: a cream patch on the front.
  const breast = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), cream);
  breast.scale.set(0.8, 0.85, 0.6);
  breast.position.set(0, 0.8, 0.42);
  turkey.add(breast);

  // Head + neck.
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.4, 8), darkBrown);
  neck.position.set(0, 1.45, 0.45);
  neck.castShadow = true;
  turkey.add(neck);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 10), cream);
  head.position.set(0, 1.72, 0.5);
  head.castShadow = true;
  turkey.add(head);

  // Beak + wattle + eyes.
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.3, 8), orange);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, 1.7, 0.8);
  turkey.add(beak);
  const wattle = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), red);
  wattle.scale.set(0.7, 1.4, 0.7);
  wattle.position.set(0, 1.55, 0.72);
  turkey.add(wattle);
  for (const x of [-0.11, 0.11]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), black);
    eye.position.set(x, 1.78, 0.7);
    turkey.add(eye);
  }

  // Tail fan: five flattened feathers fanned behind.
  const tail = new THREE.Group();
  for (let i = -2; i <= 2; i += 1) {
    const feather = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), i % 2 === 0 ? darkBrown : brown);
    feather.scale.set(0.35, 1.5, 0.12);
    feather.position.set(i * 0.22, 0.45, 0);
    feather.rotation.z = -i * 0.35;
    feather.castShadow = true;
    tail.add(feather);
  }
  tail.position.set(0, 1.0, -0.6);
  tail.rotation.x = -0.5;
  turkey.add(tail);

  // Wings: flattened slabs that flap on jump and tuck while running.
  const wings = [];
  for (const side of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.7), darkBrown);
    wing.position.set(side * 0.55, 0.95, 0.05);
    wing.castShadow = true;
    turkey.add(wing);
    wings.push(wing);
  }

  // Legs: thin orange sticks with feet.
  const legs = [];
  for (const side of [-1, 1]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.5, 6), orange);
    leg.position.set(side * 0.2, 0.25, 0.05);
    turkey.add(leg);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.06, 0.3), orange);
    foot.position.set(side * 0.2, 0.03, 0.1);
    turkey.add(foot);
    legs.push(leg);
  }

  // Red scarf: the hero's motion-readable accent. A band round the neck and a
  // tail that streams behind as the turkey runs.
  const scarf = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.08, 8, 14), red);
  band.rotation.x = Math.PI / 2;
  band.position.set(0, 1.38, 0.45);
  scarf.add(band);
  const scarfTail = new THREE.Group();
  const tailTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.5, 0.05), red);
  tailTop.position.y = -0.2;
  scarfTail.add(tailTop);
  const tailTip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.05), red);
  tailTip.position.set(0.05, -0.55, 0.06);
  tailTip.rotation.x = 0.3;
  scarfTail.add(tailTip);
  scarfTail.position.set(0, 1.35, 0.15);
  scarf.add(scarfTail);
  turkey.add(scarf);

  // The hero reads bigger than everything else on the course.
  turkey.scale.setScalar(1.18);

  return { group: turkey, wings, legs, tail, body, scarfTail };
}

// Animate the turkey from its state: run bob + waddle, wing flap while
// airborne, squash on landing, stretch on jump. Purely visual.
export function animateTurkey(mesh, state, dt, time) {
  const { group, wings, legs, tail, body, scarfTail } = mesh;
  const speed = state.speed;
  const running = state.grounded && speed > 0.5;
  const bob = running ? Math.sin(time * 14) * 0.06 : 0;
  group.position.y = state.y + bob;
  group.rotation.z = running ? Math.sin(time * 14) * 0.08 : 0;
  group.rotation.x = running ? 0.08 : 0;
  // Face the direction of travel (forward is -Z, plus lateral lean).
  group.rotation.y = -state.lateralVelocity * 0.03;
  for (const leg of legs) {
    leg.rotation.x = running ? Math.sin(time * 14 + (leg === legs[0] ? 0 : Math.PI)) * 0.7 : 0;
  }
  const flap = state.grounded ? 0.15 : 0.9;
  wings[0].rotation.z = flap + (running ? Math.sin(time * 14) * 0.1 : 0);
  wings[1].rotation.z = -flap - (running ? Math.sin(time * 14) * 0.1 : 0);
  tail.rotation.x = -0.5 - (state.grounded ? 0 : 0.3);
  // The scarf streams behind and flutters with the run rhythm.
  scarfTail.rotation.x = -0.5 - Math.min(0.5, speed * 0.04) + Math.sin(time * 14) * 0.12;
  scarfTail.rotation.z = Math.sin(time * 9) * 0.15;
  // Squash & stretch: stretch while rising, squash on landing.
  const targetScaleY = state.squash;
  body.scale.y = 0.95 * targetScaleY;
  body.scale.x = 1 * (2 - targetScaleY) * 0.5 + 0.5;
  body.scale.z = 1.25 * (2 - targetScaleY) * 0.5 + 0.625;
}
