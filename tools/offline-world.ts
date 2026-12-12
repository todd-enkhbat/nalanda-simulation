/** Standalone CLI only. Serve the real scene modules and their local assets
 * through Vite without loading a browser or starting a listening server. */
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { createServer } from "vite";
import sharp from "sharp";

export async function offlineWorld() {
  const root = resolve("apps/world");
  const server = await createServer({
    configFile: false,
    root,
    server: { middlewareMode: true, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });

  // Only the kit, scans and Terrarium tiles are requested. Supply the browser's
  // small image decoding surface for the unmodified DEM and GLTF loaders.
  const getImage = async (blob: Blob) => ({
    data: await sharp(Buffer.from(await blob.arrayBuffer()))
      .ensureAlpha()
      .raw()
      .toBuffer(),
    width: 256,
    height: 256,
    close() {},
  });
  Object.assign(globalThis, {
    window: globalThis,
    self: globalThis,
    createImageBitmap: getImage,
    OffscreenCanvas: class {
      getContext() {
        let pixels: Awaited<ReturnType<typeof getImage>>;
        return {
          drawImage: (img: typeof pixels) => {
            pixels = img;
          },
          getImageData: () => pixels,
        };
      }
    },
  });
  const fetchURL = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    if (typeof url !== "string" || !/^\/(kit|sculpture|geo)\/[\w.-]+$/.test(url)) return fetchURL(url, init);
    return new Response(await readFile(root + "/public" + url));
  };

  return server;
}
