import * as THREE from "three";

const fitted = new WeakMap<THREE.BufferGeometry,THREE.BufferGeometry>();
const books = new WeakMap<THREE.BufferGeometry,THREE.BufferGeometry>();

/** The source prop is a bound rectangular leaf bundle. Recover its three local axes
 * before skinning so the board edges, leaf layers and two ties stay attached to the hand. */
export function boundBook(source: THREE.BufferGeometry) {
  const saved=books.get(source);
  if (saved) return saved;
  const g=source.clone(), p=g.getAttribute("position"), origin=new THREE.Vector3().fromBufferAttribute(p,0);
  const corners=Array.from({length:p.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(p,i).sub(origin))
    .filter(v=>v.lengthSq()>0.0001).sort((a,b)=>a.lengthSq()-b.lengthSq());
  const axes: THREE.Vector3[]=[];
  for (const d of corners) {
    if (axes.every(a=>Math.abs(a.dot(d))/(a.length()*d.length())<0.02)) axes.push(d);
    if (axes.length===3) break;
  }
  if (axes.length!==3) return source;
  const frame=new Float32Array(p.count*3);
  const offset=new THREE.Vector3();
  for(let i=0;i<p.count;i++) {
    offset.fromBufferAttribute(p,i).sub(origin);
    for(let j=0;j<3;j++) frame[i*3+j]=offset.dot(axes[2-j])/axes[2-j].lengthSq();
  }
  g.setAttribute("folioFrame",new THREE.Float32BufferAttribute(frame,3));
  books.set(source,g);
  return g;
}

let cover: THREE.MeshStandardMaterial | undefined;
export function leafBundleMaterial() {
  if (cover) return cover;
  cover=new THREE.MeshStandardMaterial({color:"#b68d5b",roughness:0.94,metalness:0,envMapIntensity:0.28});
  cover.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nattribute vec3 folioFrame; varying vec3 vFolio;")
      .replace("#include <begin_vertex>","#include <begin_vertex>\nvFolio=folioFrame;");
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vFolio;")
      .replace("#include <color_fragment>",`#include <color_fragment>
        float board=1.0-smoothstep(0.10,0.16,min(vFolio.z,1.0-vFolio.z));
        float tie=1.0-smoothstep(0.009,0.016,min(abs(vFolio.x-0.26),abs(vFolio.x-0.74)));
        float edge=0.77+0.23*sin(vFolio.z*67.0);
        diffuseColor.rgb*=mix(vec3(edge),vec3(0.62,0.47,0.32),board);
        diffuseColor.rgb*=mix(vec3(1.0),vec3(0.19,0.23,0.15),tie);`);
  };
  return cover;
}

/** Bind a turned-in hem to the same joints as the source waist. Its narrow inner edge
 * runs under the torso so the open top of the skirt never exposes the hollow garment. */
function turnInWaist(g: THREE.BufferGeometry) {
  const index=g.getIndex(), p=g.getAttribute("position");
  if (!index || !g.boundingBox) return;
  const count=p.count, edges=new Map<number,[number,number]>();
  const upper=(g.boundingBox.min.y+g.boundingBox.max.y)/2;
  for(let i=0;i<index.count;i+=3) for(let j=0;j<3;j++) {
    const a=index.getX(i+j),b=index.getX(i+(j+1)%3);
    if(p.getY(a)<upper || p.getY(b)<upper) continue;
    const key=Math.min(a,b)*count+Math.max(a,b);
    if(edges.has(key)) edges.delete(key); else edges.set(key,[a,b]);
  }
  if (!edges.size) return;
  const border=[...new Set([...edges.values()].flat())], inner=new Map(border.map((i,n)=>[i,count+n]));
  const centre=new THREE.Vector3();
  for (const i of border) {centre.x+=p.getX(i);centre.z+=p.getZ(i);}
  centre.multiplyScalar(1/border.length);
  for(const [name,old] of Object.entries(g.attributes)) {
    const size=old.itemSize, length=(count+border.length)*size;
    const next=new THREE.BufferAttribute(name==="skinIndex"?new Uint16Array(length):new Float32Array(length),size);
    for (let i=0;i<count+border.length;i++) {
      const src=i<count?i:border[i-count];
      for(let j=0;j<size;j++) next.setComponent(i,j,old.getComponent(src,j));
      if (name==="position" && i>=count) next.setXYZ(i,
        centre.x+(old.getX(src)-centre.x)*0.57, old.getY(src)-0.026, centre.z+(old.getZ(src)-centre.z)*0.57);
    }
    g.setAttribute(name,next);
  }
  const faces=Array.from(index.array);
  for(const [a,b] of edges.values()) faces.push(b,a,inner.get(a)!,b,inner.get(a)!,inner.get(b)!);
  g.setIndex(faces);
}

/** Fit the two pieces in the shared bind pose. The overlapping waistband follows the
 * existing skin weights, and the outer shoulder gets a small cloth allowance. */
