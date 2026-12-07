import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { early } from "../preload";

/**
 * Detailed architectural pieces modelled in Blender (tools/blender/build_kit.py → public/kit/nalanda-kit.glb).
 * Each piece is a list of (surface kind, geometry) in the piece's own frame:
 * metres, base at y = 0, centred on x, façade pieces project from a wall at z = 0 toward +z.
 */
export type KitKind = "brick" | "stucco" | "timber" | "stone" | "tile" | "paint";
export type KitPiece = { kind: KitKind; geo: THREE.BufferGeometry }[];

// fetched by preload.ts while the main chunk was still downloading
const gltf = await new GLTFLoader().parseAsync(await early.kit, `${import.meta.env.BASE_URL}kit/`);
gltf.scene.updateMatrixWorld(true);

export const kit = new Map<string, KitPiece>();
gltf.scene.traverse((o) => {
  if (!(o as THREE.Mesh).isMesh) return;
  const mesh = o as THREE.Mesh;
  const piece = mesh.parent && mesh.parent !== gltf.scene ? mesh.parent.name : mesh.name;
  const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  let geo = mesh.geometry.clone().applyMatrix4(mesh.matrixWorld);
  geo = geo.index ? geo.toNonIndexed() : geo;
  for (const k of Object.keys(geo.attributes)) if (k !== "position" && k !== "normal") geo.deleteAttribute(k);
  const kind = (mats[0].name || "brick") as KitKind;
  (kit.get(piece) ?? kit.set(piece, []).get(piece)!).push({ kind, geo });
});

/** Piece length along x for the run pieces. */
export const RUN = 4;
