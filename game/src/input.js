// Named input actions over raw keys: gameplay reads actions (move, jump, dash),
// bindings are data. Keyboard + mouse, with a short buffer for jump and dash so
// a press a hair early still fires.
const KEYMAP = {
  moveLeft: ['KeyA', 'ArrowLeft'],
  moveRight: ['KeyD', 'ArrowRight'],
  moveForward: ['KeyW', 'ArrowUp'],
  moveBack: ['KeyS', 'ArrowDown'],
  jump: ['Space'],
  dash: ['ShiftLeft', 'ShiftRight'],
  hide: ['KeyS', 'ArrowDown'], // S is also moveBack: held S slows the run,
  // and near a haystack it ducks the turkey behind it instead.
  pause: ['KeyP', 'Escape'],
  confirm: ['Enter'],
  restart: ['KeyR'],
  mute: ['KeyM'],
};

export const ACTION_JUMP = 'jump';
export const ACTION_DASH = 'dash';
export const ACTION_HIDE = 'hide';
export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
export const ACTION_RESTART = 'restart';
export const ACTION_MUTE = 'mute';

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set(); // edge: true only on the frame of the press
  const buffered = new Map(); // action -> game time of its latest press
  const BUFFER_WINDOW = 0.18;
  let time = 0;
  let lastDevice = 'keyboard';
  let orbitDeltaX = 0; // mouse drag since last read, for camera orbit
  let dragging = false;
  let lastX = 0;

  function actionFor(code) {
    for (const [action, codes] of Object.entries(KEYMAP)) {
      if (codes.includes(code)) return action;
    }
    return null;
  }

  function onKeyDown(event) {
    if (event.repeat) return;
    const action = actionFor(event.code);
    if (!action) return;
    if (action === ACTION_JUMP || action === ACTION_DASH) event.preventDefault();
    held.add(action);
    pressed.add(action);
    buffered.set(action, time);
    // S / Down is two actions at once: it slows the run (moveBack, the first
    // match above) AND it is the hide key. actionFor returns one match, so
    // the hide half needs its own add, or S would never start a hide.
    if (event.code === 'KeyS' || event.code === 'ArrowDown') {
      held.add(ACTION_HIDE);
      pressed.add(ACTION_HIDE);
      buffered.set(ACTION_HIDE, time);
    }
    lastDevice = 'keyboard';
  }

  function onKeyUp(event) {
    const action = actionFor(event.code);
    if (action) held.delete(action);
    if (event.code === 'KeyS' || event.code === 'ArrowDown') held.delete(ACTION_HIDE);
  }

  function onMouseDown(event) {
    if (event.button === 0) {
      dragging = true;
      lastX = event.clientX;
      lastDevice = 'mouse';
      // A click (not a drag) is a dash: decide on mouseup by how far it moved.
      canvas.dataset.clickX = String(event.clientX);
      canvas.dataset.clickY = String(event.clientY);
    }
  }

  function onMouseMove(event) {
    if (!dragging) return;
    orbitDeltaX += event.clientX - lastX;
    lastX = event.clientX;
  }

  function onMouseUp(event) {
    dragging = false;
    const dx = Math.abs(event.clientX - Number(canvas.dataset.clickX || 0));
    const dy = Math.abs(event.clientY - Number(canvas.dataset.clickY || 0));
    if (event.button === 0 && dx < 6 && dy < 6) {
      pressed.add(ACTION_DASH);
      buffered.set(ACTION_DASH, time);
      lastDevice = 'mouse';
    }
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);

  return {
    // Advance the game clock the buffer measures against (game time, not wall time).
    tick(dt) {
      time += dt;
    },
    axis() {
      let x = 0;
      if (held.has('moveLeft')) x -= 1;
      if (held.has('moveRight')) x += 1;
      let z = 0;
      if (held.has('moveForward')) z -= 1;
      if (held.has('moveBack')) z += 1;
      return { x, z };
    },
    isHeld(action) {
      return held.has(action);
    },
    wasPressed(action) {
      return pressed.has(action);
    },
    consumeBuffered(action) {
      const at = buffered.get(action);
      if (at === undefined || time - at > BUFFER_WINDOW) return false;
      buffered.delete(action);
      return true;
    },
    consumeOrbitDelta() {
      const d = orbitDeltaX;
      orbitDeltaX = 0;
      return d;
    },
    get lastDevice() {
      return lastDevice;
    },
    endFrame() {
      pressed.clear();
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onMouseUp);
    },
  };
}
