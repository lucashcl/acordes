import { midiToFreq } from "./theory";

// Síntese de corda dedilhada (Karplus–Strong) gerada em buffers e cacheada.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const cache = new Map<number, AudioBuffer>();

function ensure() {
  if (!ctx) {
    ctx = new AudioContext();
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    master = ctx.createGain();
    master.gain.value = 0.55;
    const tone = ctx.createBiquadFilter();
    tone.type = "lowpass";
    tone.frequency.value = 4200;
    master.connect(tone).connect(comp).connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function pluckBuffer(c: AudioContext, midi: number): AudioBuffer {
  const hit = cache.get(midi);
  if (hit) return hit;
  const sr = c.sampleRate;
  const freq = midiToFreq(midi);
  const len = Math.floor(sr * 2.6);
  const buf = c.createBuffer(1, len, sr);
  const out = buf.getChannelData(0);
  // y[n] = ½(y[n-N] + y[n-N-1]) tem período N + ½
  const N = Math.max(2, Math.round(sr / freq - 0.5));
  const ring = new Float32Array(N);
  // Excitação: ruído filtrado (palheta macia)
  let last = 0;
  for (let i = 0; i < ring.length; i++) {
    const r = Math.random() * 2 - 1;
    last = last + 0.55 * (r - last);
    ring[i] = last;
  }
  const decay = 0.9965 + Math.min(0.0025, (82 / freq) * 0.0012);
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const a = ring[idx]!;
    const b = ring[(idx + 1) % ring.length]!;
    const v = (a + b) * 0.5 * decay;
    out[i] = a;
    ring[idx] = v;
    idx = (idx + 1) % ring.length;
  }
  // Fade in/out curtos para evitar cliques
  for (let i = 0; i < 64; i++) out[i]! *= i / 64;
  for (let i = 0; i < 2048; i++) out[len - 1 - i]! *= i / 2048;
  cache.set(midi, buf);
  return buf;
}

export function pluck(midi: number, when = 0, velocity = 1) {
  const c = ensure();
  const src = c.createBufferSource();
  src.buffer = pluckBuffer(c, midi);
  const g = c.createGain();
  g.gain.value = 0.5 * velocity;
  src.connect(g).connect(master!);
  src.start(c.currentTime + when);
}
