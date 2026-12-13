import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import {
  handwork,
  sleepingMat,
  rolledCloth,
  lowStand,
  folioPacket,
  flowerDish,
  offeringBurner,
  dryingRobe,
  thrown,
  writtenLeaf,
} from "../generate/furnishings";
import type { Specimen } from "./rooms";

export const accessions = { tower: "1971.167", stupa: "1982.132", seated: "1935.146", standing: "1966.30" } as const;
export async function specimen(id: Specimen | string) {
  const root = new THREE.Group();
  const built = {
    mat: sleepingMat,
    roll: rolledCloth,
    desk: lowStand,
    jar: () => thrown("pot"),
    bowl: () => thrown("bowl"),
    cloth: dryingRobe,
    open: () => folioPacket(true),
    closed: () => folioPacket(false),
    flower: flowerDish,
    burner: offeringBurner,
  };
  const base = import.meta.env.BASE_URL;
  if (Object.hasOwn(built, id)) {
    const geo = built[id as keyof typeof built]();
    root.add(
      new THREE.Mesh(
        geo,
        id === "desk"
          ? handwork("wood")
          : ["cloth", "roll", "mat"].includes(id)
            ? handwork("fibre")
            : id === "jar" || id === "bowl"
              ? handwork("clay")
              : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.79 }),
      ),
    );
    if (id === "open") {
      const map = await new THREE.TextureLoader().loadAsync(base + "manuscripts/met-2001-445c-table.webp");
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      root.add(
        new THREE.Mesh(writtenLeaf(), new THREE.MeshStandardMaterial({ map, roughness: 0.9, side: THREE.DoubleSide })),
      );
    }
  } else {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const scan = id === "seated" || id === "standing";
    const name = scan
      ? import.meta.env.VITE_SCULPTURE_STUDY
        ? "study"
        : "images"
      : id === "tower" || id === "stupa"
        ? accessions[id]
        : id;
    const model = await loader.loadAsync(base + "sculpture/" + name + ".glb");
    if (scan) {
      const part = model.scene.getObjectByName(id + (name === "study" ? "_study" : "_near"));
      if (!part) throw new Error("Missing scan");
      // Keep unselected nodes in the graph for disposal, outside the fit calculation.
      model.scene.traverse((node) => {
        if (node instanceof THREE.Mesh && node !== part) node.visible = false;
      });
      const bounds = new THREE.Box3().setFromObject(part);
      model.scene.position.sub(bounds.getCenter(new THREE.Vector3()));
      root.add(model.scene);
      return root;
    }
    root.add(model.scene);
  }
  const bounds = new THREE.Box3().setFromObject(root);
  const scale = 1 / Math.max(...bounds.getSize(new THREE.Vector3()).toArray());
  for (const child of root.children) child.position.sub(bounds.getCenter(new THREE.Vector3()));
  root.scale.setScalar(scale);
  return root;
}
