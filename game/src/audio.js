// Procedural WebAudio: every sound is synthesized, no audio files, nothing to
// download. Buses: master <- music, sfx, ui. Music is a small plucky sequencer
// (autumn barn-dance feel); SFX vary pitch slightly so repeats never machine-gun.
export function createAudio() {
  let ctx = null;
  let master = null;
  let musicBus = null;
  let sfxBus = null;
  let muted = false;
  let musicTimer = null;
  let step = 0;

  // A simple barn-dance line in G major, 8 steps a bar, 132 bpm.
  const MELODY = [67, 71, 74, 71, 67, 62, 64, 67, 69, 71, 74, 79, 76, 74, 71, 67];
  const BASS = [43, 43, 50, 43, 45, 45, 50, 47];
  const STEP_SECONDS = 60 / 132 / 2;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.9;
      master.connect(ctx.destination);
      musicBus = ctx.createGain();
      musicBus.gain.value = 0.32;
      musicBus.connect(master);
      sfxBus = ctx.createGain();
      sfxBus.gain.value = 0.9;
      sfxBus.connect(master);
      return true;
    } catch {
      return false;
    }
  }

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function pluck(freq, when, duration, volume, type = 'triangle') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, when);
    gain.gain.exponentialRampToValueAtTime(0.001, when + duration);
    osc.connect(gain);
    gain.connect(musicBus);
    osc.start(when);
    osc.stop(when + duration + 0.05);
  }

  function blip(freq, duration, volume, type = 'sine', slideTo = null) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(sfxBus);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  function noiseBurst(duration, volume, filterFreq) {
    if (!ensure() || muted) return;
    const now = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = volume;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(sfxBus);
    source.start(now);
  }

  function musicStep() {
    if (!ctx || muted) return;
    const now = ctx.currentTime + 0.05;
    const melodyNote = MELODY[step % MELODY.length];
    const bassNote = BASS[Math.floor(step / 2) % BASS.length];
    pluck(midiToFreq(melodyNote), now, 0.22, 0.5);
    if (step % 2 === 0) pluck(midiToFreq(bassNote), now, 0.4, 0.35, 'sine');
    step += 1;
  }

  return {
    // Call from the first user gesture (autoplay policy).
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    startMusic() {
      if (!ensure() || musicTimer !== null) return;
      musicTimer = window.setInterval(musicStep, STEP_SECONDS * 1000);
    },
    stopMusic() {
      if (musicTimer !== null) {
        window.clearInterval(musicTimer);
        musicTimer = null;
      }
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = value ? 0 : 0.9;
    },
    get muted() {
      return muted;
    },
    gobble() {
      // Turkey alarm: three quick descending squawks.
      blip(620, 0.09, 0.5, 'sawtooth', 380);
      window.setTimeout(() => blip(560, 0.09, 0.5, 'sawtooth', 340), 90);
      window.setTimeout(() => blip(500, 0.14, 0.5, 'sawtooth', 300), 180);
    },
    pickup() {
      blip(880, 0.08, 0.4, 'sine', 1320);
    },
    nearMiss() {
      // A hazard flashed past: two quick high chirps, no chord.
      blip(1175, 0.06, 0.35, 'sine');
      window.setTimeout(() => blip(1568, 0.09, 0.35, 'sine'), 70);
    },
    jump() {
      blip(300, 0.12, 0.25, 'sine', 620);
    },
    dash() {
      noiseBurst(0.18, 0.35, 2400);
    },
    hit() {
      blip(180, 0.25, 0.6, 'square', 70);
      noiseBurst(0.15, 0.4, 500);
    },
    knifeWhoosh() {
      noiseBurst(0.22, 0.3, 3200);
    },
    sizzle() {
      noiseBurst(0.4, 0.22, 5200);
    },
    farmerYell() {
      blip(140, 0.3, 0.55, 'sawtooth', 90);
    },
    // The monster is close: a low double-thump, louder the nearer he is.
    // Called on a timer by the game, never every frame.
    heartbeat(intensity) {
      const vol = 0.25 + 0.45 * Math.max(0, Math.min(1, intensity));
      blip(55, 0.14, vol, 'sine');
      window.setTimeout(() => blip(48, 0.16, vol, 'sine'), 150);
    },
    // The monster is on your tail: a low growl that slides down.
    roar() {
      blip(95, 0.7, 0.6, 'sawtooth', 38);
      noiseBurst(0.5, 0.4, 260);
    },
    caught() {
      [392, 370, 349, 311].forEach((freq, i) => {
        window.setTimeout(() => blip(freq, 0.35, 0.45, 'triangle'), i * 160);
      });
    },
    escaped() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        window.setTimeout(() => blip(freq, 0.3, 0.45, 'triangle'), i * 130);
      });
    },
    click() {
      blip(700, 0.05, 0.3, 'sine');
    },
  };
}
