import { Vector2 } from "three";
import type { Structure } from "../generate/structures";
import { toWorld } from "../generate/placement";
import { buildPaths, frontOf, between, project } from "./paths";
import type { Dating } from "../generate/chronology";
import { exitPath } from "./routine";
import { lessonBay } from "./rooms";

type Waypoint = { p: Vector2; cue: string };
function leg(points: Vector2[], cue: string): Waypoint[] { return points.map(p => ({p,cue})); }
const xy = (p: [number,number]) => new Vector2(...p);

export function studentCellExit(home: Structure) {
  const h=home.plan!, door=h.doors[Math.floor(h.doors.length/3)];
  const cell = new Vector2(door.x-door.nx*2.1,door.z-door.nz*2.1);
  // The adjoining range narrows the left jamb. Step right inside the original cell first,
  // then enter the open aisle beside the gallery stair without approaching the outer corner.
  const clearSide = new Vector2(-door.nz,door.nx).multiplyScalar(0.19);
  const doorPoint=toWorld(home,door.x+clearSide.x,door.z+clearSide.y);
  const ring=new Vector2(-h.ring.x,h.galleryStair.south+0.4);
  const through=exitPath(home,ring).map(p=>toWorld(home,p.x,p.y));
  return {cell:toWorld(home,cell.x,cell.y),aligned:toWorld(home,cell.x+clearSide.x,cell.y+clearSide.y),doorPoint,through};
}

/** Walk the same built corridors, gate and tank track as the residents. */
export function studentWalk(structures: Structure[], dating: Dating) {
  const home = structures.find(s=>s.id==="place:monastery-1")!;
  const school = structures.find(s=>s.id==="place:monastery-4")!;
  const lines=buildPaths(structures,680,dating);
  const avenue=lines.find(p=>p.kind==="avenue")!.pts;
  const track=lines.find(p=>p.kind==="tank")!.pts.map(xy);
  const pool=track[track.length-1];
  function along(a:Vector2,b:Vector2) {
    return between(avenue,project(avenue,a.x,a.y).s,project(avenue,b.x,b.y).s).map(xy);
  }
  const {cell,aligned,doorPoint,through} = studentCellExit(home);
  const schoolFront=frontOf(school), bay=lessonBay(school);
  const entrance=exitPath(school,new Vector2(-school.plan!.ring.x,0)).map(p=>toWorld(school,p.x,p.y)).reverse();
  const water=[
    ...leg([cell,aligned], "Keep right in your cell doorway"),
    ...leg([doorPoint], "Pass through your cell doorway"),
    ...leg(through.slice(0,-2),"Follow the covered verandah to the west gate"),
    ...leg(through.slice(-2),"Descend the entrance steps"),
    ...leg(along(frontOf(home),track[0]),"Turn onto the avenue"),
    ...leg(track.slice(1),"Follow the worn path to the bathing steps"),
  ];
  const lesson=[
    ...leg([...track].reverse(),"Return from the pool along the bathing path"),
    ...leg(along(track[0],schoolFront),"Follow the avenue toward Monastery 4"),
    ...leg([schoolFront,...entrance.slice(1)],"Enter Monastery 4 through its western gate"),
    ...leg([bay.visitor],"Take your seat on the teaching verandah"),
  ];
  return { water,lesson,pool };
}

/** Advance to the next turn without pointing through walls at corners. Rejoin where you left the path. */
export function walkingDirection(path: Waypoint[], x:number,z:number) {
  let distance=Infinity, index=1, along=0;
  for(let i=1;i<path.length;i++){
    const a=path[i-1].p,b=path[i].p, dx=b.x-a.x,dz=b.y-a.y;
    const lengthSq=dx*dx+dz*dz;
    if(lengthSq<0.0001)continue;
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.y)*dz)/lengthSq));
    const d=Math.hypot(x-a.x-t*dx,z-a.y-t*dz);
    if(d<distance){distance=d;index=i;along=t;}
  }
  const a=path[index-1].p, b=path[index].p;
  const onPath=a.clone().lerp(b,along);
  let remaining=distance+onPath.distanceTo(b);
  for(let i=index+1;i<path.length;i++) remaining+=path[i-1].p.distanceTo(path[i].p);
  if(onPath.distanceTo(b)<0.05 && index<path.length-1) {
    do { index++; } while(index<path.length-1 && path[index].p.distanceToSquared(b)<0.0001);
  }
  return { target:distance>5 ? onPath : path[index].p, distance:remaining, cue:distance>5 ? "Rejoin the marked walk" : path[index].cue };
}
