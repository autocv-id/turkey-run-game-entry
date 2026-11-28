// The course: one long escape from the coop, through the farmyard, the barn and
// the kitchen, out the back door to the woods. Every solid is procedural
// geometry (boxes, cylinders, spheres, cones) with authored autumn materials —
// no external models, no textures to download. Forward is -Z; the turkey starts
// at z = 0 and escapes at z = -courseLength.
import * as THREE from 'three';
import { CONFIG } from './config.js';

const PALETTE = {
  grass: 0x7a9a3d,
  dirt: 0xb08a4f,
  barnWood: 0x8a5a2e,
  barnRed: 0x9a3b26,
  straw: 0xd9a441,
  hay: 0xe0b64f,
  tile: 0xcbb89a,
  kitchenWall: 0xe8dcc8,
  ovenIron: 0x3a3a3f,
  ovenGlow: 0xff5a1a,
  knifeSteel: 0xd8dde2,
  knifeHandle: 0x2e2118,
  pumpkin: 0xe07020,
  leafOrange: 0xd96a1e,
  leafRed: 0xb83a1e,
  leafYellow: 0xe0a81e,
  trunk: 0x5d3d1e,
  fence: 0x7d5a33,
  corn: 0xf2c230,
  sky: 0x87b5d6,
  fog: 0xa8c4d4,
  chickenWhite: 0xf2ead8,
  cowBrown: 0x6b4a2a,
  crateWood: 0xa8763e,
};

