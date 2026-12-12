/**
 * Writes the open dataset into the built site under /data/, so each file has a stable address to cite and download.
 * Run after the world app builds (npm run build). Uses the same functions as the in-app downloads.
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { Claim, Excerpt, Source } from "@nalanda/schema";
import { datasetFiles } from "../apps/world/src/sim/dataset";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = <T>(dir: string, schema: { parse: (x: unknown) => T }) =>
  readdirSync(join(root, "content", dir)).filter((n) => n.endsWith(".json"))
    .map((n) => schema.parse(JSON.parse(readFileSync(join(root, "content", dir, n), "utf8"))));
const ledger = JSON.parse(readFileSync(join(root, "docs", "corrections.json"), "utf8"));

const files = datasetFiles({
  claims: read("claims", Claim), excerpts: read("excerpts", Excerpt), sources: read("sources", Source),
  corrections: ledger.corrections, edition: ledger.edition,
});
const out = join(root, "apps", "world", "dist", "data");
mkdirSync(out, { recursive: true });
for (const [name, text] of Object.entries(files)) writeFileSync(join(out, name), text);
console.log(`dataset: wrote ${Object.keys(files).length} files to apps/world/dist/data/`);
