import * as THREE from "three";
import { GROUND } from "./terrain";
import { photo, terrainSoil } from "./textures";

/** Grass and exposed soil share the landscape's scans, with patches drawn in world coordinates. */
export function burialSurface() {
  const turf = photo("ground", GROUND.n * GROUND.cell)!;
  const mat = new THREE.MeshStandardMaterial({
    map: turf.map, normalMap: turf.normal, roughnessMap: turf.rough, roughness: 1,
    normalScale: new THREE.Vector2(0.42, 0.42),
  });
  mat.onBeforeCompile = shader => {
    shader.uniforms.soil = { value: terrainSoil() };
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 reliefGround;")
      .replace("#include <uv_vertex>", `#include <uv_vertex>
        reliefGround = (modelMatrix * vec4(position, 1.0)).xz;
        vMapUv = vec2(reliefGround.x, -reliefGround.y) * 0.5;
        vNormalMapUv = vMapUv;
        vRoughnessMapUv = vMapUv;`);
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 reliefGround;
        uniform sampler2D soil;
        float reliefHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float reliefNoise(vec2 p) {
          vec2 i = floor(p), f = fract(p), t = f * f * (3.0 - 2.0 * f);
          return mix(mix(reliefHash(i), reliefHash(i + vec2(1,0)), t.x),
                     mix(reliefHash(i + vec2(0,1)), reliefHash(i + 1.0), t.x), t.y);
        }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        float patches = reliefNoise(reliefGround * 0.085) * 0.62
                      + reliefNoise(reliefGround * 0.24) * 0.27
                      + reliefNoise(reliefGround * 0.85) * 0.11;
        vec3 turf = diffuseColor.rgb * vec3(1.18, 1.10, 0.8);
        vec3 groundSoil = texture2D(soil, reliefGround / 2.2).rgb * vec3(1.5, 1.36, 1.16);
        diffuseColor.rgb = mix(turf, groundSoil, smoothstep(0.30, 0.72, patches));`);
  };
  return mat;
}
