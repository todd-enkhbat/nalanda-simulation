import { useEffect, useMemo } from "react";
import * as THREE from "three";
import type { NicheImage } from "../generate/structures";
import { imageGeometry, imageMaterial } from "./sculpture";

/**
 * The Buddha images in a building's niches: museum scans (scene/sculpture.ts), instanced per kind of image and
 * finish, in full detail near by and simplified further off. Drawn in the building's own frame.
 */
export function NicheImages({ images, evidence }: { images: NicheImage[]; evidence?: THREE.Material }) {
  const lod = useMemo(() => {
    const near = new THREE.Group(), far = new THREE.Group();
    const groups = new Map<string, NicheImage[]>();
    for (const im of images) {
      const k = im.pose + "|" + im.finish;
      (groups.get(k) ?? groups.set(k, []).get(k)!).push(im);
    }
    for (const list of groups.values()) {
      const { pose, finish } = list[0];
      for (const [group, level] of [[near, "near"], [far, "far"]] as const) {
        const inst = new THREE.InstancedMesh(imageGeometry(pose, level), evidence ?? imageMaterial(pose, finish), list.length);
        inst.userData.feature=pose;
        list.forEach((im, i) => {
          inst.setMatrixAt(i, im.m);
          if(!evidence && finish==="stucco") {
            const [x,y,z]=im.m.elements.slice(12,15);
            const k=Math.sin(2*x+6.1*y+z*.97);
            inst.setColorAt(i,new THREE.Color(1+.08*k,.93+.09*k,.86+.08*k));
          }
        });
        inst.instanceMatrix.needsUpdate = true;
        inst.computeBoundingSphere();
        inst.castShadow = group === near;
        inst.receiveShadow = true;
        group.add(inst);
      }
    }
    const l = new THREE.LOD();
    l.addLevel(near, 0);
    l.addLevel(far, 45);
    l.addLevel(new THREE.Group(), 160);
    return l;
  }, [images, evidence]);
  useEffect(() => () => lod.traverse((o) => { if (o instanceof THREE.InstancedMesh) o.dispose(); }), [lod]);
  return images.length ? <primitive object={lod} /> : null;
}
