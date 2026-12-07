import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { db } from "../content";
import { meshHeight } from "../scene/terrain";
import { toWorld } from "./placement";
import { folioStand, standFeet } from "./folioStand";
import { buildMonastery, buildTemple3, overhangs } from "./structures";
import { chaitya, cookingPot, galleryBearing, hearthSize, potOffsets } from "./construction";

// Exercise the shipping kit and wall generator with the same front-face ray hits used for walking.
vi.mock("three/examples/jsm/loaders/GLTFLoader.js", async (original) => {
  const real = await original<typeof import("three/examples/jsm/loaders/GLTFLoader.js")>();
  class LocalKit extends real.GLTFLoader {
    async loadAsync() {
      const [kitAsset] = Object.values(import.meta.glob<string>("../../public/kit/nalanda-kit.glb", {
        query: "?inline&url", eager: true, import: "default",
      }));
      const glb = await (await fetch(kitAsset)).arrayBuffer();
      return this.parseAsync(glb, "");
    }
  }
  return { GLTFLoader: LocalKit };
});

const building = buildMonastery("place:monastery-1");
const p = building.plan;
const surface = new THREE.MeshBasicMaterial();
const parts = building.standing.map(part => ({kind: part.kind, mesh: new THREE.Mesh(part.geo, surface)}));
function hit(kind: string, origin: [number, number, number], direction: [number, number, number]) {
  const ray = new THREE.Raycaster(new THREE.Vector3(...origin), new THREE.Vector3(...direction));
  const matches = parts.filter(part => part.kind === kind).map(part => part.mesh);
  return ray.intersectObjects(matches, false)[0];
}

it("the near masonry face stops the walker, and the top of the shrine plinth is a floor", () => {
  for (const sign of [-1,1]) {
    const side = hit("brick", [chaitya.x + sign * 5.1, p.COURT + 1.4, 0], [-sign,0,0]);
    expect(side.distance).toBeLessThan(0.31);
    expect(side.face!.normal.x * sign).toBeGreaterThan(0.98);
  }
  const top = hit("brick", [5, p.COURT + 2, 2], [0,-1,0]);
  expect(top.point.y).toBeCloseTo(p.COURT + chaitya.height, 5);
  expect(top.face!.normal.y).toBeCloseTo(1, 6);
});

it("the cooking vessels have a flat foot on each rendered hearth south of the shrine", () => {
  expect(p.hearths).toHaveLength(2);
  const pot = cookingPot();
  pot.computeBoundingBox();
  expect(pot.boundingBox!.min.y).toBe(0);
  const foot = new THREE.Raycaster(new THREE.Vector3(0.07,-0.08,0), new THREE.Vector3(0,1,0));
  expect(foot.intersectObject(new THREE.Mesh(pot, surface))[0].distance).toBeCloseTo(0.08);
  for (const hearth of p.hearths) {
    expect(hearth.z - hearthSize.depth / 2).toBeGreaterThan(chaitya.depth / 2);
    expect(hearth.z + hearthSize.depth / 2).toBeLessThan(p.court.z);
    for (const dx of potOffsets) {
      const support = hit("earth", [hearth.x + dx + 0.09, hearth.top + 0.1, hearth.z], [0,-1,0]);
      expect(support.point.y).toBeCloseTo(hearth.top, 5);
    }
  }
});

it("the north chambers have a visible soffit and masonry springing from both walls", () => {
  const z = -p.court.z + 2.35, spring = p.COURT + 2.2;
  const soffit = hit("brick", [-6, spring + 0.01, z], [0,1,0]);
  expect(soffit.point.y).toBeCloseTo(spring + 1.5, 5);
  const crown = hit("brick", [-6, spring + 2.5, z], [0,-1,0]);
  expect(crown.point.y).toBeCloseTo(spring + 2.2, 5);
  const back = hit("brick", [-6, spring + 0.9, z + 1.8], [0,0,-1]);
  expect(back.point.z).toBeCloseTo(z - 3.9 / 2 + 0.55, 5);
  const eave = hit("tile", [-6, p.floors[1] + 0.4, -p.court.z + 1], [0,-1,0]);
  expect(eave).toBeUndefined();
  for (const x of [-7.85,-4.15]) {
    expect(hit("brick", [x, spring + 0.02, z], [0,-1,0]).point.y).toBeCloseTo(spring, 5);
    expect(hit("brick", [x, spring - 0.02, z], [0,1,0]).point.y).toBeCloseTo(spring, 5);
  }
});

it("paving continues across the full thickness of the east and west gate walls", () => {
  for (const sign of [-1,1]) for (const inset of [0.05,1.5,3.25]) {
    expect(hit("floor", [sign * (p.hx - inset), p.L0 + 0.2, 0], [0,-1,0]).point.y).toBeCloseTo(p.L0, 5);
  }
});

