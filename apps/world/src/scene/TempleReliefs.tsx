import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { devotionalPanel, distantSculpture, type PanelPose, type TemplePanels } from "../generate/templeFabric";
import { addGrime, addWeathering, photo } from "./textures";
import type { Kind } from "../generate/structures";

/** Mud-set brickwork and stucco over clay recorded at Site 3. Colour, mortar tone, relief
 * contours and the extent of exposed brick are artistic interpretations of those materials. */
export function templeSurfaces(base: Map<Kind,THREE.MeshStandardMaterial>) {
  const result=new Map(base);
  const brick=photo("brick")!, plaster=photo("stucco")!;
  const masonry=addWeathering(addGrime(new THREE.MeshStandardMaterial({
    map:brick.map,normalMap:brick.normal,normalScale:new THREE.Vector2(.30,.30),roughnessMap:brick.rough,roughness:1,
  }),1/6),.72);
  const prev=masonry.onBeforeCompile, key=masonry.customProgramCacheKey();
  masonry.customProgramCacheKey=()=>key+"|temple-fired-clay";
  masonry.onBeforeCompile=(sh,r)=>{
    prev.call(masonry,sh,r);
    sh.fragmentShader=sh.fragmentShader.replace("#include <map_fragment>",`
      vec3 scan=texture2D(map,vMapUv).rgb;
      float brightness=dot(scan,vec3(.30,.55,.15));
      float joint=smoothstep(.02,.18,brightness)*smoothstep(-.05,.14,scan.g-scan.r*.63);
      vec3 fired=scan*vec3(1.37,.98,.78)+vec3(.019,.007,.004);
      diffuseColor.rgb*=mix(fired,vec3(.125,.065,.041)*(.78+.65*brightness),joint*.84);
    `);
  };
  result.set("brick",masonry);
  const finish = (color: THREE.Color, grain: number) => {
    const m=new THREE.MeshStandardMaterial({color,map:plaster.map,normalMap:plaster.normal,
      normalScale:new THREE.Vector2(.095,.095),roughness:.94});
    m.customProgramCacheKey=()=>"temple-plaster-grain-"+grain;
    m.onBeforeCompile=sh=>{
      sh.fragmentShader=sh.fragmentShader.replace("#include <map_fragment>",`
       vec3 clayScan=texture2D(map,vMapUv).rgb;
       diffuseColor.rgb*=mix(1.,.65+dot(clayScan,vec3(.3,.59,.11)),${grain.toFixed(2)});
      `);
    };
    return m;
  };
  const stucco=finish(new THREE.Color("#bb9272"),.64);
  result.set("stucco",stucco);
  result.set("earth",finish(new THREE.Color("#80533e"),.66));
  return result;
}

/** The backed figure panels are shallow relief on the parent solid. Reuse their geometry and
 * static placements, keeping the solid wall as the body collider for all of them. */
export function TempleReliefs({panels,materials,evidence}:{
  panels:TemplePanels; materials:Map<Kind,THREE.MeshStandardMaterial>; evidence?:THREE.MeshStandardMaterial
}) {
  const batch=useMemo(()=>{
    const near=new THREE.Group(), distant=new THREE.Group();
    const original=materials.get("stucco")!, shaded=original.clone();
    shaded.onBeforeCompile=original.onBeforeCompile; shaded.customProgramCacheKey=original.customProgramCacheKey;
    shaded.vertexColors=true;
    for(const pose of Object.keys(panels) as PanelPose[]) {
      const panel=devotionalPanel(pose), transforms=panels[pose];
      for(const [kind,geometry] of [["earth",panel.clay],["brick",panel.frame],["stucco",panel.sculpture]] as const) {
        const surface=evidence??(kind==="stucco"?shaded:materials.get(kind)!);
        for(const group of [near,distant]) {
          const geo=group===distant&&kind==="stucco"?distantSculpture(pose):geometry;
          const instances=new THREE.InstancedMesh(geo,surface,transforms.length);
          transforms.forEach((m,i)=>instances.setMatrixAt(i,m));
          instances.instanceMatrix.needsUpdate=true; instances.computeBoundingSphere();
          instances.castShadow=group===near; instances.receiveShadow=true;
          group.add(instances);
        }
      }
    }
    const lod=new THREE.LOD();
    lod.addLevel(near,0); lod.addLevel(distant,31,0.12); lod.addLevel(new THREE.Group(),105,0.12);
    return {lod,shaded};
  },[panels,materials,evidence]);
  useEffect(()=>()=>{batch.lod.traverse(o=>{if(o instanceof THREE.InstancedMesh)o.dispose();});batch.shaded.dispose();},[batch]);

  return <primitive object={batch.lod}/>;
}
