/**
 * Soundscape, synthesized with Web Audio (no recordings). Signals follow Yijing:
 *  - gate drum "one round" at dawn and sunset (pure men and porters)
 *  - the ghaṇṭī reminding the monks of the bathing hour each morning
 *  - water-clock hours (4 by day, 4 by night): end of the 1st day hour "4 drum strokes + 2 conch blasts + 1 stroke";
 *    noon "4 strokes + conch + 2 strokes"; the others announced the same way
 * plus ambience: birds by day, crickets at night, rain, chanting at the evening service, lecture voices nearby.
 */
let ctx: AudioContext | null = null;
let master: GainNode;
const beds: Record<string, { gain: GainNode }> = {};

function noiseBuffer(c: AudioContext, seconds = 2) {
  const b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

function bed(name: string, make: (c: AudioContext, out: GainNode) => void) {
  const g = ctx!.createGain();
  g.gain.value = 0;
  g.connect(master);
  make(ctx!, g);
  beds[name] = { gain: g };
}

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain();
  master.gain.value = 0.8;
  master.connect(ctx.destination);
  const nb = noiseBuffer(ctx);

  // rain: band-limited noise
  bed("rain", (c, out) => {
    const s = c.createBufferSource(); s.buffer = nb; s.loop = true;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1800; f.Q.value = 0.4;
    s.connect(f).connect(out); s.start();
  });
  // wind / room tone
  bed("wind", (c, out) => {
    const s = c.createBufferSource(); s.buffer = nb; s.loop = true; s.playbackRate.value = 0.5;
    const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 400;
    s.connect(f).connect(out); s.start();
  });
  // crickets: high narrow-band noise, amplitude pulsed
  bed("crickets", (c, out) => {
    const s = c.createBufferSource(); s.buffer = nb; s.loop = true;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 4800; f.Q.value = 30;
    const am = c.createGain(); am.gain.value = 0;
    const lfo = c.createOscillator(); lfo.frequency.value = 18; const lg = c.createGain(); lg.gain.value = 1.5;
    lfo.connect(lg).connect(am.gain); lfo.start();
    s.connect(f).connect(am).connect(out); s.start();
  });
  // chanting: a drone of low voices on a vowel (formant-filtered sawtooths), slowly swelling
  bed("chant", (c, out) => {
    const voices = [98, 98.6, 110, 147, 146.2].map((f0) => { const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.value = f0; o.start(); return o; });
    const mix = c.createGain(); mix.gain.value = 0.12;
    voices.forEach((o) => o.connect(mix));
    for (const [fr, q, g] of [[600, 6, 1], [1000, 8, 0.5], [2400, 10, 0.15]]) {
      const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = fr; bp.Q.value = q;
      const gg = c.createGain(); gg.gain.value = g;
      mix.connect(bp).connect(gg).connect(out);
    }
    const lfo = c.createOscillator(); lfo.frequency.value = 0.18; const lg = c.createGain(); lg.gain.value = 0.05;
    lfo.connect(lg).connect(mix.gain); lfo.start();
  });
  // lecture murmur: voice-band noise with syllabic modulation
  bed("voices", (c, out) => {
    const s = c.createBufferSource(); s.buffer = nb; s.loop = true;
    const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 700; f.Q.value = 2;
    const am = c.createGain(); am.gain.value = 0.3;
    const lfo = c.createOscillator(); lfo.frequency.value = 4.2; const lg = c.createGain(); lg.gain.value = 0.3;
    lfo.connect(lg).connect(am.gain); lfo.start();
    s.connect(f).connect(am).connect(out); s.start();
  });
}

export function stopAudio() { ctx?.suspend(); }
export const audioOn = () => !!ctx && ctx.state === "running";