it("the shrine's inner corbel courses terminate on the sanctum walls", () => {
  const { standing, plan } = buildMonastery("place:monastery-6");
  const boxes = standing.filter(part => part.kind === "brick").map(({geo}) => {
    geo.computeBoundingBox();
    return geo.boundingBox!;
  });
  const wall = boxes.find(b => b.min.x > plan.hx && b.min.y < 0.01 &&
    b.max.y > 7 && b.min.z > 2 && b.max.x - b.min.x > 5)!;
  const courses = boxes.filter(b => b.min.z <= wall.max.z && b.max.z > wall.max.z && b.max.x - b.min.x > 5 &&
    b.min.y > 3.5 && b.max.y < 4.7 && b.max.y - b.min.y < 0.22);
  expect(courses).toHaveLength(5);
  for (const b of courses) {
    expect(b.min.x).toBeCloseTo(wall.min.x, 4);
    expect(b.max.x).toBeCloseTo(wall.max.x, 4);
    expect(wall.max.z - b.min.z).toBeGreaterThan(0.5);
  }
});

it("the support audit distinguishes a seated cap from a disconnected brick", () => {
  const block = (y: number, x = 0) => ({
    kind: "brick" as const, certainty: "conjecture" as const,
    geo: new THREE.BoxGeometry(1, 1, 1).translate(x, y, 0),
  });
  const parts = [block(0.5), block(1.5), block(1.9, 3)];
  expect(overhangs(parts).map(hit => hit.i)).toEqual([2]);
  expect(overhangs([...parts].reverse()).map(hit => hit.i)).toEqual([0]);
});

describe("standing gallery contacts", () => {
  const z = -p.court.z - 0.275, x = -p.court.x - 0.275;
  const storey = p.floors[1] - p.floors[0];
  it.each(p.floors.map((floor,i) => ({floor,i})))("floor $i has uninterrupted bearing from the post to the slab and eave", ({floor,i}) => {
    const level = floor + storey, bearing = galleryBearing(level, i === p.floors.length - 1);
    const capital = hit("pillar", [x,bearing.beamBottom + 0.02,z], [0,-1,0]);
    expect(capital.point.y).toBeCloseTo(bearing.beamBottom, 5);
    expect(hit("timber", [x,bearing.beamBottom - 0.02,z], [0,1,0]).point.y).toBeCloseTo(capital.point.y, 5);
    if (i > 0) expect(hit("stone", [x,floor - 0.01,z], [0,1,0]).point.y).toBeCloseTo(floor, 5);
    const joistX = -p.court.x + 0.55 + 0.4;
    expect(hit("timber", [joistX,bearing.joistBottom + 0.02,z], [0,-1,0]).point.y).toBeCloseTo(bearing.joistBottom, 5);
    expect(hit("roof", [joistX,bearing.slabBottom - 0.02,z], [0,1,0]).point.y).toBeCloseTo(bearing.slabBottom, 5);
    const tile = hit("tile", [4,bearing.slabTop + 0.2,-p.court.z + 0.1], [0,-1,0]);
    expect(tile.point.y).toBeGreaterThan(bearing.slabBottom);
    expect(tile.point.y).toBeLessThan(bearing.slabTop + 0.12);
  });
});