export function fitGarment(source: THREE.BufferGeometry, upper: boolean) {
  const previous = fitted.get(source);
  if (previous) return previous;
  const g = source.clone(), p = g.getAttribute("position"), normal = g.getAttribute("normal");
  g.computeBoundingBox();
  const box = g.boundingBox!, top = box.max.y, bottom = box.min.y, height = top-bottom;
  const midZ = (box.min.z+box.max.z)*0.5;
  for (let i=0;i<p.count;i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i), u=(y-bottom)/height;
    if (upper) {
      const tuck=1-THREE.MathUtils.smoothstep(u,0,0.32);
      const allowance=0.009+0.009*THREE.MathUtils.smoothstep(u,0.52,0.92);
      p.setXYZ(i,x+normal.getX(i)*allowance,y+normal.getY(i)*allowance-tuck*0.075,z+normal.getZ(i)*allowance);
    } else {
      const waist=THREE.MathUtils.smoothstep(u,0.72,1);
      p.setXYZ(i,x*(1+0.055*waist),y+waist*0.106,midZ+(z-midZ)*(1+0.09*waist));
    }
  }
  if (!upper) turnInWaist(g);
  // Three accumulates area-weighted face normals into this attribute before normalizing.
  // The delivered GLB uses signed bytes; small fabric triangles round to zero in that buffer.
  const originalNormals = g.getAttribute("normal");
  g.deleteAttribute("normal");
  g.computeVertexNormals();
  const fittedNormals = g.getAttribute("normal"), direction = new THREE.Vector3();
  for (let i=0; i<fittedNormals.count; i++) {
    if (direction.fromBufferAttribute(fittedNormals,i).lengthSq()>0) continue;
    // Isolated seam vertices have no triangle area. Preserve their authored direction.
    direction.fromBufferAttribute(originalNormals,i).normalize();
    fittedNormals.setXYZ(i,direction.x,direction.y,direction.z);
  }
  g.computeBoundingBox(); g.computeBoundingSphere();
  fitted.set(source,g);
  return g;
}

/** The ankle-to-ball axis includes the natural drop from ankle to sole. During swing,
 * limit the excess plantar flexion of the retargeted walk while leaving the supporting foot in place. */
export function relaxSwingFeet(feet: [THREE.Bone,THREE.Bone][], v: THREE.Vector3[], q: THREE.Quaternion[]) {
  if (feet.length!==2) return;
  feet[0][0].getWorldPosition(v[0]); feet[1][0].getWorldPosition(v[1]);
  const raised = v[0].y>v[1].y ? 0 : 1, lift = Math.abs(v[0].y-v[1].y);
  if (lift<0.045) return;
  const [ankle,ball] = feet[raised];
  const d=ball.getWorldPosition(v[2]).sub(v[raised]).normalize();
  const flat=Math.hypot(d.x,d.z), angle=Math.atan2(d.y,flat);
  if (flat<0.0001 || angle>=-0.68 || !ankle.parent) return;
  const target=THREE.MathUtils.lerp(angle,-0.68,THREE.MathUtils.smoothstep(lift,0.045,0.14));
  const to=v[3].set(d.x/flat*Math.cos(target),Math.sin(target),d.z/flat*Math.cos(target));
  const parent=ankle.parent.getWorldQuaternion(q[0]);
  const delta=q[1].setFromUnitVectors(d,to);
  ankle.quaternion.premultiply(q[2].copy(parent).invert().multiply(delta).multiply(parent));
}

/** Waist-pinned strip with three freely moving rows. Damped springs propagate the
 * gait and turning load down the cloth; a small fixed time step bounds the hem. */
export function clothStrip() {
  const offset=new Float32Array(4), velocity=new Float32Array(4);
  let heading: number|undefined, remainder=0;
  const reset=()=>{offset.fill(0);velocity.fill(0);heading=undefined;remainder=0;};
  function advance(dt:number, yaw:number, gait:number) {
    if (dt>0.25) reset();
    const turn=heading===undefined?0:THREE.MathUtils.clamp(Math.atan2(Math.sin(yaw-heading),Math.cos(yaw-heading))/Math.max(dt,0.001),-3,3);
    heading=yaw;
    remainder+=Math.min(dt,0.06);
    const step=1/120;
    while(remainder>=step) {
      for(let j=1;j<4;j++) {
        const neighbour=j===3?0:offset[j+1]-offset[j];
        const spring=(offset[j-1]-offset[j])*210+neighbour*125;
        velocity[j]+=(spring-velocity[j]*8+(gait-turn*0.3)*j*0.9)*step;
      }
      for(let j=1;j<4;j++) offset[j]=THREE.MathUtils.clamp(offset[j]+velocity[j]*step,-0.075,0.075);
      remainder-=step;
    }
    return offset;
  }
  return {advance,reset};
}
