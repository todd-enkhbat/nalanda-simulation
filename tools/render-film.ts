/** Offline orchestration. The optional study:film step stages the web copy separately. */
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { cut, renderQueue } from "./film-cut";

const [mode, year] = process.argv.slice(2);
if (!["preview", "master"].includes(mode) || !/^\d+$/.test(year ?? "")) {
  throw new Error("Pass preview or master, followed by the year of the student walk.");
}
const preview = mode === "preview";
const dir = "tools/blender/film";
const root = resolve("assets/dist/film");
const { folder: dest, step, width } = cut(preview);
const cache = resolve(root, dest);
const blender = process.env.BLENDER ?? "blender";
function run(bin: string, ...args: string[]) {
  execFileSync(bin, args, { stdio: "inherit" });
}
const ts = (name: string, ...args: string[]) =>
  run(process.execPath, "--import", "tsx", "tools/" + name + ".ts", ...args);
const blend = (script: string, ...args: string[]) =>
  run(
    blender,
    "-b",
    "--factory-startup",
    "--python-exit-code",
    "1",
    "-P",
    dir + "/" + script + ".py",
    "--",
    ...args,
  );
for (const bin of [blender, "ffmpeg", "ffprobe", "hb-view"])
  execFileSync(bin, [bin.startsWith("ff") ? "-version" : "--version"]);
mkdirSync(cache, { recursive: true });
ts("export-film", year);

// Resume partial runs, but never silently splice two versions of a scene.
const hash = createHash("sha256");
const inputs = [
  ...["campus.glb", "film.json", "terrain.f32", "fields.f32"].map((s) => resolve(root, s)),
  ...readdirSync(dir)
    .filter((s) => (s.endsWith(".py") && !["sound.py", "panorama.py"].includes(s)) || s === "shots.json")
    .sort()
    .map((s) => resolve(dir, s)),
  "apps/world/src/scene/far-residents.json",
  "apps/world/src/scene/wrap.json",
  "apps/world/public/manuscripts/met-2001-445c-table.webp",
  "apps/world/public/people/people.glb",
  "apps/world/public/animals/kite.glb",
  ...readdirSync("apps/world/public/tex")
    .filter((s) => s.endsWith(".jpg"))
    .sort()
    .map((s) => "apps/world/public/tex/" + s),
];
for (const input of inputs) hash.update(readFileSync(input));
const signature = hash.digest("hex");
const stamp = resolve(cache, "inputs.sha256");
const files = new Set(readdirSync(cache));
const queue = renderQueue(preview, files, existsSync(stamp) ? readFileSync(stamp, "utf8") : undefined, signature);
writeFileSync(stamp, signature);
// A later export or preview must never relabel an existing master.
copyFileSync(resolve(root, "film.json"), resolve(cache, "film.json"));
// Return first so the costume can be checked while the other shots render.
for (const shot of queue.sort((a,b)=>Number(b.number===3)-Number(a.number===3))) {
  console.log("Rendering", shot.number, shot.name);
  blend(
    "render",
    String(shot.number),
    "--frames",
    "all",
    "--step",
    String(step),
    "--width",
    String(width),
    "--samples",
    preview ? "2" : String(shot.samples),
    "--dest",
    dest,
    preview ? "--cpu" : "--save",
  );
}
if (!preview) {
  const pano = resolve(root, "panorama.png");
  const camera = resolve(root, "shot-6.blend");
  const script = resolve(dir, "panorama.py");
  if (!existsSync(pano) || statSync(pano).mtimeMs < Math.max(statSync(camera).mtimeMs, statSync(script).mtimeMs)) {
    run(blender, "-b", "--factory-startup", camera, "--python-exit-code", "1", "-P", script);
  }
}
blend("sound");
ts("finish-film", ...(preview ? ["--preview"] : []));
