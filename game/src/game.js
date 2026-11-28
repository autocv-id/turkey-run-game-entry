// The game itself: the state machine (title -> play -> paused/caught/escaped),
// the fixed-step simulation, collisions, scoring and the difficulty ramp.
// Rendering lives in main.js; the meshes are views of this state.
import { CONFIG, stageAt, stageSpeed } from './config.js';
import { createWorld } from './world.js';
import { createTurkeyMesh, animateTurkey } from './turkey.js';
import { createFarmer, createFarmerMesh, updateFarmer, animateFarmer, FARMER_CHASE } from './farmer.js';
import { hitObstacle, inOvenZone, hitKnife, hitPickup } from './hazards.js';
import { createCamera } from './camera.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_PAUSED, SCREEN_CAUGHT, SCREEN_ESCAPED } from './hud.js';
import { ACTION_JUMP, ACTION_DASH, ACTION_HIDE, ACTION_PAUSE, ACTION_RESTART, ACTION_CONFIRM, ACTION_MUTE } from './input.js';

export function createGame({ scene, random, hud, audio, input }) {
  const world = createWorld(random);
  scene.add(world.group);
  const turkeyMesh = createTurkeyMesh();
  scene.add(turkeyMesh.group);
  const farmerMesh = createFarmerMesh();
  scene.add(farmerMesh.group);
  const cameraRig = createCamera();

  const state = {
    screen: SCREEN_TITLE,
    time: 0,
    turkey: {
      x: 0, y: 0, z: 0, vy: 0, speed: 0, lateralVelocity: 0,
      grounded: true, squash: 1, lives: CONFIG.lives, score: 0,
      distance: 0, invulnerable: 0, stumbleTimer: 0, dashTimer: 0, dashCooldown: 0,
      hidden: false, hideTimer: 0, // hiding behind a haystack (S near one)
    },
    farmer: createFarmer(),
    stageIndex: 0,
    hitStop: 0,
    best: 0,
    checkpointZ: 0,
    lastScore: -1,
    lastDistance: -1,
    lastLives: -1,
    lastStage: -1,
    // Proximity tension: heartbeat timer + whether the close-range roar
    // already fired for this approach.
    dangerTimer: 0,
    roared: false,
    woodsLabel: false,
  };

  function reset() {
    const t = state.turkey;
    t.x = 0; t.y = 0; t.z = 0; t.vy = 0; t.speed = 0; t.lateralVelocity = 0;
    t.grounded = true; t.squash = 1; t.lives = CONFIG.lives; t.score = 0;
    t.distance = 0; t.invulnerable = 0; t.stumbleTimer = 0; t.dashTimer = 0; t.dashCooldown = 0;
    t.hidden = false; t.hideTimer = 0;
    state.farmer = createFarmer();
    state.stageIndex = 0;
    state.hitStop = 0;
    state.checkpointZ = 0;
    state.lastScore = -1; state.lastDistance = -1; state.lastLives = -1; state.lastStage = -1;
    state.dangerTimer = 0;
    state.roared = false;
    state.woodsLabel = false;
    for (const pickup of world.pickups) pickup.taken = false;
    cameraRig.reset(0, 0);
    hud.setScore(0);
    hud.setDistance(0, CONFIG.courseLength);
    hud.setLives(CONFIG.lives);
    hud.setStage(CONFIG.stages[0].name);
    hud.setDashReady(true);
    hud.setDanger(0);
  }

  function loseLife(cause) {
    const t = state.turkey;
    if (t.invulnerable > 0) return;
    t.lives -= 1;
    t.invulnerable = CONFIG.turkey.invulnerableTime;
    t.stumbleTimer = CONFIG.turkey.stumbleTime;
    cameraRig.addTrauma(0.7);
    state.hitStop = 0.09;
    audio.hit();
    audio.gobble();
    hud.setLives(t.lives);
    hud.banner(cause === 'farmer' ? `CAUGHT BY ${CONFIG.hero.beastName.toUpperCase()}!` : cause === 'oven' ? 'TOO HOT! THE OVEN GOT YOU!' : 'SLICED BY THE CARVING KNIFE!');
    hud.announce(cause === 'farmer' ? `Caught by ${CONFIG.hero.beastName}. One life lost.` : 'Hit! One life lost.');
    if (t.lives <= 0) {
      state.screen = SCREEN_CAUGHT;
      // The score the player saw on the HUD includes the distance component;
      // the end panel must show that same number, not the raw turkey score.
      const shown = t.score + Math.floor(t.distance * CONFIG.score.perMetre);
      state.best = Math.max(state.best, shown);
      audio.caught();
      audio.stopMusic();
      hud.setDanger(0); // the chase is over: the tension feedback clears
      hud.showCaught(shown, state.best);
      return;
    }
    // Respawn at the last checkpoint; the farmer is pushed back.
    t.z = state.checkpointZ;
    t.x = 0;
    t.y = 0;
    t.vy = 0;
    state.farmer.z = t.z + CONFIG.farmer.respawnPushback;
    state.farmer.x = 0;
    state.farmer.state = 'patrol';
    state.farmer.stateTime = 0;
  }

  function stepPlay(dt, inputOverride) {
    const t = state.turkey;
    const f = state.farmer;
    const inp = inputOverride || input;

    // --- Hiding: hold S near a haystack to duck behind it. While hidden the
    // turkey holds still and the beast cannot see her (farmer.js drops the
    // chase to a search); the hide ends after its time, or on jump/dash.
    if (!t.hidden && t.grounded && inp.isHeld(ACTION_HIDE)) {
      let nearest = null;
      for (const stack of world.haystacks) {
        const d = Math.hypot(stack.x - t.x, stack.z - t.z);
        if (d < CONFIG.hide.range && (nearest === null || d < nearest.d)) nearest = { stack, d };
      }
      if (nearest) {
        t.hidden = true;
        t.hideTimer = CONFIG.hide.time;
        t.speed = 0;
        t.lateralVelocity = 0;
        hud.banner('HIDDEN — HOLD STILL…');
        hud.announce(`${CONFIG.hero.turkeyName} is hiding behind the haystack.`);
      }
    }

    // --- Turkey movement: auto-run forward, steer, jump, dash. A hidden
    // turkey holds still: no steer, no drift back, no run.
    const axis = t.hidden ? { x: 0, z: 0 } : inp.axis();
    const targetSpeed = stageSpeed(t.distance) * (t.stumbleTimer > 0 ? 0.4 : 1) * (t.dashTimer > 0 ? CONFIG.turkey.dashMultiplier : 1) * (t.hidden ? 0 : 1);
    t.speed += (targetSpeed - t.speed) * Math.min(1, dt * 4);
    const steer = axis.x * CONFIG.turkey.steerSpeed;
    t.lateralVelocity += (steer - t.lateralVelocity) * Math.min(1, dt * 10);
    t.x = Math.max(-CONFIG.halfWidth, Math.min(CONFIG.halfWidth, t.x + t.lateralVelocity * dt));
    // A little extra forward push when the player holds W.
    t.z -= (t.speed + (axis.z < 0 ? 1.5 : 0)) * dt;
    t.distance = Math.max(t.distance, -t.z);
    if (axis.z > 0) t.z += 2.0 * dt; // S slows the run to dodge

    if (inp.consumeBuffered(ACTION_JUMP) && t.grounded) {
      if (t.hidden) {
        t.hidden = false;
        t.hideTimer = 0;
        hud.banner('RUN!');
      }
      t.vy = CONFIG.turkey.jumpVelocity;
      t.grounded = false;
      t.squash = 1.25;
      audio.jump();
    }
    if (inp.consumeBuffered(ACTION_DASH) && t.dashCooldown <= 0) {
      if (t.hidden) {
        t.hidden = false;
        t.hideTimer = 0;
        hud.banner('RUN!');
      }
      t.dashTimer = CONFIG.turkey.dashTime;
      t.dashCooldown = CONFIG.turkey.dashCooldown;
      audio.dash();
      cameraRig.addTrauma(0.15);
    }
    t.dashTimer = Math.max(0, t.dashTimer - dt);
    t.dashCooldown = Math.max(0, t.dashCooldown - dt);
    t.stumbleTimer = Math.max(0, t.stumbleTimer - dt);
    t.invulnerable = Math.max(0, t.invulnerable - dt);
    if (t.hidden) {
      t.hideTimer -= dt;
      if (t.hideTimer <= 0) {
        t.hidden = false;
        t.hideTimer = 0;
        hud.banner('RUN!');
      }
    }

    // Gravity and landing (squash on land).
    if (!t.grounded) {
      t.vy -= CONFIG.turkey.gravity * dt;
      t.y += t.vy * dt;
      if (t.y <= 0) {
        t.y = 0;
        t.vy = 0;
        t.grounded = true;
        t.squash = 0.7;
      }
    }
    t.squash += (1 - t.squash) * Math.min(1, dt * 10);

    // --- Stage changes: banner, bonus, checkpoint.
    const stageIndex = stageAt(t.distance);
    if (stageIndex !== state.stageIndex) {
      state.stageIndex = stageIndex;
      state.checkpointZ = -CONFIG.stages[stageIndex].from;
      t.score += CONFIG.score.stageBonus;
      hud.setStage(CONFIG.stages[stageIndex].name);
      hud.banner(`${CONFIG.stages[stageIndex].name}  +${CONFIG.score.stageBonus}`);
      hud.announce(`Stage ${stageIndex + 1}: ${CONFIG.stages[stageIndex].name}`);
    }

    // --- Obstacles: stumble on a hit, unless dashing through.
    for (const obstacle of world.obstacles) {
      if (obstacle.kind === 'oven') continue;
      if (Math.abs(obstacle.z - t.z) > 2) continue;
      if (hitObstacle(t, obstacle)) {
        if (t.dashTimer > 0) continue; // dashing smashes through hay
        if (t.stumbleTimer > 0) break; // already stumbling from this hit:
        // without this guard the farmer would gain 3 m EVERY step the turkey
        // overlaps the obstacle and catch it outright at the first bale.
        t.stumbleTimer = CONFIG.turkey.stumbleTime;
        f.z -= CONFIG.farmer.stumbleGain; // the farmer gains ground
        cameraRig.addTrauma(0.35);
        audio.gobble();
        hud.banner('STUMBLE!');
        break;
      }
    }

    // --- Near misses: a hazard that flashes past close earns +50, once each.
    // A jump over the hazard is a clean dodge, not a near miss (y must be low).
    for (const obstacle of world.obstacles) {
      if (obstacle.kind === 'oven' || obstacle.nearMissed) continue;
      if (Math.abs(t.z - obstacle.z) > 1.2 || t.y >= 0.5) continue;
      const gap = Math.abs(t.x - obstacle.x) - (obstacle.halfWidth + 0.45);
      if (gap > 0 && gap < CONFIG.nearMiss.lateral) {
        obstacle.nearMissed = true;
        t.score += CONFIG.score.nearMiss;
        audio.nearMiss();
        hud.banner(`NEAR MISS +${CONFIG.score.nearMiss}`);
      }
    }
    for (const knife of world.knives) {
      if (knife.nearMissed) continue;
      if (Math.abs(t.z - knife.z) > 1.2 || t.y >= 0.6) continue;
      const gap = Math.abs(t.x - knife.group.position.x) - (CONFIG.knives.width / 2 + 0.45);
      if (gap > 0 && gap < CONFIG.nearMiss.lateral) {
        knife.nearMissed = true;
        t.score += CONFIG.score.nearMiss;
        audio.nearMiss();
        hud.banner(`NEAR MISS +${CONFIG.score.nearMiss}`);
      }
    }

    // --- Oven heat zones and sweeping knives (kitchen).
    if (state.stageIndex === 2) {
      for (const oven of world.ovens) {
        if (inOvenZone(t, oven)) {
          loseLife('oven');
          audio.sizzle();
          if (state.screen !== SCREEN_PLAY) return;
          break;
        }
      }
      for (const knife of world.knives) {
        if (hitKnife(t, knife)) {
          loseLife('knife');
          audio.knifeWhoosh();
          if (state.screen !== SCREEN_PLAY) return;
          break;
        }
      }
    }

    // --- Corn pickups.
    for (const pickup of world.pickups) {
      if (hitPickup(t, pickup)) {
        pickup.taken = true;
        pickup.group.visible = false;
        t.score += CONFIG.score.corn;
        audio.pickup();
      }
    }

    // --- The farmer.
    const info = updateFarmer(f, t, world, dt, state.time, state.stageIndex);
    if (info.spotted && t.hidden) {
      t.hidden = false;
      t.hideTimer = 0;
      hud.banner('SPOTTED!');
      hud.announce(`${CONFIG.hero.beastName} found ${CONFIG.hero.turkeyName}! Run!`);
      audio.gobble();
    }
    if (info.state === FARMER_CHASE && info.distance < 6 && t.invulnerable <= 0) {
      audio.farmerYell();
    }
    if (info.distance < CONFIG.farmer.catchDistance && t.invulnerable <= 0) {
      loseLife('farmer');
      if (state.screen !== SCREEN_PLAY) return;
    }

    // --- Proximity tension (Temple Run's chase pressure): as the monster
    // closes in while chasing, the vignette creeps in, the camera shakes
    // harder and the heartbeat quickens; a roar fires once per approach.
    // All of it is visual/audio only — the simulation never changes.
    const danger = info.state === FARMER_CHASE
      ? Math.max(0, 1 - info.distance / CONFIG.farmer.dangerRange) : 0;
    hud.setDanger(danger);
    if (danger > 0.3) {
      state.dangerTimer -= dt;
      if (state.dangerTimer <= 0) {
        state.dangerTimer = 0.28;
        cameraRig.addTrauma(0.22 * danger);
        audio.heartbeat(danger);
      }
      if (danger > 0.75 && !state.roared) {
        state.roared = true;
        audio.roar();
      }
    } else if (danger < 0.4) {
      state.roared = false;
    }

    // --- The last stretch is the woods, not the kitchen: the HUD must say
    // so before the escaped screen, or the end frame lies about the stage.
    if (!state.woodsLabel && t.distance >= CONFIG.courseLength - 5) {
      state.woodsLabel = true;
      hud.setStage('THE WOODS');
      hud.banner('THE WOODS — ALMOST FREE!');
    }

    // --- Score and HUD (only when a value changed).
    t.score += Math.floor(t.speed * dt * 0.5);
    const shownScore = t.score + Math.floor(t.distance * CONFIG.score.perMetre);
    if (shownScore !== state.lastScore) {
      state.lastScore = shownScore;
      hud.setScore(shownScore);
    }
    const shownDistance = Math.floor(t.distance);
    if (shownDistance !== state.lastDistance) {
      state.lastDistance = shownDistance;
      hud.setDistance(t.distance, CONFIG.courseLength);
    }
    if (t.lives !== state.lastLives) {
      state.lastLives = t.lives;
      hud.setLives(t.lives);
    }
    hud.setDashReady(t.dashCooldown <= 0);

    // --- Escape!
    if (t.z <= -CONFIG.courseLength) {
      t.score += CONFIG.score.escapeBonus;
      state.screen = SCREEN_ESCAPED;
      state.best = Math.max(state.best, t.score + Math.floor(t.distance * CONFIG.score.perMetre));
      audio.escaped();
      audio.stopMusic();
      hud.setDanger(0); // free: the tension feedback clears
      hud.showEscaped(t.score + Math.floor(t.distance * CONFIG.score.perMetre), state.best);
    }
  }

  function step(dt, inputOverride) {
    state.time += dt;
    world.update(state.time);
    if (!inputOverride) input.tick(dt);
    // Hit-stop: freeze the simulation briefly (visual shake keeps decaying).
    if (state.hitStop > 0) {
      state.hitStop -= dt;
      return;
    }
    if (state.screen === SCREEN_TITLE) {
      // The title scene stays alive: the farmer patrols the farmyard.
      const t = state.turkey;
      t.x = 0; t.z = 0;
      updateFarmer(state.farmer, { ...t, speed: 0, lateralVelocity: 0 }, world, dt, state.time, 0);
      return;
    }
    if (state.screen === SCREEN_PLAY) {
      stepPlay(dt, inputOverride);
    }
    // Paused / caught / escaped: the world holds still.
  }

  function handleMenuInput() {
    if (input.wasPressed(ACTION_MUTE)) {
      audio.setMuted(!audio.muted);
      hud.banner(audio.muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', 1000);
    }
    if (state.screen === SCREEN_TITLE) {
      if (input.wasPressed(ACTION_CONFIRM) || input.wasPressed(ACTION_DASH)) {
        audio.unlock();
        audio.startMusic();
        audio.click();
        reset();
        state.screen = SCREEN_PLAY;
        hud.hideScreens();
        hud.announce('Run! Dodge the farmer, the oven and the knives.');
      }
      return;
    }
    if (state.screen === SCREEN_PLAY) {
      if (input.wasPressed(ACTION_PAUSE)) {
        state.screen = SCREEN_PAUSED;
        hud.showPaused();
        audio.click();
      }
      return;
    }
    if (state.screen === SCREEN_PAUSED) {
      if (input.wasPressed(ACTION_PAUSE) || input.wasPressed(ACTION_CONFIRM)) {
        state.screen = SCREEN_PLAY;
        hud.hideScreens();
        audio.click();
      }
      return;
    }
    if (state.screen === SCREEN_CAUGHT || state.screen === SCREEN_ESCAPED) {
      if (input.wasPressed(ACTION_RESTART) || input.wasPressed(ACTION_CONFIRM)) {
        audio.unlock();
        audio.startMusic();
        audio.click();
        reset();
        state.screen = SCREEN_PLAY;
        hud.hideScreens();
      }
    }
  }

  return {
    state,
    world,
    turkeyMesh,
    farmerMesh,
    cameraRig,
    reset,
    step,
    handleMenuInput,
    // For screenshot staging: apply the danger feedback for the current
    // monster distance without stepping the simulation (a single step can
    // be swallowed by hit-stop, which would leave the frame tensionless).
    applyDanger() {
      const t = state.turkey;
      const f = state.farmer;
      const dist = Math.hypot(f.x - t.x, f.z - t.z);
      hud.setDanger(f.state === FARMER_CHASE
        ? Math.max(0, 1 - dist / CONFIG.farmer.dangerRange) : 0);
    },
    // Render the current state onto the meshes (called every frame by main.js).
    render(dt, realDt) {
      const t = state.turkey;
      turkeyMesh.group.position.set(t.x, t.y, t.z);
      turkeyMesh.group.visible = !(t.invulnerable > 0 && Math.floor(state.time * 12) % 2 === 0);
      animateTurkey(turkeyMesh, t, dt, state.time);
      // Hiding: the turkey ducks down behind the hay (visual only).
      turkeyMesh.group.scale.y = t.hidden ? 0.8 : 1.18;
      if (t.hidden) turkeyMesh.group.position.y -= 0.35;
      animateFarmer(farmerMesh, state.farmer, dt);
      cameraRig.addOrbit(input.consumeOrbitDelta());
      cameraRig.update(t, dt, realDt);
    },
  };
}
