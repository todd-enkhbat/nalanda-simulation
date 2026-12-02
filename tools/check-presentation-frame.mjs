// Exercise the shipped rig and renderer. A valid HUD alone cannot establish a walkable frame.
import { execFileSync } from "node:child_process";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
import sharp from "sharp";

const entry = new URL("?visit=temple", process.argv[2] ?? "http://127.0.0.1:5298/");
const directory = await mkdtemp(join(tmpdir(), "nalanda-frame-"));
const browser = (...args) => execFileSync("agent-browser", ["--session", basename(directory), ...args], {encoding:"utf8", timeout:90000}).trim();
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
try {
  browser("open", entry.href);
  browser("set", "viewport", "960", "640");
  browser("wait", "--fn", "performance.getEntriesByName('nalanda-first-walkable').length && window.__live?.detailed.size > 0", "--timeout", "55000");
  const file = join(directory, "walk.png");
  for (let attempt = 0; ; attempt++) {
    await delay(450);
    browser("screenshot", file);
    // Exclude page controls. Sample both below the horizon (masonry and bodies)
    // and above it, so DOM text or a sky-only draw cannot pass the regression.
    const {data} = await sharp(file).extract({left:180,top:240,width:570,height:315}).removeAlpha().raw().toBuffer({resolveWithObject:true});
    let lit = 0, warm = 0;
    for (let i = 0; i < data.length; i += 3) {
      const [red, green, blue] = [data[i],data[i+1],data[i+2]];
      if (Math.max(red, green, blue) > 28) lit++;
      if (red > green * 1.09 && green > blue * 1.03 && red > 45) warm++;
    }
    const pixels = data.length / 3;
    if (lit / pixels > 0.65 && warm / pixels > 0.12) {
      console.log(`Walkable Temple 3 frame with detailed residents. ${(100 * lit / pixels).toFixed(1)}% lit, ${(100 * warm / pixels).toFixed(1)}% earth and brick colours.`);
      break;
    }
    if (attempt === 4) throw new Error(`The live canvas has no recognizable midday shrine view (${lit} lit, ${warm} warm pixels of ${pixels}).`);
  }
} finally {
  try { browser("close"); } finally { await rm(directory, {recursive:true, force:true}); }
}