function standard(color, roughness = 0.85, metalness = 0) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function box(w, h, d, material) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cylinder(rt, rb, h, material, segments = 10) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, segments), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function sphere(r, material, w = 12, h = 10) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, w, h), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function cone(r, h, material, segments = 10) {
  const mesh = new THREE.Mesh(new THREE.ConeGeometry(r, h, segments), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function place(mesh, x, y, z, ry = 0) {
  mesh.position.set(x, y, z);
  mesh.rotation.y = ry;
  return mesh;
}

// A runtime canvas painting used as a ground texture: no image files, nothing
// to download — the texture is painted when the world is built, from the same
// seed as the layout, so the same seed always paints the same ground. Colour
// maps are tagged sRGB (threejs-materials-lighting): a data map would stay
// linear, but this is colour.
function paintGroundTexture(random, base, speckles, size = 256, repeatX = 2, repeatY = 20) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  for (const [color, count, rMin, rMax] of speckles) {
    ctx.fillStyle = color;
    for (let i = 0; i < count; i += 1) {
      const r = random.range(rMin, rMax);
      ctx.globalAlpha = random.range(0.12, 0.4);
      ctx.beginPath();
      ctx.arc(random.range(0, size), random.range(0, size), r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

// Chequered kitchen tile, painted the same way: two tile colours + grout.
function paintTileTexture() {
  const size = 256;
  const tiles = 8;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const step = size / tiles;
  for (let ty = 0; ty < tiles; ty += 1) {
    for (let tx = 0; tx < tiles; tx += 1) {
      ctx.fillStyle = (tx + ty) % 2 === 0 ? '#cbb89a' : '#b39a72';
      ctx.fillRect(tx * step, ty * step, step, step);
    }
  }
  ctx.strokeStyle = 'rgba(90,70,45,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i <= tiles; i += 1) {
    ctx.beginPath(); ctx.moveTo(i * step, 0); ctx.lineTo(i * step, size); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i * step); ctx.lineTo(size, i * step); ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 25);
  tex.anisotropy = 4;
  return tex;
}

// A hay bale: a lying cylinder with banded ends.
function makeHayBale(materials) {
  const group = new THREE.Group();
  const bale = cylinder(0.55, 0.55, 1.1, materials.hay);
  bale.rotation.z = Math.PI / 2;
  bale.position.y = 0.55;
  group.add(bale);
  const band = new THREE.Mesh(
    new THREE.TorusGeometry(0.56, 0.03, 6, 16),
    materials.strawDark,
  );
  band.rotation.y = Math.PI / 2;
  band.position.set(0.3, 0.55, 0);
  group.add(band);
  const band2 = band.clone();
  band2.position.x = -0.3;
  group.add(band2);
  return group;
}

// A haystack tall enough to hide behind: a cone on a cylinder base.
function makeHaystack(materials) {
  const group = new THREE.Group();
  const base = cylinder(1.5, 1.7, 1.2, materials.hay, 12);
  base.position.y = 0.6;
  group.add(base);
  const top = cone(1.6, 2.2, materials.straw, 12);
  top.position.y = 2.3;
  group.add(top);
  return group;
}

// A fence segment the turkey must jump (or find the gap in).
function makeFence(materials, width) {
  const group = new THREE.Group();
  const postGeo = new THREE.BoxGeometry(0.18, 1.1, 0.18);
  const railGeo = new THREE.BoxGeometry(width, 0.12, 0.1);
  for (let i = 0; i <= 4; i += 1) {
    const post = new THREE.Mesh(postGeo, materials.fence);
    post.castShadow = true;
    post.position.set(-width / 2 + (width * i) / 4, 0.55, 0);
    group.add(post);
  }
  for (const y of [0.45, 0.85]) {
    const rail = new THREE.Mesh(railGeo, materials.fence);
    rail.castShadow = true;
    rail.position.set(0, y, 0);
    group.add(rail);
  }
  return group;
}

// A pumpkin: squashed ribbed sphere.
function makePumpkin(materials) {
  const pumpkin = sphere(0.45, materials.pumpkin, 12, 10);
  pumpkin.scale.set(1, 0.75, 1);
  pumpkin.position.y = 0.34;
  const stem = cylinder(0.05, 0.08, 0.25, materials.trunk, 6);
  stem.position.y = 0.72;
  const group = new THREE.Group();
  group.add(pumpkin, stem);
  return group;
}

// An autumn tree: trunk + three foliage blobs in mixed autumn colours.
function makeTree(materials, random) {
  const group = new THREE.Group();
  const trunk = cylinder(0.18, 0.3, 2.2, materials.trunk, 8);
  trunk.position.y = 1.1;
  group.add(trunk);
  const colours = [materials.leafOrange, materials.leafRed, materials.leafYellow];
  for (let i = 0; i < 3; i += 1) {
    const blob = sphere(random.range(0.9, 1.3), colours[i % 3], 10, 8);
    blob.position.set(random.range(-0.7, 0.7), 2.4 + i * 0.7, random.range(-0.7, 0.7));
    group.add(blob);
  }
  return group;
}

// The oven: an iron box with a glowing door and a hot zone on the floor in front.
function makeOven(materials) {
  const group = new THREE.Group();
  const body = box(2.6, 2.0, 1.4, materials.ovenIron);
  body.position.y = 1.0;
  group.add(body);
  const door = new THREE.Mesh(
    new THREE.BoxGeometry(1.8, 1.1, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0x1a1a1a,
      emissive: PALETTE.ovenGlow,
      emissiveIntensity: 1.6,
      roughness: 0.4,
    }),
  );
  door.position.set(0, 0.85, 0.72);
  group.add(door);
  const chimney = cylinder(0.18, 0.18, 1.2, materials.ovenIron, 8);
  chimney.position.set(0.8, 2.5, 0);
  group.add(chimney);
  // Heat zone marker on the floor (the danger area, not the oven itself).
  const zone = new THREE.Mesh(
    new THREE.PlaneGeometry(CONFIG.oven.width, CONFIG.oven.depth),
    new THREE.MeshBasicMaterial({
      color: PALETTE.ovenGlow,
      transparent: true,
      opacity: 0.28,
    }),
  );
  zone.rotation.x = -Math.PI / 2;
  zone.position.set(0, 0.03, 1.9);
  group.add(zone);
  return group;
}

// A carving knife sweeping across the floor on a rail.
function makeKnife(materials) {
  const group = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.06, 0.28), materials.knifeSteel);
  blade.castShadow = true;
  blade.position.y = 0.35;
  const handle = box(0.5, 0.08, 0.3, materials.knifeHandle);
  handle.position.set(-1.0, 0.35, 0);
  const rail = box(14, 0.06, 0.12, materials.ovenIron);
  rail.position.y = 0.05;
  rail.castShadow = false;
  group.add(blade, handle, rail);
  return group;
}

