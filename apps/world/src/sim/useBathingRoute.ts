import type { Dating } from "../generate/chronology";
import { useEffect, useState } from "react";
import { meshHeight, insideFootprint, footprints } from "../scene/terrain";
import { stateAt, type Structure } from "../generate/structures";
import { buildPaths, type PathLine } from "./paths";
import { routeSurface, type Waypoint } from "./bathingRoute";

const baked = new WeakMap<PathLine, PathLine | null>();

/** Only the western tank route uses the pilot. The visible packed-earth path defines its walkable corridor. */
export function useBathingRoute(structures: Structure[], year: number, dating: Dating) {
  const trail = buildPaths(structures, year, dating).find((p) => p.kind === "tank");
  const [, setUpdated] = useState(0);
  useEffect(() => {
    if (!trail || baked.has(trail) || trail.pts.length < 2 || typeof Worker === "undefined") return;
    const standing = structures.filter((s) => stateAt(s, year, dating).state === "standing");
    if (!standing.length) return;
    const obstacles = footprints(standing, 0.35);
    const worker = new Worker(new URL("./bathingRoute.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = ({ data }: MessageEvent<Waypoint[] | null>) => {
      const clear = data && data.length >= 2 && data.every(([x, z], i) => {
        const [a, b] = data[Math.max(0, i - 1)];
        const n = Math.max(1, Math.ceil(Math.hypot(x - a, z - b) / 0.5));
        for (let k = 0; k <= n; k++) if (insideFootprint(obstacles, a + (x - a) * k / n, b + (z - b) * k / n)) return false;
        return true;
      });
      baked.set(trail, clear ? { ...trail, pts: data! } : null);
      performance.mark("nalanda-bathing-route", { detail: { year, accepted: !!clear, waypoints: data?.length ?? 0 } });
      if (import.meta.env.DEV) Object.assign(window, { __bathRoute: { year, accepted: !!clear, waypoints: data?.length ?? 0 } });
      setUpdated((n) => n + 1);
      worker.terminate();
    };
    worker.onerror = () => { baked.set(trail, null); worker.terminate(); };
    const surface = routeSurface(trail.pts, trail.w, meshHeight);
    worker.postMessage(surface, [surface.positions.buffer, surface.indices.buffer]);
    return () => worker.terminate();
  }, [structures, trail, year, dating]);
  return trail ? baked.get(trail) ?? undefined : undefined;
}
