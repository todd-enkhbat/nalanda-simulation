// Optimize deployment copies only. The original texture plates and authored rig remain available for future builds.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { compressCharacter } from "./compare-character-glb";

const assets = new URL("../apps/world/dist/", import.meta.url);
const person = new URL("people/people.glb", assets);
const original = await readFile(person);
const candidate = await compressCharacter(original);
if (candidate.length < original.length) await writeFile(person, candidate);

const textures = new URL("tex/", assets);
const files = (await readdir(textures)).filter((name) => name.endsWith(".jpg"));
let before = 0, after = 0;
for (const name of files) {
  const path = fileURLToPath(new URL(name, textures));
  const source = await readFile(path);
  // Full resolution for surfaces inspected at arm's length. Normal maps keep complete chroma samples.
  const converted = await sharp(source).jpeg({
    quality: name.endsWith("_nor.jpg") ? 89 : 84,
    chromaSubsampling: name.endsWith("_nor.jpg") ? "4:4:4" : "4:2:0",
    mozjpeg: true,
  }).toBuffer();
  before += source.length;
  after += Math.min(source.length, converted.length);
  if (converted.length < source.length) await writeFile(path, converted);
}
console.log(`Delivery assets: people ${original.length} → ${Math.min(original.length, candidate.length)} bytes; textures ${before} → ${after} bytes.`);
