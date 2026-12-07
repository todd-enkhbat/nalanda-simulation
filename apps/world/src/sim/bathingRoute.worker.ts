import { bakeBathPath } from "./recastBath";
import type { WalkingSurface } from "./bathingRoute";

self.onmessage = async ({ data }: MessageEvent<WalkingSurface>) => {
  try { self.postMessage(await bakeBathPath(data)); }
  catch { self.postMessage(null); }
};
