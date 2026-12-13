// Lantern Tide — every sound is synthesized with WebAudio: water, line,
// splashes and the little chime when a fish lands in the creel.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startWaves();
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = "sine", gain = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, filterFreq, gain = 0.2, delay = 0, type = "bandpass") {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = filterFreq;
  filter.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

// A slow breathing wash of filtered noise under everything.
function startWaves() {
  const len = ctx.sampleRate * 4;
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = last * 3.2;
  }
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  const g = ctx.createGain();
  g.gain.value = 0.05;
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.09;
  const lfoGain = ctx.createGain();
  lfoGain.gain.value = 0.025;
  lfo.connect(lfoGain).connect(g.gain);
  src.connect(filter).connect(g).connect(master);
  src.start();
  lfo.start();
}

export const sfx = {
  castCharge() { tone(220, 0.35, "triangle", 0.05, 440); },
  castThrow() { noiseBurst(0.32, 1400, 0.1); tone(660, 0.28, "sine", 0.04, 330); },
  plop() { tone(420, 0.16, "sine", 0.16, 120); noiseBurst(0.12, 700, 0.08); },
  nibble() { tone(880, 0.07, "sine", 0.06); },
  bite() { tone(1240, 0.14, "square", 0.07); tone(1240, 0.14, "square", 0.07, null, 0.16); },
  hookPerfect() { tone(784, 0.12, "triangle", 0.16); tone(1175, 0.22, "triangle", 0.16, null, 0.09); },
  hookGood() { tone(587, 0.16, "triangle", 0.14); },
  reelClick() { noiseBurst(0.03, 2600, 0.05); },
  // The line singing near its limit — the warning before the snap.
  strain() { tone(1560, 0.16, "sine", 0.045, 1880); noiseBurst(0.1, 3400, 0.03); },
  splash(big = false) { noiseBurst(big ? 0.5 : 0.28, big ? 600 : 900, big ? 0.22 : 0.12, 0, "lowpass"); },
  snap() { tone(1800, 0.09, "square", 0.12, 300); noiseBurst(0.15, 3000, 0.1); },
  escape() { tone(520, 0.4, "sine", 0.1, 220); },
  caught(stars = 1) {
    const base = 523 + stars * 40;
    tone(base, 0.16, "triangle", 0.16);
    tone(base * 1.25, 0.16, "triangle", 0.16, null, 0.11);
    tone(base * 1.5, 0.3, "triangle", 0.18, null, 0.22);
    if (stars >= 4) tone(base * 2, 0.45, "sine", 0.16, null, 0.36);
  },
  coin() { tone(1568, 0.09, "square", 0.05); tone(2093, 0.18, "square", 0.05, null, 0.07); },
  buy() { sfx.coin(); tone(1047, 0.2, "triangle", 0.12, null, 0.14); },
  denied() { tone(196, 0.18, "square", 0.07); },
  gull() { tone(1350, 0.22, "sine", 0.035, 950); tone(1250, 0.18, "sine", 0.03, 900, 0.28); },
  dayEnd() {
    tone(392, 0.3, "triangle", 0.14);
    tone(523, 0.3, "triangle", 0.14, null, 0.2);
    tone(659, 0.55, "triangle", 0.14, null, 0.4);
  },
};
