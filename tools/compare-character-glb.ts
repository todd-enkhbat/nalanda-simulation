// Compare a compressed delivery candidate while preserving the authored rig and its runtime node, clip and material names.
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { NodeIO, type Document } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTMeshoptCompression } from "@gltf-transform/extensions";
import { resample } from "@gltf-transform/functions";
import { pathToFileURL } from "node:url";
import { MeshoptDecoder, MeshoptEncoder } from "meshoptimizer";

function rig(doc: Document) {
  const root = doc.getRoot();
  return {
    nodes: root.listNodes().map((n) => [n.getName(), n.listChildren().map((c) => c.getName()), n.getExtras()]),
    animations: root.listAnimations().map((a) => [a.getName(), a.listChannels().length]),
    materials: root.listMaterials().map((m) => m.getName()),
    skins: root.listSkins().map((s) => s.listJoints().map((j) => j.getName())),
  };
}
export async function compressCharacter(original: Uint8Array) {
  await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready]);
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
    "meshopt.decoder": MeshoptDecoder, "meshopt.encoder": MeshoptEncoder,
  });
  const doc = await io.readBinary(original);
  const before = JSON.stringify(rig(doc));
  await doc.transform(resample({ tolerance: 0, cleanup: false }));
  doc.createExtension(EXTMeshoptCompression).setRequired(true)
    .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
  const candidate = await io.writeBinary(doc);
  if (before !== JSON.stringify(rig(await io.readBinary(candidate)))) {
    throw new Error("Rig identity changed during compression");
  }
  return candidate;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [, , source, output] = process.argv;
  if (!source || !output || resolve(source) === resolve(output)) {
    throw new Error("Usage: node --import tsx tools/compare-character-glb.ts source.glb new-candidate.glb");
  }
  const original = await readFile(source);
  const candidate = await compressCharacter(original);
  await writeFile(output, candidate, { flag: "wx" });
  console.log(`Original ${original.length} bytes, candidate ${candidate.length} bytes; rig identity verified.`);
}
