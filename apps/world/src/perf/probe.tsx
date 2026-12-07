/**
 * Frame and boot measurement, switched on with `?perf` in the URL (works in production builds).
 *
 * Brackets every frame with a very early and a very late `useFrame` so the shadow pass, the sky
 * cube camera and the post-processing composer all fall inside the measured interval. GPU time
 * comes from EXT_disjoint_timer_query_webgl2 where the browser exposes it.
 *
 * `window.__perf` is the scripting surface used by `tools/perf.mjs`.
 */
import { useEffect, useMemo } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import type { Object3D, WebGLRenderer } from "three";
import { useStore } from "../store";
import { recall } from "../scene/FieldVisit";
import type { Viewpoint } from "../sim/visit";

export const perfEnabled = typeof location !== "undefined" && new URLSearchParams(location.search).has("perf");

type Sample = { t: number; ms: number; gpu: number | null; calls: number; triangles: number };
const SAMPLES = 1200;

/** Median-free percentile on a copy (small arrays only). */
function pct(values: number[], p: number) {
  if (!values.length) return null;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.floor((p / 100) * s.length))];
}
const round = (v: number | null, d = 2) => (v === null ? null : Math.round(v * 10 ** d) / 10 ** d);

/** Rotating pool of GPU timer queries; results arrive a few frames later. */
class GpuTimer {
  private gl: WebGL2RenderingContext;
  private ext: { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null;
  private pending: WebGLQuery[] = [];
  private active: WebGLQuery | null = null;
  last: number | null = null;
  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl;
    this.ext = gl.getExtension("EXT_disjoint_timer_query_webgl2");
  }
  get supported() { return !!this.ext; }
  begin() {
    if (!this.ext || this.active || this.pending.length > 4) return;
    const q = this.gl.createQuery();
    if (!q) return;
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, q);
    this.active = q;
  }
  end() {
    if (!this.ext || !this.active) return;
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT);
    this.pending.push(this.active);
    this.active = null;
  }
  /** Collect finished queries; returns the newest result in ms, or null. */
  poll(): number | null {
    if (!this.ext) return null;
    const gl = this.gl;
    const disjoint = gl.getParameter(this.ext.GPU_DISJOINT_EXT);
    let result: number | null = null;
    while (this.pending.length) {
      const q = this.pending[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const ns = gl.getQueryParameter(q, gl.QUERY_RESULT) as number;
      gl.deleteQuery(q);
      this.pending.shift();
      if (!disjoint) result = ns / 1e6;
    }
    if (result !== null) this.last = result;
    return result;
  }
}

const samples: Sample[] = [];
/** CPU time per named section (ms per frame), e.g. the people update; collected only with `?perf`. */
const sections = new Map<string, number[]>();
export function timeSection(name: string, ms: number) {
  let a = sections.get(name);
  if (!a) sections.set(name, (a = []));
  a.push(ms);
  if (a.length > SAMPLES) a.shift();
}
const longTasks: { start: number; duration: number }[] = [];
let renderer: WebGLRenderer | null = null;
let sceneRoot: Object3D | null = null;
let gpuSupported = false;

function summary(from = 0) {
  const s = samples.filter((x) => x.t >= from);
  const ms = s.map((x) => x.ms);
  const gpu = s.flatMap((x) => (x.gpu === null ? [] : [x.gpu]));
  const span = s.length > 1 ? (s[s.length - 1].t - s[0].t) / 1000 : 0;
  const canvas = renderer?.domElement;
  return {
    frames: s.length,
    fps: span > 0 ? round((s.length - 1) / span, 1) : null,
    meanMs: ms.length ? round(ms.reduce((a, b) => a + b, 0) / ms.length) : null,
    p50Ms: round(pct(ms, 50)),
    p95Ms: round(pct(ms, 95)),
    maxMs: round(ms.length ? Math.max(...ms) : null),
    over50ms: ms.filter((v) => v > 50).length,
    gpuMs: gpuSupported ? round(pct(gpu, 50)) : null,
    gpuP95Ms: gpuSupported ? round(pct(gpu, 95)) : null,
    calls: pct(s.map((x) => x.calls), 50),
    triangles: pct(s.map((x) => x.triangles), 50),
    longTasks: longTasks.filter((t) => t.start >= from).length,
    longTaskMs: round(longTasks.filter((t) => t.start >= from).reduce((a, t) => a + t.duration, 0), 0),
    buffer: canvas ? `${canvas.width}x${canvas.height}` : null,
    quality: useStore.getState().quality,
  };
}

