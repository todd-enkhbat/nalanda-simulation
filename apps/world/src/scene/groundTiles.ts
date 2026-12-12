import * as THREE from "three";
import { GROUND } from "./terrain";

/** Retain the rendered height field and its edge vertices when simplifying distant level patches. */
export function groundTiles(grid: THREE.PlaneGeometry, shafts = new Set<number>()) {
  const { n, cell, x0, z0 } = GROUND;
  const tileSize = 60, patch = 6;
  const positions = grid.getAttribute("position");
  const vertex = (x: number, z: number) => z * (n + 1) + x;
  const y = (x: number, z: number) => positions.getY(vertex(x,z));
  const tiles = [];
  for (let row = 0; row < n; row += tileSize) for (let col = 0; col < n; col += tileSize) {
    const holes: {cell:number;fine:number;distant:number}[] = [];
    const fine: number[] = [], distant: number[] = [];
    let minY = Infinity, maxY = -Infinity;
    for (let z = row; z < row + tileSize; z += patch) for (let x = col; x < col + tileSize; x += patch) {
      const start = fine.length;
      const base = y(x,z), dx = (y(x + patch,z) - base) / patch, dz = (y(x,z + patch) - base) / patch;
      let level = true;
      for (let j = 0; j <= patch; j++) for (let i = 0; i <= patch; i++) {
        const h = y(x + i,z + j);
        minY = Math.min(minY,h); maxY = Math.max(maxY,h);
        if (Math.abs(h - (base + dx * i + dz * j)) > 0.02) level = false;
        if (i === patch || j === patch) continue;
        const a = vertex(x+i,z+j), b = a + n + 1;
        if (shafts.has(a)) {
          level = false;
          holes.push({ cell:a, fine:fine.length, distant:distant.length+fine.length-start });
        }
        fine.push(a,b,a+1,b,b+1,a+1);
      }
      if (level) {
        // A centre fan keeps every boundary vertex so fine and simplified neighbours join exactly.
        const centre = vertex(x + patch / 2,z + patch / 2);
        for (let i = 0; i < patch; i++) {
          distant.push(centre, vertex(x,z+i), vertex(x,z+i+1));
          distant.push(centre, vertex(x+i,z+patch), vertex(x+i+1,z+patch));
          distant.push(centre, vertex(x+patch,z+i+1), vertex(x+patch,z+i));
          distant.push(centre, vertex(x+i+1,z), vertex(x+i,z));
        }
      } else {
        for (let k = start; k < fine.length; k++) distant.push(fine[k]);
      }
    }
    const bounds = new THREE.Box3(new THREE.Vector3(x0 + col * cell,minY,z0 + row * cell),
      new THREE.Vector3(x0 + (col + tileSize) * cell,maxY,z0 + (row + tileSize) * cell));
    const make = (indices: number[]) => {
      const g = new THREE.BufferGeometry();
      for (const [key, value] of Object.entries(grid.attributes)) g.setAttribute(key,value);
      g.setIndex(indices);
      g.boundingBox = bounds;
      g.boundingSphere = bounds.getBoundingSphere(new THREE.Sphere());
      return g;
    };
    const near = make(fine), far = make(distant);
    // Only the few cells masked by a well change with the historical phase.
    function excavate(active:Set<number>) {
      for (const hole of holes) {
        const a = hole.cell, b = a+n+1;
        const faces = active.has(a) ? [a,a,a,a,a,a] : [a,b,a+1,b,b+1,a+1];
        for(const [geo,k] of [[near,hole.fine],[far,hole.distant]] as const) {
          geo.index!.array.set(faces,k);
          geo.index!.needsUpdate=true;
        }
      }
    }
    tiles.push({ fine:near, distant:far, excavate, centre: bounds.getCenter(new THREE.Vector3()) });
  }
  return tiles;
}