/* ── one-shot signals ── */
function drum(t: number, gain = 0.9) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = "sine";
  o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.35);
  const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
  o.connect(g).connect(master); o.start(t); o.stop(t + 1);
  const n = c.createBufferSource(); n.buffer = noiseBuffer(c, 0.2);
  const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 900;
  const ng = c.createGain(); ng.gain.setValueAtTime(gain * 0.4, t); ng.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
  n.connect(f).connect(ng).connect(master); n.start(t);
}
function conch(t: number, dur = 2.2) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(196, t);
  o.frequency.linearRampToValueAtTime(220, t + 0.4); o.frequency.setValueAtTime(220, t + dur - 0.3); o.frequency.linearRampToValueAtTime(185, t + dur);
  const vib = c.createOscillator(); vib.frequency.value = 5; const vg = c.createGain(); vg.gain.value = 3; vib.connect(vg).connect(o.frequency); vib.start(t); vib.stop(t + dur);
  const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1400;
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.25, t + 0.3); g.gain.setValueAtTime(0.25, t + dur - 0.4); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur);
}
function bell(t: number) {
  const c = ctx!;
  for (const [f, a, d] of [[523, 0.25, 4], [1307, 0.12, 2.5], [1846, 0.08, 1.6], [2795, 0.05, 1]]) {
    const o = c.createOscillator(); o.frequency.value = f;
    const g = c.createGain(); g.gain.setValueAtTime(a, t); g.gain.exponentialRampToValueAtTime(0.0005, t + d);
    o.connect(g).connect(master); o.start(t); o.stop(t + d);
  }
}
function chirp(t: number) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = "sine";
  const base = 2500 + Math.random() * 2500;
  o.frequency.setValueAtTime(base, t); o.frequency.exponentialRampToValueAtTime(base * (0.6 + Math.random() * 0.8), t + 0.09);
  const g = c.createGain(); g.gain.setValueAtTime(0.0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0005, t + 0.12);
  o.connect(g).connect(master); o.start(t); o.stop(t + 0.15);
}

/** Signals by clock hour. Day hours run sunrise→sunset in 4 parts; night likewise. */
const SIGNALS: { h: number; what: "gateDrum" | "ghanti" | "hour1" | "noon" | "hour" }[] = [
  { h: 5.7, what: "gateDrum" }, { h: 5.85, what: "ghanti" }, { h: 9.0, what: "hour1" }, { h: 12.0, what: "noon" },
  { h: 15.0, what: "hour" }, { h: 18.0, what: "gateDrum" }, { h: 21.0, what: "hour" }, { h: 0.0, what: "hour" }, { h: 3.0, what: "hour" },
];
function play(what: string) {
  const t = ctx!.currentTime + 0.05;
  if (what === "gateDrum") for (let i = 0; i < 12; i++) drum(t + i * 0.42 + (i % 4 === 3 ? 0.3 : 0), 0.7);
  if (what === "ghanti") for (let i = 0; i < 5; i++) bell(t + i * 1.6);
  const strokes = (n: number, at: number) => { for (let i = 0; i < n; i++) drum(at + i * 0.9); return at + n * 0.9; };
  if (what === "hour1") { let a = strokes(4, t); conch(a + 0.3); conch(a + 2.9); strokes(1, a + 5.6); }
  if (what === "noon") { const a = strokes(4, t); conch(a + 0.3); strokes(2, a + 2.9); }
  if (what === "hour") { const a = strokes(4, t); conch(a + 0.3); strokes(1, a + 2.9); }
}

let lastHour = -1;
let nextChirp = 0;
/** Called every frame: beds follow the scene; signals fire when the clock passes their hour. */
export function updateAudio(o: { hour: number; rain: number; night: boolean; chant: number; voices: number; outdoors: number }) {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const set = (k: string, v: number) => beds[k]?.gain.gain.setTargetAtTime(v, now, 0.6);
  set("rain", o.rain * 0.35);
  set("wind", 0.03 + o.rain * 0.05);
  set("crickets", o.night ? 0.05 * o.outdoors : 0);
  set("chant", o.chant * 0.5);
  set("voices", o.voices * 0.06);
  if (!o.night && o.rain < 0.3 && now > nextChirp) {
    const burst = 1 + Math.floor(Math.random() * 4);
    for (let i = 0; i < burst; i++) chirp(now + i * 0.14);
    nextChirp = now + 0.6 + Math.random() * 3.5 / Math.max(0.2, o.outdoors);
  }
  if (lastHour >= 0) {
    const a = lastHour, b = o.hour;
    const forward = b > a && b - a < 0.25;
    const wrap = b < a && a - b > 23.75;
    for (const sgl of SIGNALS) {
      if ((forward && sgl.h > a && sgl.h <= b) || (wrap && (sgl.h > a || sgl.h <= b))) play(sgl.what);
    }
  }
  lastHour = o.hour;
}
