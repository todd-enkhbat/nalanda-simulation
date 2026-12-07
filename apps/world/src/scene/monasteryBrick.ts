import * as THREE from "three";
import { addGrime, addWeathering, brickSize, photo } from "./textures";

export const dressedFinishClaim = "claim:monastery-1.brick-finish.sastri-1942-epigraphy";

/** Monastery 1, Sastri p. 22. The report describes workmanship. Joint width,
 * bond, brick colour variation and the distribution of sparse plaster traces are modeled. */
export function dressedMonasteryBrick() {
  const brick = photo("brick")!;
  const clay = photo("floor")!;
  const size = brickSize();
  const mat = addWeathering(addGrime(new THREE.MeshStandardMaterial({
    color: brick.tint, map: brick.map, normalMap: clay.normal, normalScale: new THREE.Vector2(0.12, 0.12),
    roughnessMap: clay.rough, roughness: 1,
  }), 1 / 6), 0.7);
  const previous = mat.onBeforeCompile;
  const cacheKey = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => cacheKey + "|rubbed-brick";
  mat.onBeforeCompile = (shader, renderer) => {
    previous.call(mat, shader, renderer);
    shader.uniforms.unitMetres = { value: new THREE.Vector2(size.length, size.thickness) };
    shader.uniforms.brickTileMetres = { value: brick.size };
    shader.fragmentShader = shader.fragmentShader.replace("#include <common>", `#include <common>
      uniform vec2 unitMetres;
      uniform float brickTileMetres;
      // Sample eight interiors of actual fired units in the shared CC0 scan. Coordinates
      // refer to the top-left of a 600 × 600 reference image, before Three's vertical flip.
      const vec2 grainSites[8] = vec2[8](vec2(140.,94.), vec2(550.,12.), vec2(85.,170.), vec2(480.,210.),
                                         vec2(95.,414.), vec2(490.,374.), vec2(100.,530.), vec2(355.,570.));`)
    .replace("#include <map_fragment>", `
      vec2 metres = vMapUv * brickTileMetres;
      vec2 unit = metres / unitMetres;
      float row = floor(unit.y);
      unit.x += mod(row,2.0) * 0.5 + 0.12 * (wxH(vec2(row,7.1)) - 0.5);
      vec2 cell = floor(unit);
      float variation = wxH(cell);
      vec2 along = fract(unit);
      vec2 grainCentre = grainSites[int(min(7.,floor(variation * 8.)))];
      vec2 grainUV = (grainCentre + (along - 0.5) * vec2(44.,9.)) / 600.;
      grainUV.y = 1. - grainUV.y;
      vec2 texScale = vec2(44.,-9.) / (600. * unitMetres);
      vec3 fired = textureGrad(map, grainUV, dFdx(metres)*texScale, dFdy(metres)*texScale).rgb;
      vec3 face = mix(fired, vec3(0.21,0.067,0.034),0.37) * mix(0.82,1.16,variation);
      // Antialias the fine joint in metres. In distant views its coverage falls below one pixel.
      vec2 dist = min(along, 1.0-along) * unitMetres;
      vec2 footprint = max(fwidth(metres), vec2(0.0003));
      const float jointHalf = 0.0018;
      vec2 line = (1.0 - smoothstep(vec2(0.), vec2(jointHalf) + footprint * 0.5, dist))
                  * min(vec2(1.), 2.0 * jointHalf / footprint);
      vec3 seam = mix(face, vec3(0.15,0.071,0.040),0.65);
      vec3 surface = mix(face, seam, max(line.x,line.y));
      // Faint, irregular residue. The locations of surviving patches cannot be mapped to 680 CE.
      vec2 location = vec2(vWxPos.x+vWxPos.z*0.73, vWxPos.y+vWxPos.z*0.28);
      float residue = wxN(location*0.59)*0.50 + wxN(location*2.4)*0.29 + wxN(location*9.0)*0.21;
      float plaster = smoothstep(0.66,0.81,residue) * 0.39;
      diffuseColor.rgb *= mix(surface,vec3(0.37,0.25,0.16),plaster);
    `);
  };
  return mat;
}
