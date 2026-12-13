/**
 * Soundscape, built the way film and game ambiences are: layered beds (recorded nature loops that follow the hour,
 * season and weather), spot sounds placed in 3D (chanting from the nearest monastery court, peafowl in the groves),
 * random one-shots (koel, myna, bells), a reverb send that opens up inside courts and verandahs, and three mix buses
 * the listener controls: music/chant, nature, and signals.
 *
 * Recordings are freely licensed from Wikimedia Commons (see apps/world/public/audio-credits.json and ATTRIBUTION.md).
 * The time signals follow Yijing: gate drum at dawn and sunset, the ghaṇṭī for bathing, the water-clock hours sounded
 * by drum and conch.
 */
const BASE = `${import.meta.env.BASE_URL}audio/`;
type Bus = "music" | "nature" | "signals";
let ctx: AudioContext | null = null;
let master: GainNode, reverb: ConvolverNode, reverbSend: GainNode;
const bus: Record<Bus, GainNode> = {} as any;
const buffers = new Map<string, AudioBuffer>();
const beds = new Map<string, { src: AudioBufferSourceNode; gain: GainNode; panner?: PannerNode }>();
const VOL = { master: 0.8, music: 0.55, nature: 0.8, signals: 0.7 };

async function load(name: string) {
  if (buffers.has(name)) return buffers.get(name)!;
  const res = await fetch(BASE + name);
  const buf = await ctx!.decodeAudioData(await res.arrayBuffer());
  buffers.set(name, buf);
  return buf;
}

function impulse(seconds = 2.8, decay = 2.6) {
  const c = ctx!, len = c.sampleRate * seconds, b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay) * (i < 400 ? i / 400 : 1);
  }
  return b;
}

/** A looping bed on a bus, optionally placed in 3D. Starts silent; gains are steered every frame. */
async function bed(key: string, file: string, b: Bus, spatial = false) {
  const buf = await load(file).catch(() => null);
  if (!buf) return;
  const c = ctx!;
  const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
  const gain = c.createGain(); gain.gain.value = 0;
  let panner: PannerNode | undefined;
  if (spatial) {
    panner = c.createPanner(); panner.panningModel = "HRTF"; panner.distanceModel = "inverse"; panner.refDistance = 6; panner.rolloffFactor = 1.2; panner.maxDistance = 400;
    src.connect(gain).connect(panner).connect(bus[b]);
    panner.connect(reverbSend);
  } else {
    src.connect(gain).connect(bus[b]);
    gain.connect(reverbSend);
  }
  src.start(0, Math.random() * buf.duration);
  beds.set(key, { src, gain, panner });
}

function noiseBuffer(seconds = 2) {
  const c = ctx!, b = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return b;
}

// Short reconstructed contact sounds. The same listener, nature bus and
// distance model as the existing outdoor beds, with a bounded voice rate.
let rustle:AudioBuffer|undefined;
let beat=-1;
type Touch="earth"|"brick"|"thread"|"board"|"water"|"stylus";
const profiles:Record<Touch,number[]>={
  earth:[440,121,.18,.17],brick:[1040,176,.115,.125],
  thread:[3400,0,.38,.082],board:[1160,248,.19,.12],
  water:[1720,510,.48,.18],stylus:[4760,0,.21,.035]
};
export function contactSound(kind:Touch,at:{x:number;y:number;z:number},gain=1){
  if(!ctx || ctx.state!=="running")return;
  const c=ctx, now=c.currentTime;
  if(kind==="earth" || kind==="brick"){
    if(now-beat<.057)return;
    beat=now;
  }
  const [hz,body,length,level]=profiles[kind];
  const buffer=c.createBufferSource();
  buffer.buffer=rustle??=noiseBuffer(.76);
  const filter=c.createBiquadFilter();
  filter.type="bandpass";filter.Q.value=.78;
  filter.frequency.setValueAtTime(hz*(.85+.24*Math.random()),now);
  filter.frequency.exponentialRampToValueAtTime(hz*(kind==="water"?1.36:.53),now+length);
  const p=c.createPanner();
  p.positionX.value=at.x;p.positionY.value=at.y;p.positionZ.value=at.z;
  p.refDistance=1.35;p.rolloffFactor=1.5;
  const env=c.createGain();
  env.gain.setValueAtTime(0,now);
  env.gain.linearRampToValueAtTime(level*gain,now+(length>.2?.05:.009));
  env.gain.exponentialRampToValueAtTime(.00001,now+length);
  buffer.connect(filter).connect(env).connect(p).connect(bus.nature);
  buffer.start(now,.16*Math.random(),length);
  if(body){
    const tone=c.createOscillator(), soft=c.createGain();
    soft.gain.value=kind==="water"?.066:.18;
    tone.frequency.setValueAtTime(body,now);
    tone.frequency.exponentialRampToValueAtTime(body*(kind==="water"?1.68:.54),now+length*.74);
    tone.connect(soft).connect(env);
    tone.start(now);tone.stop(now+length);
  }
}