describe("Temple 3, the north stair and sculptured berm",()=>{
  const temple=buildTemple3(), flight=temple.templeAccess;
  const masonry=temple.standing.map(p=>new THREE.Mesh(p.geo,surface));
  const ray=new THREE.Raycaster();
  const from=new THREE.Vector3(),dir=new THREE.Vector3();
  function strike(x:number,y:number,z:number,dx:number,dy:number,dz:number) {
    ray.set(from.set(x,y,z),dir.set(dx,dy,dz));
    return ray.intersectObjects(masonry,false)[0];
  }
  it("carries each tread onto a level landing without a coping in the walking line",()=>{
    for(const x of [-2.25,0,2.25]) {
      for(let i=0; i<flight.steps; i++) {
        const z=flight.footZ+(flight.topZ-flight.footZ)*(i+.5)/flight.steps;
        const expected=flight.rise*(i+1)/flight.steps;
        expect(strike(x,flight.rise+.50,z,0,-1,0).point.y).toBeCloseTo(expected,3);
      }
      for(let z=flight.topZ+.01; z<-10; z+=.12) {
        const hit=strike(x,flight.rise+.50,z,0,-1,0);
        expect(Math.abs(hit.point.y-flight.rise)).toBeLessThan(.006);
        expect(hit.face!.normal.y).toBeGreaterThan(.999);
      }
    }
  });
  it("gives the full depth of each decorative panel a continuous masonry backing",()=>{
    const normal=new THREE.Vector3(),pt=new THREE.Vector3(),out=new THREE.Vector3();
    for(const matrices of Object.values(temple.templePanels)) for(const m of matrices) {
      const scale=m.getMaxScaleOnAxis();
      normal.set(0,0,1).transformDirection(m);
      for(const x of [-.28,.28]) for(const y of [.24,.72,1.02]) {
        pt.set(x,y,.045).applyMatrix4(m); out.copy(pt).addScaledVector(normal,.16);
        ray.set(out,dir.copy(normal).negate());
        const hit=ray.intersectObjects(masonry,false)[0];
        expect(hit,"Exterior brick face missing behind an image bay").toBeDefined();
        expect(hit.distance,"Back of clay bed detached from the face").toBeLessThan(.16+.28*scale);
      }
    }
  });
  it("stops horizontal rays on the near wall through all four moulded faces beside the reported viewpoint",()=>{
    const f=flight.rise, a=53*.3048/2, b=51*.3048/2;
    for(const [nx,nz,half] of [[1,0,a],[-1,0,a],[0,1,b],[0,-1,b]]) {
      for(const across of [-3.5,0,3.5]) for(let dy=.055;dy<2.08;dy+=.074) {
        const h=strike(nx*(half+.55)+nz*across,f+dy,nz*(half+.55)+nx*across,-nx,0,-nz);
        expect(h).toBeDefined(); expect(h.distance).toBeLessThan(.95);
        expect(h.face!.normal.x*nx+h.face!.normal.z*nz).toBeGreaterThan(.25);
      }
    }
  });
  it("beds the paving threshold and the forecourt wall returns below each sampled terrain triangle",()=>{
    const frame=db.layout.structures.find(p=>p.id==="place:temple-3")!;
    for(const x of [-flight.courtHalfWidth,0,flight.courtHalfWidth]) {
      for(const dz of [.035,.20,3,9,14]) {
        const z=flight.northZ+dz, world=toWorld(frame,x,z);
        const ground=meshHeight(world.x,world.y);
        const bottom=strike(x,-.35,z,0,1,0), top=strike(x,3,z,0,-1,0);
        expect(bottom.point.y).toBeLessThan(ground-.06);
        expect(top.point.y).toBeCloseTo(x===0?flight.pavingY:2.445,2);
        if(x!==0) {
          const side=strike(x-Math.sign(x)*.7,ground+.008,z,Math.sign(x),0,0);
          expect(side.distance).toBeLessThan(.28);
        }
      }
    }
    for(const x of [-3.8,0,3.8]) for(const t of [.02,.25,.5,.75,.98]) {
      const z=flight.northZ-(1-t)*flight.thresholdRun;
      expect(strike(x,1,z,0,-1,0).point.y).toBeCloseTo(flight.pavingY*t,5);
    }
    const centre=toWorld(frame,0,flight.northZ-4);
    for(const [x,z] of standFeet) {
      const foot=toWorld(frame,x,flight.northZ-4+z);
      expect(Math.abs(meshHeight(foot.x,foot.y)-meshHeight(centre.x,centre.y))).toBeLessThan(.001);
    }
  });
  it("identifies the observed drop and materials, including the distinction from lost mound height",()=>{
    expect(temple.used).toContain("claim:temple-3.height-spout-drop.asi-ar-1927-28");
    expect(temple.used).not.toContain("claim:temple-3.height-c1890-loss.asi-ar-1925-26");
    expect(temple.used).toContain("claim:temple-3.finds-sculpture-se-tower-stucco.asi-ar-1925-26");
  });
});


it("joins every manuscript stand leg to the inclined top and seats the leaves on their boards",()=>{
  const stand=folioStand();
  function height(g:THREE.BufferGeometry,x:number,z:number,fromAbove:boolean) {
    const ray=new THREE.Raycaster(new THREE.Vector3(x,fromAbove?1:-1,z),new THREE.Vector3(0,fromAbove?-1:1,0));
    return ray.intersectObject(new THREE.Mesh(g,surface),false)[0].point.y;
  }
  for(const [x,z] of standFeet) for(const offset of [-.012,0,.012]){
    expect(height(stand.legs,x,z+offset,true)).toBeCloseTo(height(stand.top,x,z+offset,false),6);
    expect(height(stand.legs,x,z+offset,false)).toBeCloseTo(0,6);
  }
  for(const z of [-.024,0,.024]){
    expect(height(stand.top,0,z,true)).toBeCloseTo(height(stand.boards,0,z,false),6);
    expect(height(stand.boards,0,z,true)).toBeCloseTo(height(stand.leaves,0,z,false),6);
  }
});
