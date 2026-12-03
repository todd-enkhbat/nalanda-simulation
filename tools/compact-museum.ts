// Compact the two open-access Blender inspection copies, in place, after generating them.
import sharp from "sharp";
import {readFile,writeFile} from "node:fs/promises";
import {NodeIO} from "@gltf-transform/core";
import {ALL_EXTENSIONS, EXTMeshoptCompression} from "@gltf-transform/extensions";
import {textureCompress,quantize} from "@gltf-transform/functions";
import {MeshoptEncoder,MeshoptDecoder} from "meshoptimizer";
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready]);
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({"meshopt.encoder":MeshoptEncoder,"meshopt.decoder":MeshoptDecoder});
for(const accession of ["1971.167","1982.132"]){
  const path=new URL("../apps/world/public/sculpture/"+accession+".glb",import.meta.url);
  const doc=await io.readBinary(await readFile(path));
  await doc.transform(quantize(),textureCompress({encoder:sharp,targetFormat:"webp",resize:[640,640],quality:78}));
  doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({method:EXTMeshoptCompression.EncoderMethod.FILTER});
  await writeFile(path,await io.writeBinary(doc));
}
