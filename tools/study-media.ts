import { rooms } from "../apps/world/src/study/rooms";
/** Rebuild the optional, attributed comparative image index with --discover.
 * Without that flag verify the pinned bytes and make local offline WebPs.
 * Never promote catalogue titles to historical claims. */
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";
import type { StudyImage } from "../apps/world/src/study/media";

const index = "apps/world/src/study/collection.json";
const out = "apps/world/public/study-cache";
const headers = { "user-agent": "WalkNalanda/1.0 (https://github.com/todd-enkhbat/nalanda-simulation)" };
const quotas = { Site: 100, Sculpture: 60, Manuscripts: 40, Robes: 35, Materials: 65 };
type Subject = keyof typeof quotas;
const seen = new Set<string>();
const rows: StudyImage[] = [];
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
async function get(url: string) {
  for (let i = 0; i < 3; i++) {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (!r) {
      await wait(1800);
      continue;
    }
    if (r.ok) return r;
    if (![429, 502, 503].includes(r.status)) throw Error(r.status + " " + url);
    await wait(Math.max(2 ** (i + 1), Number(r.headers.get("retry-after")) || 0) * 1000);
  }
  throw Error("Retry later " + url);
}
const clear = (s: string) =>
  s
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .replaceAll("&amp;", "&")
    .trim();
