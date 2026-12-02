import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { meshHeight, WATER_Y, type Pond } from "./terrain";

function rushBlades() {
  const vertices: number[] = [], indices: number[] = [];
  for (let k = 0; k < 11; k++) {
    const a = k * 2.39996, h = 0.42 + 0.32 * (0.5 + 0.5 * Math.sin(k * 13.7));
    const dx = Math.cos(a), dz = Math.sin(a), spread = 0.15 + (k % 4) * 0.038;
    const base = vertices.length / 3;
    for (let row = 0; row < 4; row++) {
      const t = row / 3;
      const reach = 0.025 * (k % 3) + spread * t * t;
      const w = row === 3 ? 0 : 0.018 * (1 - t * 0.5);
      vertices.push(dx*reach-dz*w,h*t,dz*reach+dx*w,dx*reach+dz*w,h*t,dz*reach-dx*w);
      if (row) { const j = base + row * 2; indices.push(j-2,j-1,j,j,j-1,j+1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}
const blades = rushBlades();

/** Low emergent growth on the wet margin. Clumps and colours are habitat staging. */
export function BankPlants({ pond, entry }: { pond: Pond; entry: THREE.Vector2 }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const spots = useMemo(() => {
    let seed = 734909;
    const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
    const out: [number,number,number,number,number][] = [];
    for (let patch = 0; patch < 38; patch++) {
      const side = patch % 4, t = random() - 0.5;
      const cx = pond.x + (side < 2 ? (side ? 1 : -1) * (pond.w/2-1.5) : pond.w * t);
      const cz = pond.z + (side < 2 ? pond.d * t : (side === 2 ? -1 : 1) * (pond.d/2-1.5));
      for (let j = 0; j < 15; j++) {
        const x = cx + (random() - 0.5) * 5, z = cz + (random() - 0.5) * 5;
        const y = meshHeight(x,z);
        if (Math.hypot(x-entry.x,z-entry.y) < 10 || y < WATER_Y-0.28 || y > WATER_Y+0.36) continue;
        out.push([x,y-0.035,z,random()*Math.PI*2,0.65+random()*0.9]);
      }
    }
    return out;
  }, [pond, entry]);
  useLayoutEffect(() => {
    const matrix = new THREE.Matrix4(), scale = new THREE.Vector3(), colour = new THREE.Color();
    spots.forEach(([x,y,z,angle,size],i) => {
      matrix.makeRotationY(angle).scale(scale.setScalar(size)).setPosition(x,y,z);
      ref.current.setMatrixAt(i,matrix);
      ref.current.setColorAt(i,colour.setHSL(0.17+(i%4)*0.012,0.36,0.24+(i%7)*0.023));
    });
    ref.current.count=spots.length;
    ref.current.instanceMatrix.needsUpdate=true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate=true;
    ref.current.computeBoundingSphere();
  }, [spots]);
  return <instancedMesh name="wet-bank-plants" ref={ref} args={[blades,undefined,Math.max(1,spots.length)]} receiveShadow>
    <meshStandardMaterial side={THREE.DoubleSide} roughness={0.86}/>
  </instancedMesh>;
}
