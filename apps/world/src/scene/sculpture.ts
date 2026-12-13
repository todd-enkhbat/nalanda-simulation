import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { early } from "../preload";

/**
 * Buddha images from museum 3D scans, released CC0 by the Cleveland Museum of Art (tools/blender/build_images.py):
 *  - seated:   1935.146 "Buddha Calling on Earth to Witness", Bihar, Tetravan (near Nālandā), Pāla period, 800s;
 *  - standing: 1966.30 "Standing Buddha", Kashmir, c. 900.
 * They stand in, by analogy, for the stucco and stone images recorded in Nālandā's niches: real Buddhist sculpture
 * of the region and period, not modelled shapes. Each is at unit height, base at y = 0, back at z = 0, facing +z.
 */
export type ImagePose = "seated" | "standing";
export type ImageFinish = "stucco" | "stone";

// fetched by preload.ts while the main chunk was still downloading
const gltf = await new GLTFLoader().parseAsync(await early.sculpture, `${import.meta.env.BASE_URL}sculpture/`);
const scans = new Map<string, THREE.Mesh>();
gltf.scene.traverse((o) => { if ((o as THREE.Mesh).isMesh) scans.set(o.name, o as THREE.Mesh); });

/** Geometry of an image (near or far level of detail), in its unit frame. */
export function imageGeometry(pose: ImagePose, lod: "near" | "far" = "near") {
  return (scans.get(`${pose}_${lod}`) ?? scans.get(`${pose}_near`))!.geometry;
}

/** What the images are, for the reading card and credits. */
export const IMAGE_SOURCES: Record<ImagePose, string> = {
  seated: "Buddha Calling on Earth to Witness, Tetravan (Bihar), Pāla period, 800s — Cleveland Museum of Art 1935.146 (CC0 scan)",
  standing: "Standing Buddha, Kashmir, c. 900 — Cleveland Museum of Art 1966.30 (CC0 scan)",
};

const mats = new Map<string, THREE.MeshStandardMaterial>();
/**
 * The scan's own carving (its normal map and shading), finished either as lime stucco over clay — as the images in
 * Nālandā's façade niches were — or as the dark grey stone of the scanned image itself.
 */
export function imageMaterial(pose: ImagePose, finish: ImageFinish) {
  const key = pose + finish;
  let m = mats.get(key);
  if (m) return m;
  const src = (scans.get(`${pose}_near`)!.material as THREE.MeshStandardMaterial);
  m = new THREE.MeshStandardMaterial({
    map: src.map, normalMap: src.normalMap, normalScale: new THREE.Vector2(1.3, 1.3),
    roughness: finish === "stucco" ? 0.96 : 0.55, metalness: 0,
    color: finish === "stucco" ? new THREE.Color("#b49673") : new THREE.Color(pose === "standing" ? "#a89a86" : "#ffffff"),
  });
  if (finish === "stucco") {
    // lime plaster: keep the scan's light and shade (carving, worn hollows) but not the stone's colour
    m.onBeforeCompile = (sh) => {
      sh.fragmentShader = sh.fragmentShader.replace("#include <map_fragment>", `
        vec3 scanC = texture2D(map, vMapUv).rgb;
        float lum = dot(scanC, vec3(0.3, 0.59, 0.11));
        diffuseColor.rgb *= clamp(0.5 + 1.6 * lum, 0.5, 1.05);
      `);
    };
    m.customProgramCacheKey = () => "image-stucco";
  }
  // Read the museum scan in grazing light. Small concavities collect
  // pigment while exposed ridges catch a slightly paler, smoother finish.
  const prepare=m.onBeforeCompile, tag=m.customProgramCacheKey();
  m.customProgramCacheKey=()=>tag+"-patina";
  m.onBeforeCompile=(sh,renderer)=>{
    prepare.call(m!,sh,renderer);
    sh.fragmentShader=sh.fragmentShader.replace("#include <normal_fragment_maps>",`#include <normal_fragment_maps>
      vec3 edgeX=dFdx(normal),edgeY=dFdy(normal);
      float groove=clamp(2.2*(dot(edgeX,edgeX)+dot(edgeY,edgeY)),0.,1.);
      float skyBounce=smoothstep(-.65,.72,inverseTransformDirection(normal,viewMatrix).y);
      diffuseColor.rgb*=mix(vec3(.64,.52,.43),vec3(1.13,1.07,.97),skyBounce)*(1.-.16*groove);
      roughnessFactor=clamp(roughnessFactor-.105*skyBounce+.1*groove,.36,1.);
    `);
  };
  mats.set(key, m);
  return m;
}
