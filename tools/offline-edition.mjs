// Fingerprint the finished edition, including locally served research and simulation assets.
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
const root = new URL("../apps/world/dist/", import.meta.url);
async function files(dir = "") {
  const entries = await readdir(new URL(dir, root), { withFileTypes: true });
  const children = await Promise.all(
    entries.map((e) =>
      e.isDirectory() ? files(dir + e.name + "/") : dir + e.name,
    ),
  );
  return children
    .flat()
    .filter(
      (name) =>
        !name.split("/").some((part) => part.startsWith(".")) &&
        !["edition-worker.js", "edition.json"].includes(name),
    )
    .sort();
}
const records = await files();
const hash = createHash("sha256");
hash.update(await readFile(new URL(import.meta.url)));
const checksums = {};
let bytes = 0;
for (const name of records) {
  const file = await readFile(new URL(name, root));
  const digest = createHash("sha256").update(file).digest();
  hash.update(name).update(digest);
  checksums[name] = digest.toString("hex");
  bytes += file.byteLength;
}
const revision = hash.digest("hex").slice(0, 16);
await writeFile(
  new URL("edition.json", root),
  JSON.stringify({ revision, bytes, files: records, checksums }),
);
await writeFile(
  new URL("edition-worker.js", root),
  `
const edition = ${JSON.stringify(revision)};
const base = new URL("./", self.location.href);
const cacheName = "nalanda:" + base.pathname + ":" + edition;
self.addEventListener("install", event => event.waitUntil((async () => {
  const manifestURL = new URL("edition.json", base);
  const manifestResponse = await fetch(manifestURL, {cache:"no-store"});
  const manifest = await manifestResponse.clone().json();
  if(manifest.revision !== edition) throw new Error("Edition changed during download");
  const cache = await caches.open(cacheName);
  try {
    // Limit concurrent transfers so the presentation remains responsive.
    for(let i=0; i<manifest.files.length; i+=6) {
      await Promise.all(manifest.files.slice(i,i+6).map(async path => {
        const url = new URL(path,base);
        const response = await fetch(url,{cache:"reload"});
        if(!response.ok) throw new Error("Missing edition asset: " + path);
        const digest = await crypto.subtle.digest("SHA-256", await response.clone().arrayBuffer());
        const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,"0")).join("");
        if(hex !== manifest.checksums[path]) throw new Error("Edition asset changed: " + path);
        await cache.put(url,response);
      }));
    }
    await cache.put(manifestURL, manifestResponse);
    await self.skipWaiting();
  } catch(e) { await caches.delete(cacheName); throw e; }
})()));
self.addEventListener("activate", event => event.waitUntil((async () => {
  for(const name of await caches.keys()) if(name.startsWith("nalanda:"+base.pathname+":") && name!==cacheName) await caches.delete(name);
  await self.clients.claim();
})()));
self.addEventListener("fetch", event => {
  const u=new URL(event.request.url);
  if(event.request.method!=="GET" || u.origin!==base.origin || !u.pathname.startsWith(base.pathname)) return;
  event.respondWith((async () => {
    const cache=await caches.open(cacheName);
    if(u.href === new URL("edition.json",base).href) {
      try { const current=await fetch(event.request); if(current.ok) return current; } catch {}
    }
    // The manifest fixes one checksum per same-origin URL. Module and font
    // requests can send Origin where the install fetch did not. Hosts that
    // send Vary: Origin would otherwise miss the verified copy while offline.
    const asset = await cache.match(event.request, {ignoreVary:true});
    if(asset) {
      // Native media controls request single byte ranges while seeking.
      const range=event.request.headers.get("range");
      const match=range && /^bytes=([0-9]*)-([0-9]*)$/.exec(range);
      if(!match || (!match[1] && !match[2]) || !u.pathname.endsWith(".mp4")) return asset;
      const movie=await asset.blob();
      const start=match[1] ? Number(match[1]) : Math.max(0,movie.size-Number(match[2]));
      const end=match[1] && match[2] ? Math.min(Number(match[2]),movie.size-1) : movie.size-1;
      if(start>end) return new Response(null,{status:416,headers:{"Content-Range":"bytes */"+movie.size}});
      return new Response(movie.slice(start,end+1),{status:206,headers:{
        "Accept-Ranges":"bytes", "Content-Type":"video/mp4",
        "Content-Length":String(end-start+1), "Content-Range":"bytes "+start+"-"+end+"/"+movie.size
      }});
    }
    if(event.request.mode==="navigate" && (u.pathname===base.pathname || u.pathname===base.pathname+"index.html")) {
      const document = await cache.match(new URL("index.html",base), {ignoreVary:true});
      if(document) return document;
    }
    return fetch(event.request);
  })());
});`,
);
console.log(
  "Offline edition",
  revision,
  "·",
  records.length,
  "files ·",
  (bytes / 1e6).toFixed(1),
  "MB",
);
