// Tuning for Turkey Run: one long escape, farmyard -> barn -> kitchen -> freedom.
// Every number the game balances on lives here, so tuning never hunts through code.
// The hero is Tilly the turkey; the beast chasing her is Bramble, the
// scarecrow-beast in tattered overalls. Original names, invented for this game.
export const CONFIG = {
  courseLength: 600, // metres from the coop to the back door
  halfWidth: 7, // the turkey may steer between -7 and +7 metres
  stages: [
    { name: 'THE FARMYARD', from: 0, to: 200, farmerSpeed: 8.1, obstacleGap: 14 },
    { name: 'THE BARN', from: 200, to: 400, farmerSpeed: 8.9, obstacleGap: 11 },
    { name: 'THE KITCHEN', from: 400, to: 600, farmerSpeed: 9.7, obstacleGap: 9 },
  ],
  hero: { turkeyName: 'Tilly', beastName: 'Bramble' },
  hide: {
    time: 3.0, // seconds a hide lasts
    range: 2.5, // metres from a haystack to duck behind it
    spottedRange: 2.5, // the beast this close to a hidden turkey spots her
  },
  nearMiss: { bonus: 50, lateral: 1.7 }, // bonus when a hazard passes close
  turkey: {
    baseSpeed: 9.0, // metres per second, auto-run
    topSpeed: 12.0, // reached in the kitchen
    steerSpeed: 11.0, // lateral metres per second
    jumpVelocity: 8.2,
    gravity: 22.0,
    dashMultiplier: 1.65,
    dashTime: 0.5,
    dashCooldown: 2.0,
    stumbleTime: 0.8, // speed x0.4 after hitting an obstacle
    invulnerableTime: 1.6, // seconds after losing a life
  },
  farmer: {
    catchDistance: 1.4, // closer than this and the turkey is caught
    chaseRange: 30, // starts chasing inside this range
    giveUpRange: 34, // stops chasing past this range
    searchTime: 3.0, // seconds spent looking at the last known spot
    cornerSpeedBonus: 1.08, // kitchen: the farmer cuts corners
    stumbleGain: 3.0, // metres he gains when the turkey stumbles
    respawnPushback: 16, // metres he is pushed back after a catch
    dangerRange: 20, // inside this range, in chase, the tension feedback
    // ramps in: the monster trails 8-22 m in normal play, so a 9 m range
    // would almost never fire — the vignette must build as he closes in
    // after a stumble, not only when he is already on your tail.
  },
  lives: 3,
  score: { perMetre: 10, corn: 50, stageBonus: 500, escapeBonus: 1000, nearMiss: 50 },
  knives: { kitchenCount: 3, speed: 3.2, width: 1.1 },
  oven: { width: 3.4, depth: 2.2 },
  // Chase camera (Temple Run framing): close behind the hero, low over the
  // shoulder, so a monster closing in looms into the bottom of the frame.
  camera: { followRate: 6.0, height: 5.0, distance: 8.5, lookAhead: 3.5 },
  step: 1 / 60, // fixed simulation step
};

export function stageAt(distance) {
  for (let i = 0; i < CONFIG.stages.length; i += 1) {
    if (distance < CONFIG.stages[i].to) return i;
  }
  return CONFIG.stages.length - 1;
}

export function stageSpeed(distance) {
  const t = Math.min(1, distance / CONFIG.courseLength);
  return CONFIG.turkey.baseSpeed + (CONFIG.turkey.topSpeed - CONFIG.turkey.baseSpeed) * t;
}
