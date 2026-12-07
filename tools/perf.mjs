// Frame-time benchmark for the walk. Reproduces the docs/STACK.md table (three stops × three presets),
// then a scripted walk that counts hitches. Needs a running build (default: `npx vite preview --port 5199`
// in apps/world) and the `agent-browser` CLI.
//
//   node tools/perf.mjs [baseUrl] [--seconds 10] [--presets low,medium,high] [--walk 60] [--out file.json] [--headed]
//
// Headless numbers are indicative: compare runs on the same machine, not across machines.
import { execFileSync } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf("--" + name);
  return i >= 0 ? args[i + 1] : fallback;
};
const base = args.find((a) => /^https?:/.test(a)) ?? "http://127.0.0.1:5199/";
const seconds = Number(opt("seconds", 10));
const settle = Number(opt("settle", 4));
const walkSeconds = Number(opt("walk", 60));
const presets = opt("presets", "low,medium,high").split(",");
const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const out = opt("out", `docs/media/perf/run-${stamp}.json`);
const session = "nalanda-perf-" + process.pid;
const headed = args.includes("--headed") ? ["--headed"] : [];

const browser = (...a) =>
  execFileSync("agent-browser", ["--session", session, ...headed, ...a], { encoding: "utf8", timeout: 240000 }).trim();
const evaluate = (js) => JSON.parse(browser("eval", js) || "null");
const delay = (ms) => new Promise((r) => setTimeout(r, ms));
// Wait in Node and then summarise, so no single browser command is held open for the whole window.
const measure = async (secs) => {
  const from = evaluate("performance.now()");
  await delay(secs * 1000);
  return evaluate(`__perf.summary(${from})`);
};

// Camera stops from docs/STACK.md: 680 CE, February, 09:00. angles = [pitch, yaw] in radians.
const FEB = 46;
const STOPS = {
  Court: { eye: [48, 2.1, -39], angles: [0.03, 1.3] },
  Stair: { eye: [-74.55, 1.6, -49.05], angles: [0.077, 3.085] },
  Orchard: { eye: [-215.94779454325507, 3.330477184820673, -63.854838581290835], angles: [0, 1.25] },
};
const view = (stop) => ({ ...stop, year: 680, hour: 9, day: FEB, place: null });

const results = { url: base, when: new Date().toISOString(), seconds, settle, stops: [], walk: null };
try {
  const t0 = Date.now();
  browser("open", new URL("?perf&visit=temple", base).href);
  browser("set", "viewport", "1440", "900");
  browser("wait", "--fn", "window.__perf && performance.getEntriesByName('nalanda-first-walkable').length > 0", "--timeout", "120000");
  results.gpu = evaluate("__perf.gpu()");
  results.gpuTimer = evaluate("__perf.gpuTimer");
  results.boot = evaluate("__perf.boot()");
  results.bootWallMs = Date.now() - t0;
  console.log(`GPU: ${results.gpu} (timer queries: ${results.gpuTimer})`);
  console.log("Boot marks (ms from navigation):", results.boot);

  for (const [name, stop] of Object.entries(STOPS)) {
    for (const quality of presets) {
      evaluate(`__perf.set({quality:${JSON.stringify(quality)}}); __perf.view(${JSON.stringify(view(stop))}); true`);
      await delay(settle * 1000);
      const s = await measure(seconds);
      results.stops.push({ stop: name, preset: quality, ...s });
      console.log(`${name.padEnd(8)} ${quality.padEnd(7)} ${String(s.fps).padStart(5)} fps  mean ${s.meanMs} ms  p95 ${s.p95Ms} ms  gpu ${s.gpuMs ?? "n/a"} ms  calls ${s.calls}  tris ${s.triangles}  ${s.buffer}`);
    }
  }

  if (walkSeconds > 0) {
    // Walk forward from the court stop at the default preset and count hitches.
    evaluate(`__perf.set({quality:${JSON.stringify(presets[0])}}); __perf.view(${JSON.stringify(view(STOPS.Court))}); true`);
    await delay(settle * 1000);
    evaluate(`(() => {
      const go = (f, s) => window.dispatchEvent(new CustomEvent("nalanda:walk", { detail: { forward: f, side: s } }));
      go(1, 0);
      setTimeout(() => go(0, 1), ${Math.round(walkSeconds * 400)});
      setTimeout(() => go(1, 0), ${Math.round(walkSeconds * 600)});
      setTimeout(() => go(0, 0), ${walkSeconds * 1000});
      return true;
    })()`);
    results.walk = { preset: presets[0], ...(await measure(walkSeconds)) };
    const w = results.walk;
    console.log(`Walk ${walkSeconds}s (${w.preset}): ${w.fps} fps, p95 ${w.p95Ms} ms, max ${w.maxMs} ms, frames >50 ms: ${w.over50ms}, long tasks: ${w.longTasks} (${w.longTaskMs} ms)`);
  }
} finally {
  try { browser("close"); } catch { /* already closed */ }
  // Save whatever was measured, even if a later step failed.
  await mkdir(dirname(out), { recursive: true });
  await writeFile(out, JSON.stringify(results, null, 2) + "\n");
}

console.log(`\n| Stop | Preset | FPS | Mean frame (ms) | p95 frame (ms) | GPU (ms) | Draw calls | Triangles | Drawing buffer (px) |`);
console.log(`|---|---|---:|---:|---:|---:|---:|---:|---|`);
for (const r of results.stops)
  console.log(`| ${r.stop} | ${r.preset} | ${r.fps} | ${r.meanMs} | ${r.p95Ms} | ${r.gpuMs ?? "n/a"} | ${r.calls} | ${r.triangles} | ${r.buffer} |`);
console.log(`\nSaved ${out}`);
