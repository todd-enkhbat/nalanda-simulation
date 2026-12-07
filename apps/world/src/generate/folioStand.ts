import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const standFeet=[[-.25,-.13],[.25,-.13],[-.25,.13],[.25,.13]] as const;
const tilt=-.25, centre=.36, topDepth=.04;

function bookLayer(width:number,thickness:number,depth:number,offset:number) {
  return new THREE.BoxGeometry(width,thickness,depth).translate(0,offset,0).rotateX(tilt).translate(0,centre,0);
}

/** The leg heads, boards and leaf stack all bear on the same tilted desk plane. */
export function folioStand() {
  const legs=standFeet.map(([x,z])=>{
    const underside=centre-topDepth/(2*Math.cos(tilt))-Math.tan(tilt)*z;
    const leg=new THREE.CylinderGeometry(.022,.028,1,8);
    const p=leg.getAttribute("position");
    for(let i=0;i<p.count;i++) {
      const upper=p.getY(i)>0;
      p.setY(i,upper ? underside-Math.tan(tilt)*p.getZ(i) : 0);
    }
    leg.computeVertexNormals();
    return leg.translate(x,0,z).toNonIndexed();
  });
  for(const z of [-.13,.13]) legs.push(new THREE.BoxGeometry(.54,.03,.025).translate(0,.08,z).toNonIndexed());
  return {
    legs:mergeGeometries(legs)!,
    top:bookLayer(.62,topDepth,.36,0),
    boards:bookLayer(.5,.025,.09,topDepth/2+.025/2),
    leaves:bookLayer(.48,.03,.08,topDepth/2+.025+.03/2),
  };
}
