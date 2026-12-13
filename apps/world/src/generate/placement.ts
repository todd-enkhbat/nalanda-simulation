import * as THREE from "three";
import type { MonasteryPlan, Structure } from "./structures";

type Frame = Pick<Structure, "x" | "z" | "rot">;

export function toWorld(s: Frame, x: number, z: number) {
  const r = s.rot * Math.PI / 180;
  return new THREE.Vector2(s.x + x * Math.cos(r) + z * Math.sin(r), s.z - x * Math.sin(r) + z * Math.cos(r));
}

export function toLocal(s: Frame, x: number, z: number) {
  const r = s.rot * Math.PI / 180, dx = x - s.x, dz = z - s.z;
  return new THREE.Vector2(dx * Math.cos(r) - dz * Math.sin(r), dx * Math.sin(r) + dz * Math.cos(r));
}

/** Horizontal bearing surfaces in the monastery's ground-floor circulation space. */
export interface Tread {
  x: number;
  width: number;
  depth: number;
  bottom: number;
  top: number;
}

export function monasteryTreads(hallFront: number, courtEdge: number, gate: number, floor: number, court: number): Tread[] {
  const treads: Tread[] = [];
  const count = Math.ceil(floor / 0.2);
  for (let i = 0; i < count; i++) {
    treads.push({ x: hallFront - (count - i - 0.5) * 0.32, width: 0.32, depth: gate + 2.4, bottom: 0, top: (i + 1) / count * floor });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      treads.push({ x: side * (courtEdge - 0.175 - i * 0.35), width: 0.35, depth: gate - 0.2, bottom: court, top: court + (floor - court) * (2 - i) / 3 });
    }
  }
  return treads;
}

export function monasteryFloor(p: MonasteryPlan, x: number, z: number): number | undefined {
  for (const tread of p.treads) {
    if (Math.abs(x - tread.x) <= tread.width / 2 && Math.abs(z) <= tread.depth / 2) return tread.top;
  }
  if (Math.abs(x) <= p.hx && Math.abs(z) <= p.hz) {
    return Math.abs(x) < p.court.x && Math.abs(z) < p.court.z ? p.COURT : p.L0;
  }
  if (x >= p.hallFront && x < -p.hx && Math.abs(z) <= p.hallWidth / 2) return p.L0;
}

/** The fitted rectangular envelopes of neighbouring ranges can overlap
 * even where their traced outlines do not. Allow a common outer wall, but
 * stop it short of the neighbouring cells. The separation is a display
 * convention. Never modify the recorded frames in the layout database. */
export function separateRanges(reference:Structure,moving:Structure) {
  const axes=(s:Structure)=>{
    const a=s.rot*Math.PI/180,c=Math.cos(a),k=Math.sin(a);
    return [new THREE.Vector2(c,-k),new THREE.Vector2(k,c)];
  };
  const wall=(p:MonasteryPlan)=>p.hz-Math.abs(p.doors[0].z)-1.05-p.cellDepth;
  const length=(s:Structure,axis:THREE.Vector2)=>{
    const [u,v]=axes(s);
    return Math.abs(u.dot(axis))*s.plan!.hx+Math.abs(v.dot(axis))*s.plan!.hz;
  };
  const delta=new THREE.Vector2(moving.x-reference.x,moving.z-reference.z);
  const shared=Math.max(0,Math.min(wall(reference.plan!),wall(moving.plan!))-.12);
  let best=Infinity,direction=new THREE.Vector2();
  for(const axis of [...axes(reference),...axes(moving)]) {
    const distance=delta.dot(axis);
    const move=length(reference,axis)+length(moving,axis)-Math.abs(distance)-shared;
    if(move<=0)return;
    if(move<best){best=move;direction=axis.multiplyScalar(Math.sign(distance)||1);}
  }
  const offset=direction.multiplyScalar(best);
  moving.displayShift={x:offset.x,z:offset.y};
  moving.x+=offset.x;
  moving.z+=offset.y;
}