const hash = (b: Buffer) => createHash("sha256").update(b).digest("hex");
async function add(row: StudyImage, discover: boolean) {
  const count = rows.filter((r) => r.group === row.group).length;
  if (seen.has(row.id) || count >= quotas[row.group]) return;
  const url = new URL(row.image);
  if (
    url.protocol !== "https:" ||
    !["thumb.wikimedia.org", "upload.wikimedia.org", "openaccess-cdn.clevelandart.org"].includes(url.hostname)
  )
    throw Error("Unapproved host " + url.host);
  if (!/^(commons-\d+|cma-\d+)$/.test(row.id)) throw Error("Unexpected id");
  const path = out + "/" + row.id + ".webp";
  try {
    const b = await readFile(path);
    if (!discover && hash(b) === row.digest) {
      seen.add(row.id);
      rows.push(row);
      return;
    }
  } catch {
    /* cache miss */
  }
  const data = Buffer.from(await (await get(row.image)).arrayBuffer());
  if (!discover && row.original !== hash(data)) throw Error("Upstream changed " + row.page);
  const b = await sharp(data, { limitInputPixels: 40_000_000 })
    .rotate()
    .resize({ width: 960, height: 960, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 83 })
    .toBuffer();
  const digest = hash(b);
  if (seen.has(digest)) return;
  if (!discover && row.digest !== digest) throw Error("Check derivative " + row.page);
  await writeFile(path, b);
  rows.push({ ...row, original: hash(data), digest });
  seen.add(digest);
  seen.add(row.id);
  if (discover && rows.length % 10 === 0) {
    console.log(row.group, count + 1, rows.length);
    await writeFile("assets/dist/study-progress.json", JSON.stringify(rows));
  }
  await wait(380);
}
async function commons(group: Subject, category: string, limit: number, files?: string[]) {
  if (rows.filter((r) => r.group === group).length >= quotas[group]) return;
  const query = {
    action: "query",
    format: "json",
    prop: "imageinfo",
    iiprop: "url|extmetadata",
    iiurlwidth: "960",
    iiextmetadatafilter: "Artist|LicenseShortName|LicenseUrl|Attribution|Credit",
    ...(files
      ? { titles: files.map((f) => "File:" + f).join("|") }
      : { generator: "categorymembers", gcmtitle: "Category:" + category, gcmtype: "file", gcmlimit: "50" }),
  };
  const data = await (await get("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams(query))).json();
  let n = 0;
  for (const page of Object.values(data.query?.pages ?? {}) as any[]) {
    if (n >= limit || rows.filter((r) => r.group === group).length >= quotas[group]) break;
    const info = page.imageinfo?.[0],
      meta = info?.extmetadata;
    if (!info?.thumburl || !meta || !/\.(jpe?g|png|webp)$/i.test(page.title)) continue;
    const license = meta.LicenseShortName?.value ?? "",
      author = clear(meta.Attribution?.value || meta.Artist?.value || "");
    const rights = meta.LicenseUrl?.value?.replace(/^http:/, "https:");
    if (
      !/^(CC BY(-SA)? [234]\.\d|CC0)$/.test(license) ||
      !rights?.startsWith("https://creativecommons.org/") ||
      !author ||
      author.length > 180
    )
      continue;
    const before = rows.length;
    try {
      await add(
        {
          id: "commons-" + page.pageid,
          group,
          title: page.title.slice(5).replace(/\.[^.]+$/, ""),
          author,
          license,
          rights,
          page: info.descriptionurl.split("?")[0],
          image: info.thumburl.split("?")[0],
        },
        true,
      );
    } catch (e) {
      console.warn(String(e));
    }
    n += rows.length - before;
  }
  console.log(category, n);
}
async function museum(group: Subject, term: string, limit: number) {
  const response = await get(
    "https://openaccess-api.clevelandart.org/api/artworks/?" +
      new URLSearchParams({
        q: term,
        cc0: "1",
        limit: "60",
        fields: "id,title,images,share_license_status,accession_number,sketchfab_id,culture,technique",
      }),
  );
  const works = (await response.json()).data.filter((o: any) => o.share_license_status === "CC0" && o.images?.web?.url);
  const rank = (o: any) =>
    Number(/India|Himalaya|Nepal|Tibet|Sri Lanka|Pakistan|Bangladesh/i.test(o.culture?.join(" "))) * 2 +
    Number(!!o.sketchfab_id) * 4;
  works.sort((a: any, b: any) => rank(b) - rank(a));
  let n = 0;
  for (const o of works) {
    if (n >= limit || rows.filter((r) => r.group === group).length >= quotas[group]) break;
    if (
      group === "Manuscripts" &&
      !/palm leaf|palm-leaf|manuscript|folio|prajnaparamita/i.test(o.title + " " + o.technique)
    )
      continue;
    const before = rows.length;
    try {
      await add(
        {
          id: "cma-" + o.id,
          group,
          title: o.title,
          author: "Cleveland Museum of Art · " + o.accession_number,
          license: "CC0",
          rights: "https://creativecommons.org/publicdomain/zero/1.0/",
          page: "https://www.clevelandart.org/art/" + o.accession_number,
          image: o.images.web.url,
          ...(/^[0-9a-f]{32}$/.test(o.sketchfab_id) ? { scan: "https://sketchfab.com/models/" + o.sketchfab_id } : {}),
        },
        true,
      );
    } catch (e) {
      console.warn(String(e));
    }
    n += rows.length - before;
  }
  console.log(term, n);
}

await mkdir(out, { recursive: true });
await mkdir("assets/dist", { recursive: true });
if (process.argv.includes("--discover")) {
  if (process.argv.includes("--resume")) {
    for (const row of JSON.parse(await readFile("assets/dist/study-progress.json", "utf8"))) {
      rows.push(row);
      seen.add(row.digest);
      seen.add(row.id);
    }
  }
  await commons("Robes", "Selected drapery", 3, [
    "Monkswalking_in_Ruwanweliseya_Dagoba.jpg",
    "Luang_Prabang_Monks_Alm_Dawn_01.jpg",
    "Buddhist_monks_sitting_besides_Mahabodhi_temple_at_Bodhgaya_in_Bihar_01.jpg",
  ]);
  await commons("Site", "Selected details", 2, [
    "Ancient_well_inside_the_Nalanda_Mahavihara.jpg",
    "Temple_3_-_Sariputta_Stupa_-_Stucco_Works_-_Nalanda_Mahavihara_(11).jpg",
  ]);
  for (const cat of [
    "Classrooms of Nalanda Mahavihara",
    "Monasteries of Nalanda Mahavihara",
    "Temples of Nalanda Mahavihara",
    "Nalanda Mahavihara (Photographs by Sumit Surai)",
    "Nalanda Mahavihara",
    "Nalanda University ruins",
    "Nalanda Mahavihara, Bihar",
  ])
    await commons("Site", cat, cat.startsWith("Nalanda") ? 48 : 24);
  for (const cat of [
    "Buddhist monks of Sri Lanka",
    "Buddhist monks of India",
    "Buddhist monks in Thailand",
    "Buddhist monks in Myanmar",
    "Buddhist monks in Laos",
    "Buddhist monks in Sri Lanka",
    "Buddhist monks of Thailand",
    "Buddhist monks of Myanmar",
    "Buddhist monks of Laos",
    "Buddhist monks of Cambodia",
  ])
    await commons("Robes", cat, 15);
  for (const term of ["Buddha", "Bodhisattva", "Buddhist sculpture"]) await museum("Sculpture", term, 32);
  for (const term of ["palm leaf", "Prajnaparamita", "Indian manuscript"]) await museum("Manuscripts", term, 40);
  for (const cat of [
    "Lotus flowers",
    "Mangifera indica",
    "Earthenware in India",
    "Bricks in India",
    "Water wells in India",
    "Ficus religiosa",
    "Nelumbo nucifera",
  ])
    await commons("Materials", cat, 13);
  for (const term of ["Indian bowl", "water vessel", "terracotta"]) await museum("Materials", term, 25);
  for (const row of Object.values(rooms)) {
    for (const id of row.plates) if (!seen.has(id)) throw Error("Missing study plate " + id);
  }
  for (const [group, total] of Object.entries(quotas)) {
    if (rows.filter((r) => r.group === group).length !== total) throw Error("Incomplete image set for " + group);
  }
  await writeFile(index, "[\n" + rows.map((r) => JSON.stringify(r)).join(",\n") + "\n]\n");
} else {
  for (const row of JSON.parse(await readFile(index, "utf8"))) await add(row, false);
}
for (const key of Object.keys(quotas)) console.log(key, rows.filter((r) => r.group === key).length);
console.log("3D", rows.filter((r) => r.scan).length);
