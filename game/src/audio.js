// Every sound is made here with Web Audio: footsteps on rock, wading, the bump of a wall, a pick on
// basalt, a plank, the bell when the tide turns, the rush of being swept, the beacon's chord, and
// surf that grows louder as the water climbs. No sound files.

let ctx = null;
let master = null;
let surf = null;
let surfFilter = null;
let muted = false;

function noiseBuffer(seconds) {
  const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** Starts audio on the first key or click (browsers allow no sound before one). */
export function unlockAudio() {
  if (ctx) return;
  const Ctor = globalThis.AudioContext || globalThis.webkitAudioContext;
  if (!Ctor) return;
  ctx = new Ctor();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  surf = ctx.createBufferSource();
  surf.buffer = noiseBuffer(3);
  surf.loop = true;
  surfFilter = ctx.createBiquadFilter();
  surfFilter.type = 'lowpass';
  surfFilter.frequency.value = 300;
  const surfGain = ctx.createGain();
  surfGain.gain.value = 0.12;
  surf.connect(surfFilter).connect(surfGain).connect(master);
  surf.start();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

/** Surf brightens with the tide, 0 (low) to 1 (high water). */
export function setSurf(level01) {
  if (!surfFilter) return;
  surfFilter.frequency.setTargetAtTime(220 + level01 * 900, ctx.currentTime, 0.4);
}

function burst(seconds, freq, q, gain, type = 'bandpass') {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(seconds);
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ctx.createGain();
  const t = ctx.currentTime;
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + seconds);
  src.connect(f).connect(g).connect(master);
  src.start();
  return f;
}

function tone(freq, seconds, gain, type = 'sine', delay = 0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.value = freq;
  const g = ctx.createGain();
  const t = ctx.currentTime + delay;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + seconds + 0.05);
}

const SOUNDS = {
  step: () => burst(0.05, 900 + Math.random() * 300, 1.2, 0.25),
  wade: () => { const f = burst(0.22, 700, 0.8, 0.3, 'lowpass'); f.frequency.exponentialRampToValueAtTime(200, ctx.currentTime + 0.2); },
  bump: () => tone(90, 0.08, 0.3, 'triangle'),
  deep: () => { burst(0.3, 500, 0.7, 0.35, 'lowpass'); tone(140, 0.12, 0.15, 'sine'); },
  pick: () => { tone(1500, 0.09, 0.25, 'square'); burst(0.25, 2400, 2, 0.3); },
  plank: () => { tone(120, 0.15, 0.4, 'triangle'); tone(180, 0.1, 0.2, 'triangle', 0.03); },
  pickup: () => { tone(660, 0.12, 0.2); tone(990, 0.18, 0.18, 'sine', 0.08); },
  cairn: () => { tone(330, 0.3, 0.15, 'triangle'); tone(495, 0.4, 0.12, 'triangle', 0.1); },
  warn: () => tone(220, 0.25, 0.18, 'sawtooth'),
  turn: () => { tone(392, 1.6, 0.2); tone(784, 1.2, 0.07); tone(1176, 0.8, 0.04); },
  swept: () => { const f = burst(1.1, 300, 0.5, 0.6, 'lowpass'); f.frequency.exponentialRampToValueAtTime(2000, ctx.currentTime + 0.5); },
  finish: () => [523, 659, 784, 1046].forEach((f, k) => tone(f, 1.2, 0.18, 'triangle', k * 0.12)),
};

/** Plays and clears every event a frame's rules queued. */
export function playEvents(events) {
  if (ctx && !muted) {
    for (const e of new Set(events)) SOUNDS[e]?.();
  }
  events.length = 0;
}