function bootMarks() {
  const out: Record<string, number> = {};
  for (const e of performance.getEntriesByType("mark")) if (e.name.startsWith("nalanda-")) out[e.name] ??= Math.round(e.startTime);
  // durations of measured boot steps, suffixed "Ms"
  for (const e of performance.getEntriesByType("measure")) if (e.name.startsWith("nalanda-")) out[e.name + "Ms"] ??= Math.round(e.duration);
  return out;
}

function gpuName() {
  const gl = renderer?.getContext();
  if (!gl) return null;
  const dbg = gl.getExtension("WEBGL_debug_renderer_info");
  return dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : String(gl.getParameter(gl.RENDERER));
}

/** Scripting surface for tools/perf.mjs and the browser console. */
const api = {
  /** Collect frames for `seconds`, then summarise them. */
  measure(seconds = 10) {
    const from = performance.now();
    return new Promise((resolve) => setTimeout(() => resolve(summary(from)), seconds * 1000));
  },
  summary,
  /** Mean and p95 CPU ms of each timed section over its recent frames; `reset` clears them. */
  sections(reset = false) {
    const out: Record<string, { meanMs: number | null; p95Ms: number | null }> = {};
    for (const [k, a] of sections) out[k] = { meanMs: round(a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)), p95Ms: round(pct(a, 95)) };
    if (reset) sections.clear();
    return out;
  },
  boot: bootMarks,
  gpu: gpuName,
  /** Stand at a viewpoint (same shape as shared views). */
  view(v: Viewpoint) { recall(v); },
  set(state: Record<string, unknown>) { useStore.setState(state as never); },
  get gpuTimer() { return gpuSupported; },
  /** The live scene, for inspection from the console. */
  get scene() { return sceneRoot; },
  /** Show or hide every object whose userData has `key` (e.g. "people"), to price a layer by difference. */
  layer(key: string, visible: boolean) {
    let count = 0;
    sceneRoot?.traverse((o) => { if (o.userData?.[key]) { o.visible = visible; count++; } });
    return count;
  },
};
export type PerfApi = typeof api;

/** Mounted inside the Canvas only when `?perf` is present. */
export function PerfProbe() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => { sceneRoot = scene; }, [scene]);
  const timer = useMemo(() => new GpuTimer(gl.getContext() as WebGL2RenderingContext), [gl]);
  useEffect(() => {
    renderer = gl;
    gpuSupported = timer.supported;
    // Several renders happen per frame (shadow, sky cube, composer passes); count them all.
    gl.info.autoReset = false;
    (window as any).__perf = api;
    let observer: PerformanceObserver | null = null;
    try {
      observer = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) longTasks.push({ start: e.startTime, duration: e.duration });
        if (longTasks.length > 2000) longTasks.splice(0, longTasks.length - 2000);
      });
      observer.observe({ type: "longtask", buffered: true });
    } catch { /* long-task timing is Chromium-only */ }
    const box = document.createElement("div");
    box.className = "perf-overlay";
    box.setAttribute("aria-hidden", "true");
    Object.assign(box.style, {
      position: "fixed", left: "8px", bottom: "8px", zIndex: "50", pointerEvents: "none",
      font: "11px/1.35 ui-monospace, Menlo, monospace", color: "#f3e9d6", background: "rgb(24 17 12 / .78)",
      padding: "6px 8px", borderRadius: "6px", whiteSpace: "pre",
    });
    document.body.appendChild(box);
    const tick = setInterval(() => {
      const s = summary(performance.now() - 2000);
      box.textContent =
        `${s.fps ?? "–"} fps  p95 ${s.p95Ms ?? "–"} ms  >50ms ${s.over50ms}\n` +
        `gpu ${s.gpuMs ?? "n/a"} ms  calls ${s.calls ?? "–"}  tris ${s.triangles ? (s.triangles / 1e6).toFixed(2) + "M" : "–"}\n` +
        `${s.buffer} · ${s.quality} · long tasks ${s.longTasks}`;
    }, 500);
    return () => {
      clearInterval(tick);
      box.remove();
      observer?.disconnect();
      gl.info.autoReset = true;
    };
  }, [gl, timer]);

  // A GPU result belongs to an earlier frame; record each one once, on the frame it arrives.
  const frame = useMemo(() => ({ start: 0, gpu: null as number | null }), []);
  useFrame(() => {
    frame.start = performance.now();
    gl.info.reset();
    frame.gpu = timer.poll();
    timer.begin();
  }, -1000);
  useFrame(() => {
    timer.end();
    const now = performance.now();
    const prev = samples[samples.length - 1];
    samples.push({
      t: now,
      ms: prev ? now - prev.t : now - frame.start,
      gpu: frame.gpu,
      calls: gl.info.render.calls,
      triangles: gl.info.render.triangles,
    });
    if (samples.length > SAMPLES) samples.shift();
  }, 1000);
  return null;
}