export function startAudio() {
  if (ctx) { ctx.resume(); return; }
  ctx = new AudioContext();
  master = ctx.createGain(); master.gain.value = VOL.master; master.connect(ctx.destination);
  for (const k of ["music", "nature", "signals"] as Bus[]) { bus[k] = ctx.createGain(); bus[k].gain.value = VOL[k]; bus[k].connect(master); }
  reverb = ctx.createConvolver(); reverb.buffer = impulse();
  reverbSend = ctx.createGain(); reverbSend.gain.value = 0.15;
  reverbSend.connect(reverb).connect(master);
  // wind: soft band-limited noise (synthesized), on the nature bus
  const w = ctx.createBufferSource(); w.buffer = noiseBuffer(); w.loop = true; w.playbackRate.value = 0.5;
  const wf = ctx.createBiquadFilter(); wf.type = "lowpass"; wf.frequency.value = 380;
  const wg = ctx.createGain(); wg.gain.value = 0;
  w.connect(wf).connect(wg).connect(bus.nature); w.start();
  beds.set("wind", { src: w, gain: wg });
  // recorded beds (loaded in the background; each joins the mix as soon as it is decoded)
  void bed("music", "chant-dharani.mp3", "music");
  void bed("birds", "birds-leaves.mp3", "nature");
  void bed("myna", "myna.mp3", "nature");
  void bed("crickets", "crickets.mp3", "nature");
  void bed("night", "night-monsoon.mp3", "nature");
  void bed("rain", "rain.mp3", "nature");
  void bed("chantCourt", "chant-piritha.mp3", "music", true);
  void bed("recite", "chant-patimokkha.mp3", "music", true);
  for (const clip of ["koel.mp3","peafowl.mp3","bell.mp3"]) void load(clip).catch(() => {});
}

export function stopAudio() { ctx?.suspend(); }
export const audioOn = () => !!ctx && ctx.state === "running";

/** Mixer: 0..1 for each bus. */
export function setVolume(k: keyof typeof VOL, v: number) {
  VOL[k] = v;
  if (!ctx) return;
  const node = k === "master" ? master : bus[k as Bus];
  node?.gain.setTargetAtTime(v, ctx.currentTime, 0.1);
}
export const volumes = () => ({ ...VOL });

