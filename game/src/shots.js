// The screenshot scenes behind ?shot=start|play|caught|escaped. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (steer around what is ahead, jump what cannot
// be steered around, dash when the farmer closes in), so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { CONFIG } from './config.js';
import { FARMER_CHASE } from './farmer.js';
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_CAUGHT, SCREEN_ESCAPED } from './hud.js';

const STEP = CONFIG.step;
const START_SECONDS = 5;
const PLAY_TARGET_METRES = 300; // mid-barn on the 600 m course: fences, haystacks, the beast close
const LIMIT_SECONDS = 120;

/** An input-shaped autopilot: steers, jumps and dashes from the game state. */
function createPilot(game, reckless) {
  const lookahead = reckless ? 1.6 : 7;
  return {
    tick() {},
    axis() {
      const t = game.state.turkey;
      const world = game.world;
      let targetX = 0;
      // Nearest corn ahead draws the turkey sideways.
      let corn = null;
      for (const pickup of world.pickups) {
        if (pickup.taken) continue;
        const dz = t.z - pickup.z;
        if (dz > 0 && dz < 12 && (corn === null || pickup.z > corn.z)) corn = pickup;
      }
      if (corn) targetX = corn.x;
      // Nearest danger ahead: steer around it (bales, fences and oven zones).
      for (const obstacle of world.obstacles) {
        const dz = t.z - obstacle.z;
        if (dz <= 0 || dz > lookahead) continue;
        if (Math.abs(t.x - obstacle.x) < obstacle.halfWidth + 0.7) {
          const side = t.x >= obstacle.x ? 1 : -1;
          targetX = obstacle.x + side * (obstacle.halfWidth + 1.8);
          break;
        }
      }
      targetX = Math.max(-6.5, Math.min(6.5, targetX));
      return { x: targetX > t.x + 0.3 ? 1 : targetX < t.x - 0.3 ? -1 : 0, z: 0 };
    },
    wasPressed() {
      return false;
    },
    isHeld() {
      return false; // the autopilot never holds a key (it never hides)
    },
    consumeBuffered(action) {
      if (action === 'jump') {
        if (reckless) return false;
        const t = game.state.turkey;
        if (!t.grounded) return false;
        for (const obstacle of game.world.obstacles) {
          if (obstacle.kind === 'oven') continue;
          const dz = t.z - obstacle.z;
          if (dz > 0 && dz < 2.4 && Math.abs(t.x - obstacle.x) < obstacle.halfWidth + 0.5) return true;
        }
        // Carving knives: jump the blade, whatever side it is sweeping on.
        for (const knife of game.world.knives) {
          const dz = t.z - knife.z;
          if (dz > 0 && dz < 2.5) return true;
        }
        return false;
      }
      if (action === 'dash') {
        const f = game.state.farmer;
        const t = game.state.turkey;
        return Math.hypot(f.x - t.x, f.z - t.z) < 4 && t.dashCooldown <= 0;
      }
      return false;
    },
    consumeOrbitDelta() {
      return 0;
    },
    endFrame() {},
  };
}

function simulate(game, seconds, pilot) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (game.state.screen !== SCREEN_PLAY) break;
    game.step(STEP, pilot);
  }
}

/**
 * Force a caught ending through the real rules: put the farmer on the turkey
 * three times and let the catch check in stepPlay do the rest. Used when the
 * reckless pilot survives to the back door instead of getting caught.
 */
function forceCaught(game, pilot) {
  game.reset();
  game.state.best = 0; // a fresh run's best starts at its own score
  game.state.screen = SCREEN_PLAY;
  const t = game.state.turkey;
  const f = game.state.farmer;
  const waitSteps = Math.ceil(3 / STEP); // outlast the 1.6 s invulnerability
  for (let i = 0; i < 3 && game.state.screen === SCREEN_PLAY; i += 1) {
    t.invulnerable = 0;
    f.x = t.x;
    f.z = t.z - 0.4; // inside the 1.4 m catch distance
    game.step(STEP, pilot);
    for (let j = 0; j < waitSteps && game.state.screen === SCREEN_PLAY; j += 1) {
      game.step(STEP, pilot);
    }
  }
}

/**
 * Set the game to the named scene (start, play, caught or escaped; any other
 * name is start) and return the screen to draw over it and the best score.
 */
export function stageShot(name, game) {
  game.reset();
  if (name !== 'play' && name !== 'caught' && name !== 'escaped') {
    game.state.screen = SCREEN_TITLE;
    for (let i = 0; i < START_SECONDS / STEP; i += 1) game.step(STEP);
    return { screen: SCREEN_TITLE, best: 0 };
  }
  game.state.screen = SCREEN_PLAY;
  const reckless = name === 'caught';
  const pilot = createPilot(game, reckless);
  if (name === 'play') {
    // Run until the turkey reaches the barn, then hold the frame there.
    const steps = Math.floor(LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      if (game.state.screen !== SCREEN_PLAY) break;
      if (game.state.turkey.distance >= PLAY_TARGET_METRES) break;
      game.step(STEP, pilot);
    }
    // Temple Run framing: pull the monster in close behind the turkey so the
    // cover frame shows the chase, then step once so the danger HUD (vignette,
    // warning, shake) settles on the frame. The monster stands to the side
    // and behind — looming, but never hiding the hero.
    const f = game.state.farmer;
    const t = game.state.turkey;
    f.x = t.x + 3.0;
    f.z = t.z + 3.0;
    f.state = FARMER_CHASE;
    f.stateTime = 0;
    game.step(STEP, pilot);
    game.applyDanger();
    return { screen: SCREEN_PLAY, best: game.state.turkey.score };
  }
  if (name === 'caught') {
    simulate(game, LIMIT_SECONDS, pilot);
    if (game.state.screen !== SCREEN_CAUGHT) forceCaught(game, pilot);
    if (game.state.screen === SCREEN_CAUGHT) {
      // The caught panel covers the centre of the frame: put the monster
      // beside it — left of the panel, close behind the turkey — so the end
      // frame shows who caught the turkey. (Measured with the camera's own
      // projection: +6 m to the right still lands inside the panel; the left
      // side at -5.5 m, 3 m behind, projects clear of it.) And turn him to
      // FACE the camera (target toward the camera, not the turkey) so his
      // glowing ember eyes are visible — in v2 both monster shots showed
      // only his back, and he read as a big farmer.
      const f = game.state.farmer;
      const t = game.state.turkey;
      f.x = t.x - 5.5;
      f.z = t.z + 3.0;
      f.state = FARMER_CHASE;
      f.stateTime = 0;
      // Face the camera dead-on (target straight ahead of himself, toward
      // the camera) so both glowing eyes read — a three-quarter turn hid one.
      f.targetX = f.x;
      f.targetZ = t.z + 10;
    }
  } else {
    simulate(game, LIMIT_SECONDS, pilot);
  }
  if (game.state.screen === SCREEN_ESCAPED) return { screen: SCREEN_ESCAPED, best: game.state.best };
  if (game.state.screen === SCREEN_CAUGHT) return { screen: SCREEN_CAUGHT, best: game.state.best };
  // The pilot survived the whole limit without ending: call it a play shot.
  return { screen: SCREEN_PLAY, best: game.state.turkey.score };
}
