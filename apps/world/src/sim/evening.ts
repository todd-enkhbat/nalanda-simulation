import type {ObjectNote} from "./objectNotes";
import { create } from "zustand";
import { toWorld } from "../generate/placement";
import { buildStructures, type Structure } from "../generate/structures";
import { cellView, lessonBay } from "./rooms";
import { type Viewpoint } from "./visit";

export const stopsAtDusk=[
  {id:"cell",name:"Leave your cell",hour:17.85},
  {id:"lamp",name:"The lamp keeper",hour:18.28},
  {id:"shrine",name:"Offerings at the shrine",hour:18.38},
  {id:"gallery",name:"The gallery stair",hour:18.48},
  {id:"reading",name:"The manuscript stand",hour:18.55},
  {id:"lesson",name:"Return to the lesson",hour:9.3},
] as const;
export type EveningStop = typeof stopsAtDusk[number]["id"];
export const useEvening=create<{
  feature:ObjectNote|null; index:number|null; massing:boolean; returnView:Viewpoint|null;
}>(()=>({feature:null,index:null,massing:false,returnView:null}));

export function facingView(s:Structure,x:number,z:number,y:number,tx:number,tz:number,pitch=0) {
  const eye=toWorld(s,x,z), target=toWorld(s,tx,tz);
  return {eye:[eye.x,y,eye.y] as Viewpoint["eye"],angles:[pitch,Math.atan2(eye.x-target.x,eye.y-target.y)] as Viewpoint["angles"]};
}
export function eveningView(index:number):Viewpoint {
  const step=stopsAtDusk[index], ss=buildStructures();
  const m=ss.find(s=>s.id==="place:monastery-1")!, shrine=ss.find(s=>s.id==="place:monastery-6")!, school=ss.find(s=>s.id==="place:monastery-4")!;
  const p=m.plan!, stair=p.galleryStair, q=school.plan!;
  const door=p.doors.filter(d=>d.nz<-.9).sort((a,b)=>a.x-b.x);
  const d=door[Math.floor(door.length/3)];
  let view:Pick<Viewpoint,"angles"|"eye">;
  switch(step.id){
    case "cell": view=cellView(m,0,Math.floor(p.doors.length/3));break;
    case "lamp": view=facingView(m,d.x-1.4,p.ring.z,p.floors[1]+1.6,d.x,d.z,-.28);break;
    case "shrine": {
      const r=shrine.plan!;
      view=facingView(shrine,r.shrineX-2.75,.18,r.L0+1.6,r.shrineX+.5,0,-.09);break;
    }
    case "gallery": view=facingView(m,stair.centre!,stair.north-1.05,p.L0+1.6,stair.centre!,stair.south,.20);break;
    case "reading": view=facingView(school,q.ring.x*.4+1.3,-q.ring.z,q.L0+1.6,q.ring.x*.4,-q.ring.z-.2,-.52);break;
    case "lesson": {
      const b=lessonBay(school);
      view={eye:[b.visitor.x,q.L0+1.6,b.visitor.y],angles:[0,Math.atan2(b.visitor.x-b.teacher.x,b.visitor.y-b.teacher.y)]};break;
    }
  }
  return {...view,year:680,hour:step.hour,day:step.id==="lesson"?47:46,place:null,dating:"earliest"};
}