/* ── one-shots ── */
function oneShot(name: string, b: Bus, gain: number, at?: { x: number; y: number; z: number }, rate = 1) {
  const buf = buffers.get(name);
  if (!ctx || !buf) return;
  const src = ctx.createBufferSource(); src.buffer = buf; src.playbackRate.value = rate;
  const g = ctx.createGain(); g.gain.value = gain;
  let out: AudioNode = g;
  if (at) {
    const p = ctx.createPanner(); p.panningModel = "HRTF"; p.distanceModel = "inverse"; p.refDistance = 10; p.rolloffFactor = 1;
    p.positionX.value = at.x; p.positionY.value = at.y; p.positionZ.value = at.z;
    g.connect(p); out = p;
  }
  src.connect(g); out.connect(bus[b]); out.connect(reverbSend);
  // play a random stretch of longer recordings
  const off = buf.duration > 20 ? Math.random() * (buf.duration - 12) : 0;
  src.start(ctx.currentTime + 0.02, off, buf.duration > 20 ? 6 + Math.random() * 5 : undefined);
}
function drum(t: number, gain = 0.9) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = "sine";
  o.frequency.setValueAtTime(95, t); o.frequency.exponentialRampToValueAtTime(48, t + 0.35);
  const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.9);
  o.connect(g).connect(bus.signals); g.connect(reverbSend); o.start(t); o.stop(t + 1);
}
function conch(t: number, dur = 2.2) {
  const c = ctx!;
  const o = c.createOscillator(); o.type = "sawtooth"; o.frequency.setValueAtTime(196, t);
  o.frequency.linearRampToValueAtTime(220, t + 0.4); o.frequency.setValueAtTime(220, t + dur - 0.3); o.frequency.linearRampToValueAtTime(185, t + dur);
  const vib = c.createOscillator(); vib.frequency.value = 5; const vg = c.createGain(); vg.gain.value = 3; vib.connect(vg).connect(o.frequency); vib.start(t); vib.stop(t + dur);
  const f = c.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 1200;
  const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.18, t + 0.3); g.gain.setValueAtTime(0.18, t + dur - 0.4); g.gain.linearRampToValueAtTime(0, t + dur);
  o.connect(f).connect(g).connect(bus.signals); g.connect(reverbSend); o.start(t); o.stop(t + dur);
}

export const SIGNALS: { h: number; what: "gateDrum" | "ghanti" | "hour1" | "noon" | "hour" }[] = [
  { h: 5.7, what: "gateDrum" }, { h: 5.85, what: "ghanti" }, { h: 9.0, what: "hour1" }, { h: 12.0, what: "noon" },
  { h: 15.0, what: "hour" }, { h: 18.0, what: "gateDrum" }, { h: 21.0, what: "hour" }, { h: 0.0, what: "hour" }, { h: 3.0, what: "hour" },
];
function play(what: string) {
  const t = ctx!.currentTime + 0.05;
  if (what === "gateDrum") for (let i = 0; i < 12; i++) drum(t + i * 0.42 + (i % 4 === 3 ? 0.3 : 0), 0.6);
  if (what === "ghanti") for (let i = 0; i < 4; i++) setTimeout(() => oneShot("bell.mp3", "signals", 0.7, undefined, 1.25), i * 1700);
  const strokes = (n: number, at: number) => { for (let i = 0; i < n; i++) drum(at + i * 0.9); return at + n * 0.9; };
  if (what === "hour1") { const a = strokes(4, t); conch(a + 0.3); conch(a + 2.9); strokes(1, a + 5.6); }
  if (what === "noon") { const a = strokes(4, t); conch(a + 0.3); strokes(2, a + 2.9); }
  if (what === "hour") { const a = strokes(4, t); conch(a + 0.3); strokes(1, a + 2.9); }
}

export async function replayBathingSignal() {
  startAudio();
  await load("bell.mp3");
  play("ghanti");
}

/** An authored impulse for the logic lesson. The partials decay at different rates. */
export function strikeTeachingPot() {
  startAudio();
  const c = ctx!;
  const start = c.currentTime + 0.03;
  for (const [hz, gain, decay] of [[418, 0.22, 0.6], [784, 0.1, 0.3], [1217, 0.06, 0.18]]) {
    const mode = c.createOscillator();
    const envelope = c.createGain();
    mode.frequency.value = hz;
    envelope.gain.setValueAtTime(0.0001, start);
    envelope.gain.exponentialRampToValueAtTime(gain, start + 0.004);
    envelope.gain.exponentialRampToValueAtTime(0.0001, start + decay);
    mode.connect(envelope).connect(bus.signals);
    mode.start(start);
    mode.stop(start + decay);
    mode.onended = () => { mode.disconnect(); envelope.disconnect(); };
  }
}

