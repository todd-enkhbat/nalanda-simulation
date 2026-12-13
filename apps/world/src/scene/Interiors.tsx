import { photo } from "./textures";
import { handwork,dryingRobe,dado,doorReturn,contactPatch } from "../generate/furnishings";
import {cellDesign} from "../study/cells";
import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildStructures, stateAt } from "../generate/structures";
import { sleepingMat, lowStand, thrown, rolledCloth, writtenLeaf, folioPacket, flowerDish, offeringBurner, colouredSurface } from "../generate/furnishings";
import { cookingPot, potOffsets } from "../generate/construction";
import {lessonBay} from "../sim/rooms";
import {toLocal} from "../generate/placement";
import { useStore } from "../store";

/**
 * Furnishing of the cells, shrines and court hearths — the things a monk owned and used.
 * Evidence: bed recesses / "recessed concrete couches" and "small corner niches" in the cells (ASI, Monasteries 1, 4, 7);
 * the two water-pots (clean and for use), bowl, bedding and robes of the Vinaya (Yijing, analogy); palm-leaf manuscripts
 * between wooden covers (analogy with surviving Pāla-period Nālandā manuscripts); hearths with cooking pots (ASI).
 */
type Item = "plaster"|"robe"|"frame"|"contact"|"opened" | "written" | "mat" | "roll" | "pot" | "pot2" | "bowl" | "stand" | "leaves" | "flower" | "burner" | "cookpot";
const GEO: Record<Item, THREE.BufferGeometry> = {
  plaster:dado(),robe:dryingRobe(),frame:doorReturn(),contact:contactPatch(),
  mat: sleepingMat(),
  roll: rolledCloth(),
  pot: thrown("pot"),
  pot2: thrown("pot2"),
  bowl: thrown("bowl"),
  opened: folioPacket(true),
  written: writtenLeaf(),
  stand: lowStand(),
  leaves: folioPacket(),
  flower: flowerDish(),
  burner: offeringBurner(),
  cookpot: cookingPot(),
};
const plaster=photo("stucco",2)!;
const contact=new THREE.MeshBasicMaterial({color:"#221108",depthWrite:false,transparent:true});
contact.onBeforeCompile=sh=>{
  sh.vertexShader="varying vec2 vPatch;\n"+sh.vertexShader.replace("#include <uv_vertex>","#include <uv_vertex>\n vPatch=uv*2.-1.;");
  sh.fragmentShader="varying vec2 vPatch;\n"+sh.fragmentShader.replace("#include <opaque_fragment>","diffuseColor.a*=.72*pow(max(0.,1.-dot(vPatch,vPatch)),1.5);\n#include <opaque_fragment>");
};
const fibre=handwork("fibre"),wood=handwork("wood"),clay=handwork("clay");
const lime=new THREE.MeshStandardMaterial({vertexColors:true,map:plaster.map,normalMap:plaster.normal,
    normalScale:new THREE.Vector2(.32,.32),roughness:.95});
lime.onBeforeCompile=sh=>{
  sh.fragmentShader=sh.fragmentShader.replace("#include <map_fragment>",`
      vec3 chipped=texture2D(map,vMapUv).rgb;
      float weather=dot(chipped,vec3(.3,.59,.11));
      vec2 strip = fract(vMapUv*.5);
      float tide = smoothstep(.02,.21,strip.y+.055*(weather-.42));
      float soot = smoothstep(.0,.18,min(strip.x,1.-strip.x));
      vec3 age=mix(vec3(.43,.31,.22),vec3(1.07,.99,.88),tide)*(.79+.21*soot);
      diffuseColor.rgb*=age*mix(vec3(.28,.23,.16),vec3(1.14,1.07,.94),smoothstep(.08,.36,weather));
    `);
};
const MAT: Record<Item, THREE.Material> = {
  plaster:lime,robe:fibre,frame:wood,contact,
  mat:fibre,roll:fibre,pot:clay,pot2:clay,bowl:clay,
  opened: colouredSurface,
  written: new THREE.MeshStandardMaterial({roughness:.94,color:"#e3c792",side:THREE.DoubleSide}),
  stand: wood,
  leaves: colouredSurface,
  flower: colouredSurface,
  burner: colouredSurface,
  cookpot: new THREE.MeshStandardMaterial({ color: "#3a2a22", roughness: 0.6 }),
};

