import * as THREE from "three";
import poses from "./far-residents.json";

/** The same decimated vertices in all four poses let a single instanced draw blend a stride. */
export function farResidents(capacity: number) {
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(poses.standing,3));
  geometry.setAttribute("fabric",new THREE.Float32BufferAttribute(poses.fabric,1));
  geometry.setAttribute("skinTone",new THREE.InstancedBufferAttribute(new Float32Array(capacity*3),3));
  geometry.setIndex(poses.index);
  geometry.computeVertexNormals();
  geometry.morphAttributes.position=[poses.seated,poses.strideA,poses.strideB].map(p=>new THREE.Float32BufferAttribute(p,3));
  const material=new THREE.MeshLambertMaterial({side:THREE.DoubleSide});
  material.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute float fabric; attribute vec3 skinTone;")
      .replace("#include <color_vertex>", `#include <color_vertex>
      vColor.rgb = fabric < 0.5 ? skinTone : instanceColor * (fabric > 1.5 ? 0.82 : 1.0);`);
  };
  const mesh=new THREE.InstancedMesh(geometry,material,capacity);
  // Allocate the GPU colour buffer before the material is first compiled.
  mesh.setColorAt(0,new THREE.Color());
  const pose=new THREE.Mesh(geometry,material);
  mesh.setMorphAt(0,pose);
  mesh.frustumCulled=false;
  mesh.receiveShadow=true;
  mesh.castShadow=true;
  mesh.count=0;
  return {mesh,pose};
}