export interface AudioScene {
  inhabited: boolean; hour: number; day: number; rain: number; night: boolean; listener: { x: number; y: number; z: number; fx: number; fz: number };
  enclosed: number; // 0 open field … 1 inside a court/verandah (more reverb, less wind)
  chantAt: { x: number; y: number; z: number; level: number } | null; // the evening service / chanting nearby
  reciteAt: { x: number; y: number; z: number; level: number } | null; // morning Vinaya recitation nearby
  voices: number; groves: { x: number; y: number; z: number }[];
}
let lastHour = -1, nextBird = 0, nextCall = 0;
const ss = (x: number, a: number, b: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Called every frame. */
export function updateAudio(s: AudioScene) {
  if (!ctx || ctx.state !== "running") return;
  const now = ctx.currentTime;
  const L = ctx.listener;
  if (L.positionX) {
    L.positionX.value = s.listener.x; L.positionY.value = s.listener.y; L.positionZ.value = s.listener.z;
    L.forwardX.value = s.listener.fx; L.forwardY.value = 0; L.forwardZ.value = s.listener.fz;
    L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
  }
  const set = (k: string, v: number, tc = 1.5) => beds.get(k)?.gain.gain.setTargetAtTime(v, now, tc);
  const h = s.hour;
  const day = ss(h, 5.2, 6.5) * (1 - ss(h, 18.2, 19.4));
  const dawnChorus = Math.exp(-(((h - 6.3) / 0.9) ** 2)) + 0.6 * Math.exp(-(((h - 17.8) / 0.8) ** 2));
  const monsoon = s.day > 160 && s.day < 280;
  // music bed: the Sanskrit dhāraṇī, low under everything; lifts a little at dawn and dusk
  set("music", 0.32 + 0.18 * dawnChorus);
  // nature beds
  set("birds", (0.25 + 0.5 * dawnChorus) * day * (1 - s.rain * 0.8) * (1 - 0.5 * s.enclosed));
  set("myna", 0.12 * day * (1 - s.rain) * (1 - 0.6 * s.enclosed));
  set("crickets", (s.night ? 0.55 : 0.04) * (1 - 0.4 * s.enclosed) * (1 - s.rain * 0.5));
  set("night", s.night && (monsoon || s.rain > 0.1) ? 0.45 : 0);
  set("rain", s.rain * 0.9, 0.8);
  set("wind", (0.04 + s.rain * 0.06) * (1 - 0.7 * s.enclosed));
  // spot sources
  const place = (k: string, at: AudioScene["chantAt"], gain: number) => {
    const b = beds.get(k);
    if (!b) return;
    if (at && b.panner) { b.panner.positionX.value = at.x; b.panner.positionY.value = at.y; b.panner.positionZ.value = at.z; }
    b.gain.gain.setTargetAtTime(at ? gain * at.level : 0, now, 1.2);
  };
  place("chantCourt", s.chantAt, 1.1);
  place("recite", s.reciteAt, 0.8);
  // reverb opens up between walls
  reverbSend.gain.setTargetAtTime(0.08 + 0.4 * s.enclosed, now, 0.6);
  // one-shots: koel (spring and early summer, by day), peafowl at dawn and dusk from the groves, myna chatter
  if (now > nextBird && day > 0.3 && s.rain < 0.3) {
    const spring = s.day > 40 && s.day < 180;
    if (spring && Math.random() < 0.5) oneShot("koel.mp3", "nature", 0.5 * (1 - 0.5 * s.enclosed), s.groves[Math.floor(Math.random() * s.groves.length)]);
    nextBird = now + 9 + Math.random() * 18;
  }
  if (now > nextCall && dawnChorus > 0.3) {
    oneShot("peafowl.mp3", "nature", 0.6, s.groves[Math.floor(Math.random() * s.groves.length)]);
    nextCall = now + 25 + Math.random() * 40;
  }
  // time signals
  if (s.inhabited && lastHour >= 0) {
    const a = lastHour, b = h;
    const forward = b > a && b - a < 0.25, wrap = b < a && a - b > 23.75;
    for (const sg of SIGNALS) if ((forward && sg.h > a && sg.h <= b) || (wrap && (sg.h > a || sg.h <= b))) play(sg.what);
  }
  lastHour = h;
}
