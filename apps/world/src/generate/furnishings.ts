import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

// Pieces share a draw call per object type. Vertex colours pick out the clay,
// fibres, cord and leaf edges at a visitor's reading distance.
type Piece = [THREE.BufferGeometry, string];
function joined(pieces: Piece[]) {
  return mergeGeometries(pieces.map(([source, colour]) => {
    const g = source.index ? source.toNonIndexed() : source;
    const c = new THREE.Color(colour);
    const values = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) c.toArray(values,i);
    g.setAttribute("color",new THREE.BufferAttribute(values,3));
    return g;
  }))!;
}
function plank(w:number,h:number,d:number,x:number,y:number,z:number) {
  return new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z);
}
export function vessel(profile: number[][], segments=24) {
  return new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),segments);
}
export function folioPacket() {
  const p:Piece[]=[];
  for(let i=0;i<6;i++) p.push([plank(.50-(i%2)*.006,.01,.105,(i%3)*.002,i*.011,0),["#ad8953","#cfaa68","#bb995c"][i%3]]);
  for(const y of [0,.073]) p.push([plank(.52,.014,.116,0,y,0),"#784627"]);
  for(const x of [-.14,.14]) p.push([plank(.009,.09,.12,x,0,0),"#6b3d28"]);
  return joined(p);
}
export function lowStand() {
  const p:Piece[]=[[plank(.64,.038,.35,0,.182,0),"#80543a"]];
  for(const x of [-.24,.24]){
    p.push([plank(.053,.182,.29,x,0,0),"#5b3927"]);
  }
  return joined(p);
}
export function sleepingMat() {
  const p:Piece[]=[[plank(.96,.017,.75,0,0,0),"#a58759"]];
  for(let k=0;k<18;k++) p.push([plank(.96,.005,.017,0,.017,k*.041-.35),k%3?"#bea16c":"#ae915d"]);
  for(const x of [-.43,.43]) p.push([plank(.018,.005,.75,x,.022,0),"#735237"]);
  return joined(p);
}
export function flowerDish() {
  const p:Piece[]=[[vessel([[0,0],[.058,0],[.13,.031],[.136,.047],[.128,.049],[.09,.027],[0,.017]]),"#8d5738"]];
  for(let f=0;f<3;f++){
    const x=Math.cos(f*2.1)*.059,z=Math.sin(f*2.1)*.059;
    for(let i=0;i<8;i++) {
      const a=i*Math.PI/4+f;
      p.push([new THREE.SphereGeometry(1,6,4).scale(.013,.008,.029).rotateX(-.25).rotateY(a)
        .translate(x+Math.sin(a)*.022,.047,z+Math.cos(a)*.022),f===1?"#e2ad62":"#e7c6a7"]);
    }
    p.push([new THREE.SphereGeometry(.012,7,4).translate(x,.052,z),"#cf9236"]);
  }
  return joined(p);
}
export function offeringBurner() {
  return joined([[vessel([[0,0],[.081,0],[.09,.012],[.052,.027],[.05,.05],[.122,.106],[.119,.119],[.104,.113],[.06,.071],[0,.062]]),"#745340"],
    [new THREE.CylinderGeometry(.083,.068,.012,15).translate(0,.091,0),"#62554b"],
    [new THREE.DodecahedronGeometry(.021).scale(1,.45,.68).translate(.018,.105,0),"#995332"]]);
}
export const colouredSurface=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86});