// A corn cob pickup: golden kernels on a green husk, bobbing and spinning.
function makeCorn(materials) {
  const group = new THREE.Group();
  const cob = cylinder(0.09, 0.11, 0.55, materials.corn, 8);
  cob.position.y = 0.55;
  group.add(cob);
  const husk = cone(0.16, 0.4, materials.grassDark, 8);
  husk.position.y = 0.3;
  husk.rotation.x = Math.PI;
  group.add(husk);
  return group;
}

// A windmill: tapering tower + four blades that turn in the update loop.
function makeWindmill(materials) {
  const group = new THREE.Group();
  const tower = cylinder(1.1, 1.7, 7.5, materials.barnWood, 10);
  tower.position.y = 3.75;
  group.add(tower);
  const cap = cone(1.35, 1.4, materials.barnRed, 10);
  cap.position.y = 8.2;
  group.add(cap);
  const hub = new THREE.Group();
  hub.position.set(0, 7.2, 1.35);
  for (let i = 0; i < 4; i += 1) {
    const blade = box(0.28, 3.2, 0.08, materials.strawDark);
    blade.position.y = 1.7;
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(blade);
    hub.add(arm);
  }
  group.add(hub);
  return { group, hub };
}

// A grain silo: tall cylinder with a dome cap.
function makeSilo(materials) {
  const group = new THREE.Group();
  const body = cylinder(1.6, 1.6, 6.5, standard(0x9aa2a8, 0.4, 0.6), 12);
  body.position.y = 3.25;
  group.add(body);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), standard(0x7d848a, 0.4, 0.6));
  dome.position.y = 6.5;
  dome.castShadow = true;
  group.add(dome);
  return group;
}

// A chicken: white body, red comb, orange beak. Pecks in the update loop.
function makeChicken(materials) {
  const group = new THREE.Group();
  const body = sphere(0.28, materials.chickenWhite, 10, 8);
  body.scale.set(1, 0.85, 1.25);
  body.position.y = 0.3;
  group.add(body);
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.55, 0.28);
  const head = sphere(0.14, materials.chickenWhite, 8, 6);
  headGroup.add(head);
  const beak = cone(0.05, 0.14, materials.pumpkin, 6);
  beak.rotation.x = Math.PI / 2;
  beak.position.set(0, -0.02, 0.16);
  headGroup.add(beak);
  const comb = box(0.05, 0.1, 0.12, materials.leafRed);
  comb.position.set(0, 0.14, 0);
  headGroup.add(comb);
  group.add(headGroup);
  return { group, headGroup };
}

// A cow: big brown body lying in the field, head up, horns out.
function makeCow(materials) {
  const group = new THREE.Group();
  const body = sphere(0.85, materials.cowBrown, 12, 10);
  body.scale.set(1.6, 0.9, 1.0);
  body.position.y = 0.75;
  group.add(body);
  const head = box(0.55, 0.55, 0.7, materials.cowBrown);
  head.position.set(1.35, 1.0, 0);
  group.add(head);
  for (const side of [-1, 1]) {
    const horn = cone(0.07, 0.3, 6);
    horn.position.set(1.35, 1.35, side * 0.3);
    horn.rotation.x = side * 0.5;
    group.add(horn);
  }
  const patch = sphere(0.5, materials.chickenWhite, 8, 6);
  patch.scale.set(1, 0.6, 0.8);
  patch.position.set(-0.2, 1.15, 0.35);
  group.add(patch);
  return group;
}

// A wooden crate, for the barn stage's dressing.
function makeCrate(materials, size = 0.9) {
  const crate = box(size, size, size, materials.crateWood);
  crate.position.y = size / 2;
  return crate;
}

