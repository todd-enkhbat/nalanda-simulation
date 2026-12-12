/** Add only the web rendition and its credits to the next site build. */
import { copyFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";

const delivery = resolve("assets/dist/film/delivery");
const dest = resolve("apps/world/public/film");
await mkdir(dest, { recursive: true });
await sharp(resolve(delivery, "Poster.jpg")).resize(1920).webp({ quality: 90 }).toFile(resolve(dest, "Poster.webp"));
for (const name of ["Evidence.json", "Credits.txt", "Nalanda-1080p.mp4"]) {
  await copyFile(resolve(delivery, name), resolve(dest, name));
}
console.log("Web film ready. Rebuild the site or restart the local server.");
