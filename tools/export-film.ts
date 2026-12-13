/** Offline only. Load the same scene modules and evidence as the Vite client. */
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import { offlineWorld } from "./offline-world";

const out = resolve(process.argv[3] ?? "assets/dist/film");
await mkdir(out, { recursive: true });
const server = await offlineWorld();

try {
  const scene = (await server.ssrLoadModule(resolve("tools/film-scene.ts"))) as typeof import("./film-scene");
  await scene.exportScene(out, Number(process.argv[2]));
} finally {
  await server.close();
}
