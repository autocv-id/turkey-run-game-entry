// The HUD and the screens, as DOM over the 3D canvas: score, distance, lives
// and stage on top; title, pause, caught and escaped as full overlays. The HUD
// is event-driven — game.js calls these setters when a value changes, never
// every frame — and the screens are a stack where only the top one takes input.
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CAUGHT = 'caught';
export const SCREEN_ESCAPED = 'escaped';

export function createHud() {
  const scoreEl = document.getElementById('hud-score');
  const distanceEl = document.getElementById('hud-distance');
  const livesEl = document.getElementById('hud-lives');
  const stageEl = document.getElementById('hud-stage');
  const dashEl = document.getElementById('hud-dash');
  const bannerEl = document.getElementById('hud-banner');
  const screens = {
    [SCREEN_TITLE]: document.getElementById('screen-title'),
    [SCREEN_PAUSED]: document.getElementById('screen-paused'),
    [SCREEN_CAUGHT]: document.getElementById('screen-caught'),
    [SCREEN_ESCAPED]: document.getElementById('screen-escaped'),
  };
  const caughtScoreEl = document.getElementById('caught-score');
  const caughtBestEl = document.getElementById('caught-best');
  const escapedScoreEl = document.getElementById('escaped-score');
  const escapedBestEl = document.getElementById('escaped-best');
  const statusEl = document.getElementById('status');
  // Proximity tension (game-feel): a red vignette that creeps in as the
  // monster closes, plus a warning line. Both are set from the danger level
  // the game computes each step — never every frame, only when it changes.
  const vignetteEl = document.getElementById('vignette');
  const warningEl = document.getElementById('hud-warning');
  let lastDanger = -1;
  let bannerTimer = null;

  function showScreen(name) {
    for (const [key, el] of Object.entries(screens)) {
      el.classList.toggle('hidden', key !== name);
    }
  }

  return {
    setScore(score) {
      scoreEl.textContent = String(score).padStart(5, '0');
    },
    setDistance(metres, total) {
      distanceEl.textContent = `${Math.floor(metres)}m / ${total}m`;
      const bar = document.getElementById('hud-progress-fill');
      if (bar) bar.style.width = `${Math.min(100, (metres / total) * 100)}%`;
    },
    setLives(lives) {
      livesEl.textContent = '♥'.repeat(lives) + '♡'.repeat(Math.max(0, 3 - lives));
    },
    setStage(name) {
      stageEl.textContent = name;
    },
    setDashReady(ready) {
      dashEl.classList.toggle('ready', ready);
      dashEl.classList.toggle('cooling', !ready);
      dashEl.textContent = ready ? 'DASH READY' : 'DASH…';
    },
    // Danger 0..1: 0 = safe, 1 = the monster is on your tail. Drives the red
    // vignette and the warning line; quantized to 0.05 so the DOM is not
    // touched every step.
    setDanger(level) {
      const q = Math.round(Math.max(0, Math.min(1, level)) * 20) / 20;
      if (q === lastDanger) return;
      lastDanger = q;
      vignetteEl.style.opacity = String(q * 0.9);
      if (q > 0.75) {
        warningEl.textContent = "HE'S RIGHT BEHIND YOU!";
        warningEl.classList.remove('hidden');
      } else if (q > 0.45) {
        warningEl.textContent = "HE'S CLOSE — RUN!";
        warningEl.classList.remove('hidden');
      } else {
        warningEl.classList.add('hidden');
      }
    },
    banner(text, ms = 1800) {
      bannerEl.textContent = text;
      bannerEl.classList.remove('hidden');
      if (bannerTimer) window.clearTimeout(bannerTimer);
      bannerTimer = window.setTimeout(() => bannerEl.classList.add('hidden'), ms);
    },
    announce(text) {
      statusEl.textContent = text;
    },
    showTitle() {
      showScreen(SCREEN_TITLE);
    },
    showPaused() {
      showScreen(SCREEN_PAUSED);
    },
    showCaught(score, best) {
      caughtScoreEl.textContent = String(score);
      caughtBestEl.textContent = String(best);
      showScreen(SCREEN_CAUGHT);
    },
    showEscaped(score, best) {
      escapedScoreEl.textContent = String(score);
      escapedBestEl.textContent = String(best);
      showScreen(SCREEN_ESCAPED);
    },
    hideScreens() {
      showScreen(null);
    },
  };
}
