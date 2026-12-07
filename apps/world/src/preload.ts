/**
 * Requests the boot-critical binary assets as early as possible.
 *
 * `boot.ts` imports this before it starts loading the main chunk, so the kit, the sculpture scans and the terrain tiles
 * download in parallel with the JavaScript instead of one after another once it has run. The modules that need them
 * (`generate/kit.ts`, `scene/sculpture.ts`, `scene/dem.ts`) await these promises in place of their own fetches.
 */
const base = import.meta.env.BASE_URL;

function request<T>(path: string, read: (r: Response) => Promise<T>): Promise<T> {
  const p = fetch(base + path).then((r) => {
    if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
    return read(r);
  });
  // Mark as handled now; the importing module still sees the rejection and falls back.
  p.catch(() => {});
  return p;
}
const bytes = (path: string) => request(path, (r) => r.arrayBuffer());
const image = (path: string) => request(path, (r) => r.blob());

export const KIT_URL = "kit/nalanda-kit.glb";
export const SCULPTURE_URL = "sculpture/images.glb";

/** Near terrain: z13 tiles x6039–6041, y3504–3505 (see scene/dem.ts). */
export const NEAR_TILES = { Z: 13, X0: 6039, Y0: 3504, NX: 3, NY: 2 } as const;
/** Far terrain: z11 tiles x1508–1511, y875–877. */
export const FAR_TILES = { Z: 11, X0: 1508, Y0: 875, NX: 4, NY: 3 } as const;

const tiles = (t: { X0: number; Y0: number; NX: number; NY: number }, name: (x: number, y: number) => string) =>
  Array.from({ length: t.NX * t.NY }, (_, k) => image(name(t.X0 + (k % t.NX), t.Y0 + Math.floor(k / t.NX))));

export const early = {
  kit: bytes(KIT_URL),
  sculpture: bytes(SCULPTURE_URL),
  /** Index k = j * NX + i. */
  nearTiles: tiles(NEAR_TILES, (x, y) => `geo/t_${x}_${y}.png`),
  farTiles: tiles(FAR_TILES, (x, y) => `geo/z11_${x}_${y}.png`),
};