// Ten palettes combine height, clay slip, fibre and board tone without separate draw calls.
const finishes = [
  [.91,"#eedac0"],[1.08,"#fcd8aa"],[.86,"#c5b0a2"],[1.03,"#f8edc8"],[.96,"#e3bc9e"],
  [1.11,"#ffddcc"],[.98,"#d5cab8"],[1.06,"#d8af86"],[1,"#ffffff"],[.92,"#c9bfab"],
] as const;
const pigments=finishes.map(([,color])=>new THREE.Color(color));
const finishesByMatrix=new WeakMap<THREE.Matrix4,number>();
export function Interiors() {
  useLayoutEffect(()=>{
    const m=MAT.written as THREE.MeshStandardMaterial;
    const t=new THREE.TextureLoader().load(import.meta.env.BASE_URL+"manuscripts/met-2001-445c-table.webp");
    t.colorSpace=THREE.SRGBColorSpace; t.anisotropy=8;
    m.map=t; m.needsUpdate=true;
    return ()=>{m.map=null;t.dispose();};
  },[]);
  const quality=useStore(s=>s.quality);
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const items = useMemo(() => {
    const out: Record<Item, THREE.Matrix4[]> = { plaster:[],robe:[],frame:[],contact:[],opened:[],written:[],mat: [], roll: [], pot: [], pot2: [], bowl: [], stand: [], leaves: [], flower: [], burner: [], cookpot: [] };
    for (const s of buildStructures()) {
      const st = stateAt(s, year, dating).state;
      if (!s.plan || st !== "standing") continue;
      const p = s.plan, rot = (s.rot * Math.PI) / 180, c = Math.cos(rot), sn = Math.sin(rot);
      const W = (lx: number, ly: number, lz: number, yaw = 0, sc = 1) =>
        new THREE.Matrix4().compose(new THREE.Vector3(s.x + lx * c + lz * sn, ly, s.z - lx * sn + lz * c), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw + rot), new THREE.Vector3(sc, sc, sc));
      for (const [i,d] of p.doors.entries()) {
        const face = Math.atan2(d.nx,d.nz);
        // The point in plan.doors is 0.6 m out from a 0.9 m thick wall.
        const back = 1.05 + p.cellDepth - .45;
        const half = d.w / 2, bed = Math.min(2,d.w-.3);
        for (const [level,fy] of p.floors.entries()) {
          const {kind,side,angle,inset,finish,depth} = cellDesign(s.id,level,i);
          const matScale=Math.min(1,(bed-.03)/.96);
          const narrow=d.w<1.8;
          const tableScale=narrow?.76:1;
          const place=(item:Item,across:number,inside:number,up=0,yaw=0,scale=1)=>{
            const m = W(d.x-d.nx*inside-d.nz*across,fy+up,d.z-d.nz*inside+d.nx*across,face+yaw,scale);
            if (["pot","pot2","bowl","roll"].includes(item)) {
              m.scale(new THREE.Vector3(1,finishes[finish][0],1));
            }
            finishesByMatrix.set(m, finish);
            out[item].push(m);
            if(item==="mat"||item==="roll"||item==="opened"||item==="leaves"){
              const shadow=m.clone();
              const size=item==="mat"?[1.29,1.02]:item==="roll"?[1.02,.39]:[.735,.265];
              if(item==="roll")shadow.elements[13]-=.091*scale*finishes[finish][0];
              shadow.scale(new THREE.Vector3(size[0],1,size[1]));
              out.contact.push(shadow);
            }
            if(["pot","pot2","stand","bowl","flower"].includes(item)){
              if(item==="stand"){
                for(const end of [-.24,.24]){
                  const foot=m.clone().multiply(new THREE.Matrix4().makeTranslation(end,0,0));
                  out.contact.push(foot.scale(new THREE.Vector3(.185,1,.54)));
                }
              }
              const size=item==="stand"?[1.09,.71]:item==="bowl"?[.29,.29]:[.4,.4];
              out.contact.push(m.clone().scale(new THREE.Vector3(size[0],1,size[1])));
            }
            return m;
          };
          // The recorded door point lies 1.05 m ahead of the wall centre.
          // Leave the full passage free. Only the three solid sides get plaster.
          const height=.89+.15*Math.sin(i*.78+level+finish);
          const w=d.w-.033;
          place("plaster",0,1.05+p.cellDepth-.012).scale(new THREE.Vector3(w,height,1));
          for(const sign of [-1,1]){
            place("plaster",sign*(half-.008),1.5+(p.cellDepth-.45)/2,0,sign*Math.PI/2)
              .scale(new THREE.Vector3(p.cellDepth-.465,height,1));
          }
          if(!narrow)place("frame",0,1.542);
          if("hr".includes(kind) && w>1.4) place("robe",-side*(w*.5-.61),1.05+p.cellDepth-.03);
          const center=side*(bed-.96*matScale)*.38;
          place("mat",center,back,.45,0,matScale);
          if (!"mq".includes(kind)) place("roll",center+side*.312*matScale,back,
            .45+.026*matScale+.091*matScale*finishes[finish][0],Math.PI/2,matScale);
          if (kind==="m") continue;
          const shelf=side*(half-.254);
          const distance=Math.max(1.989,Math.min(depth,back-.84));
          if ("acdsl".includes(kind)) {
            const yaw=side*Math.PI/2+angle*.44;
            place("stand",shelf,distance,0,yaw,tableScale);
            const stack=kind==="d"?3:kind==="l"?0:1;
            for(let j=0;j<stack;j++){
              const open="acs".includes(kind), y=tableScale*(.22+j*.09);
              place(open?"opened":"leaves",shelf,distance,y,yaw+angle*j,tableScale);
              if(open) place("written",shelf,distance,y,yaw,tableScale);
            }
            if(kind==="c"||kind==="l") place("bowl",shelf-side*.109*tableScale,distance+.19*tableScale,.22*tableScale,yaw,.39*tableScale);
          }
          if (kind==="f") place("flower",shelf,distance,0,angle);
          if (kind==="h") place("roll",shelf,distance,.07*finishes[finish][0],Math.PI/2+angle,.76);
          if ("bwp".includes(kind))place("bowl",shelf,distance,0,angle);
          if (kind==="b")place("bowl",shelf,distance+.23,0,0,.83);
          if (!"qr".includes(kind)) {
            const edge=-side*(half-.24);
            place(kind==="k"?"pot2":"pot",edge,1.59+inset,0,angle,narrow?.77:1);
            if ("pkcw".includes(kind))place("pot2",edge,2.08+inset,0,-angle,narrow?.76:1);
          }
        }
      }
      if(s.id==="place:monastery-4"){
        const bay=lessonBay(s);
        for(const point of [bay.visitor,bay.fellow]){
          const spot=toLocal(s,point.x,point.y);
          out.mat.push(W(spot.x,p.L0,spot.y,0,.76));
        }
      }
      if (p.shrineX > p.hx) {
        for (const z of [-.66,.61]) out.flower.push(W(p.shrineX+.24,p.L0+.9,z,z));
        out.burner.push(W(p.shrineX+.24,p.L0+.9,0));
      }
      if (p.well) {
        out.pot2.push(W(p.well.x+1.5,p.COURT,p.well.z+.32));
        out.pot.push(W(p.well.x+1.32,p.COURT,p.well.z+.72));
      }
      // Set bowls beside the first hearth where a resident can serve the cooked meal.
      if(p.hearths.length) {
        const h=p.hearths[0];
        out.stand.push(W(h.x+2.55,p.COURT,h.z));
        for(const dx of [-.17,.15]) out.bowl.push(W(h.x+2.55+dx,p.COURT+.22,h.z));
      }
      // cooking pots on the court hearths
      for (const h of p.hearths) for (const dx of potOffsets) out.cookpot.push(W(h.x + dx, h.top, h.z));
    }
    return out;
  }, [year, dating]);
  const refs = useRef<Partial<Record<Item, THREE.InstancedMesh>>>({});
  const camera = useThree(s => s.camera);
  const lastEye = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  // These small objects sit inside cells. Submit the rooms around the visitor
  // as a compact batch, retaining their original transforms and inspection tags.
  const updateRooms = () => {
    const eye = camera.position;
    for (const k of Object.keys(items) as Item[]) {
      const mesh = refs.current[k];
      if (!mesh) continue;
      let count = 0;
      for (const matrix of items[k]) {
        const e = matrix.elements;
        const dx = e[12] - eye.x, dy = e[13] - eye.y, dz = e[14] - eye.z;
        const radius=k==="roll"||k==="contact"||k==="robe"||k==="mat" ?
          quality==="low"?13:quality==="medium"?17:22 : quality==="low"?22:quality==="medium"?29:38;
        if (dx*dx+dy*dy+dz*dz < radius*radius) {
          const tone=finishesByMatrix.get(matrix)??8;
          mesh.setColorAt(count, pigments[k==="written"?8:tone]);
          mesh.setMatrixAt(count++, matrix);
        }
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
      mesh.computeBoundingSphere();
    }
    lastEye.current.copy(eye);
  };
  useLayoutEffect(updateRooms, [items, camera, quality]);
  useFrame(() => {
    if (lastEye.current.distanceToSquared(camera.position) > 36) updateRooms();
  });
  return (
    <group visible={mode !== "plan"}>
      {(Object.keys(items) as Item[]).map((k) => (
        <instancedMesh key={k} visible={mode==="reconstruction"||!["plaster","frame","contact","robe"].includes(k)} userData={{feature:k==="roll"?"mat":k==="pot2"?"pot":["stand","opened","written"].includes(k)?"leaves":k}} ref={(m) => { if (m) refs.current[k] = m; }} args={[GEO[k], MAT[k], Math.max(1, items[k].length)]} castShadow={!["plaster","contact"].includes(k)} receiveShadow={k!=="contact"} />
      ))}
    </group>
  );
}