// A barrel, for the barn stage's dressing.
function makeBarrel(materials) {
  const barrel = cylinder(0.45, 0.45, 1.0, materials.barnWood, 10);
  barrel.position.y = 0.5;
  return barrel;
}

export function createWorld(random) {
  const materials = {};
  for (const [key, value] of Object.entries(PALETTE)) {
    materials[key] = standard(value);
  }
  materials.grassDark = standard(0x5d7a2e);
  materials.strawDark = standard(0xb07f2e);
  materials.knifeSteel = standard(PALETTE.knifeSteel, 0.25, 0.85);

  const group = new THREE.Group();
  const obstacles = []; // { kind: 'bale'|'fence'|'oven', z, x, halfWidth, height }
  const pickups = []; // { group, z, x, taken }
  const knives = []; // { group, z, phase, speed, range }
  const ovens = []; // { group, z, x, door }
  const haystacks = []; // { z, x, radius } — hide spots that break the farmer's sight

  // --- Ground: one strip per stage, painted with canvas textures, plus wide
  // grass on both sides. The track reads lighter than the grass so the course
  // stays legible against the richer sunset backdrop.
  const dirtTex = paintGroundTexture(random, '#b08a4f', [
    ['#8a6a35', 260, 2, 7], ['#c9a86a', 220, 2, 6], ['#6e5230', 120, 1, 4],
  ], 256, 2, 20);
  const barnDirtTex = paintGroundTexture(random, '#9a7a45', [
    ['#7a5c30', 260, 2, 7], ['#b5925a', 220, 2, 6], ['#5e4626', 120, 1, 4],
  ], 256, 2, 20);
  const tileTex = paintTileTexture();
  const grassTex = paintGroundTexture(random, '#7a9a3d', [
    ['#5d7a2e', 300, 3, 10], ['#93b04e', 260, 3, 9], ['#6e8a34', 200, 2, 6],
  ], 256, 6, 60);
  const stageGround = [
    { z: -100, len: 200, mat: new THREE.MeshStandardMaterial({ map: dirtTex, roughness: 0.95 }) },
    { z: -300, len: 200, mat: new THREE.MeshStandardMaterial({ map: barnDirtTex, roughness: 0.95 }) },
    { z: -500, len: 200, mat: new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.7 }) },
  ];
  for (const strip of stageGround) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(16, strip.len), strip.mat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, 0, strip.z);
    ground.receiveShadow = true;
    group.add(ground);
  }
  const sideGrass = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 640),
    new THREE.MeshStandardMaterial({ map: grassTex, roughness: 0.95 }),
  );
  sideGrass.rotation.x = -Math.PI / 2;
  sideGrass.position.set(0, -0.05, -300);
  sideGrass.receiveShadow = true;
  group.add(sideGrass);

  // --- Fences along both sides, with gaps the turkey can slip through.
  for (let z = 4; z > -600; z -= 8) {
    if (Math.abs(z % 40) < 4) continue; // gap every 40 m
    for (const x of [-8.2, 8.2]) {
      const post = box(0.18, 1.1, 0.18, materials.fence);
      place(post, x, 0.55, z);
      group.add(post);
    }
  }

  // --- Scenery and obstacles, laid out from the seed. Dressing stays off the
  // track (|x| >= 9.5) so it never blocks the course or hides a hazard.
  for (let z = -8; z > -600; z -= 1) {
    // Trees and pumpkins off the course, deterministic by row.
    if (z % 5 === 0) {
      const side = z % 10 === 0 ? -1 : 1;
      const tree = makeTree(materials, random);
      place(tree, side * random.range(11, 16), 0, z + random.range(-2, 2));
      group.add(tree);
    }
    if (z % 9 === 0) {
      const pumpkin = makePumpkin(materials);
      place(pumpkin, (z % 18 === 0 ? -1 : 1) * random.range(9.5, 12), 0, z);
      group.add(pumpkin);
    }
  }

  // --- Farmyard landmarks: a turning windmill, a pumpkin patch, chickens.
  const windmill = makeWindmill(materials);
  place(windmill.group, -14, 0, -60);
  group.add(windmill.group);
  const chickens = [];
  for (const [cx, cz] of [[-11, -34], [12, -52], [-12, -72], [11, -88]]) {
    const chicken = makeChicken(materials);
    place(chicken.group, cx, 0, cz, random.range(0, Math.PI * 2));
    group.add(chicken.group);
    chickens.push(chicken);
  }
  for (let i = 0; i < 6; i += 1) {
    const pumpkin = makePumpkin(materials);
    place(pumpkin, -11 + random.range(-2, 2), 0, -40 - i * 2.2);
    group.add(pumpkin);
  }

  // --- Barn-stage dressing: a silo, two cows, crates and barrels off-track.
  const silo = makeSilo(materials);
  place(silo, 14, 0, -260);
  group.add(silo);
  for (const [cx, cz, ry] of [[-13, -230, 0.6], [13, -330, -0.9]]) {
    const cow = makeCow(materials);
    place(cow, cx, 0, cz, ry);
    group.add(cow);
  }
  for (const [cx, cz] of [[-10.5, -250], [10.5, -290], [-10.5, -350], [10.5, -370]]) {
    const crate = makeCrate(materials);
    place(crate, cx, 0, cz, random.range(0, Math.PI));
    group.add(crate);
    const barrel = makeBarrel(materials);
    place(barrel, cx + (cx < 0 ? 1.4 : -1.4), 0, cz + 1.2);
    group.add(barrel);
  }

  // --- Stage 1 (farmyard): hay bales to jump, haystacks to hide behind, corn.
  for (let z = -18; z > -196; z -= CONFIG.stages[0].obstacleGap) {
    const x = random.range(-5, 5);
    const bale = makeHayBale(materials);
    place(bale, x, 0, z, random.range(0, Math.PI));
    group.add(bale);
    obstacles.push({ kind: 'bale', z, x, halfWidth: 0.8, height: 1.1 });
    if (random.next() < 0.5) {
      const stack = makeHaystack(materials);
      const sx = random.range(-6, 6);
      place(stack, sx, 0, z - 5);
      group.add(stack);
      haystacks.push({ z: z - 5, x: sx, radius: 1.7 });
    }
    const corn = makeCorn(materials);
    const cx = random.range(-6, 6);
    place(corn, cx, 0, z - 3);
    group.add(corn);
    pickups.push({ group: corn, z: z - 3, x: cx, taken: false });
  }

  // --- Stage 2 (the barn): fences to jump, tighter bales, more corn.
  const barn = new THREE.Group();
  const barnBody = box(20, 7, 12, materials.barnRed);
  barnBody.position.y = 3.5;
  barn.add(barnBody);
  const barnRoof = new THREE.Mesh(new THREE.ConeGeometry(11, 4, 4), materials.barnWood);
  barnRoof.position.y = 9;
  barnRoof.rotation.y = Math.PI / 4;
  barnRoof.castShadow = true;
  barn.add(barnRoof);
  place(barn, 16, 0, -300);
  group.add(barn);
  for (let z = -208; z > -396; z -= CONFIG.stages[1].obstacleGap) {
    const kind = random.next() < 0.55 ? 'fence' : 'bale';
    const x = random.range(-5, 5);
    if (kind === 'fence') {
      const fence = makeFence(materials, 5.5);
      place(fence, x, 0, z);
      group.add(fence);
      obstacles.push({ kind: 'fence', z, x, halfWidth: 2.75, height: 1.0 });
    } else {
      const bale = makeHayBale(materials);
      place(bale, x, 0, z, random.range(0, Math.PI));
      group.add(bale);
      obstacles.push({ kind: 'bale', z, x, halfWidth: 0.8, height: 1.1 });
    }
    const corn = makeCorn(materials);
    const cx = random.range(-6, 6);
    place(corn, cx, 0, z - 4);
    group.add(corn);
    pickups.push({ group: corn, z: z - 4, x: cx, taken: false });
  }

  // --- Stage 3 (the kitchen): ovens with hot zones, sweeping carving knives.
  // Kitchen wall with a doorway the turkey runs through (a solid wall would
  // clip the bird on the course line).
  for (const segX of [-5.25, 5.25]) {
    const seg = box(5.5, 5, 0.6, materials.kitchenWall);
    place(seg, segX, 2.5, -404);
    group.add(seg);
  }
  const kitchenLintel = box(5, 1.6, 0.6, materials.kitchenWall);
  place(kitchenLintel, 0, 4.2, -404);
  group.add(kitchenLintel);
  const table = box(6, 0.25, 2, materials.barnWood);
  place(table, -4.5, 0.9, -415);
  group.add(table);
  for (const legX of [-7, -2]) {
    for (const legZ of [-415.8, -414.2]) {
      const leg = box(0.2, 0.9, 0.2, materials.barnWood);
      place(leg, legX, 0.45, legZ);
      group.add(leg);
    }
  }
  const ovenZs = [-422, -448, -474];
  for (const z of ovenZs) {
    const side = z === -248 ? -1 : 1;
    const oven = makeOven(materials);
    place(oven, side * 5.2, 0, z, side > 0 ? -Math.PI / 2 : Math.PI / 2);
    group.add(oven);
    ovens.push({ group: oven, z, x: side * 5.2, door: oven.children[1] });
    obstacles.push({ kind: 'oven', z: z + 1.9 * (side > 0 ? 1 : 1), x: side * 5.2, halfWidth: 1.7, height: 0 });
  }
  const knifeZs = [-412, -438, -464, -488];
  knifeZs.forEach((z, i) => {
    const knife = makeKnife(materials);
    place(knife, 0, 0, z);
    group.add(knife);
    knives.push({ group: knife, z, phase: i * 1.7, speed: CONFIG.knives.speed + i * 0.35, range: 5.5 });
  });
  for (let z = -408; z > -596; z -= 13) {
    const corn = makeCorn(materials);
    const cx = random.range(-6, 6);
    place(corn, cx, 0, z);
    group.add(corn);
    pickups.push({ group: corn, z, x: cx, taken: false });
  }

  // --- The back door: the escape gate at the end of the course.
  const gate = new THREE.Group();
  for (const x of [-3.4, 3.4]) {
    const post = box(0.5, 4.2, 0.5, materials.barnWood);
    post.position.set(x, 2.1, 0);
    gate.add(post);
  }
  const lintel = box(7.3, 0.6, 0.6, materials.barnWood);
  lintel.position.y = 4.2;
  gate.add(lintel);
  const banner = new THREE.Mesh(
    new THREE.BoxGeometry(5.6, 1.0, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x2e7d32, roughness: 0.8 }),
  );
  banner.position.y = 3.4;
  gate.add(banner);
  place(gate, 0, 0, -600);
  group.add(gate);

  // --- Woods beyond the gate (freedom).
  for (let i = 0; i < 10; i += 1) {
    const tree = makeTree(materials, random);
    place(tree, random.range(-18, 18), 0, -606 - random.range(0, 14));
    group.add(tree);
  }

  return {
    group,
    obstacles,
    pickups,
    knives,
    ovens,
    haystacks,
    update(time) {
      // Knives sweep; oven doors breathe with heat; the windmill turns and
      // the chickens peck — the farm stays alive while the turkey runs.
      windmill.hub.rotation.z = time * 0.5;
      chickens.forEach((chicken, i) => {
        chicken.headGroup.rotation.x = Math.max(0, Math.sin(time * 3 + i * 1.7)) * 0.7;
      });
      for (const knife of knives) {
        knife.group.position.x = Math.sin(time * knife.speed + knife.phase) * knife.range;
      }
      for (const oven of ovens) {
        oven.door.material.emissiveIntensity = 1.4 + Math.sin(time * 3 + oven.z) * 0.5;
      }
      for (const pickup of pickups) {
        if (pickup.taken) continue;
        pickup.group.position.y = Math.sin(time * 2.5 + pickup.z) * 0.12;
        pickup.group.rotation.y = time * 1.5;
      }
    },
  };
}
