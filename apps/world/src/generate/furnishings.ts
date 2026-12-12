import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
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
/** Illustrated comparanda. A returned lip and inner wall keep the mouth
 * hollow even at eye level. A narrow slip line follows the thrown profile. */
export function thrown(kind:"pot"|"pot2"|"bowl") {
  const shape = {
    pot:[[0,0],[.062,0],[.068,.008],[.069,.017],[.108,.054],[.128,.091],[.134,.128],[.131,.153],[.125,.17],[.107,.191],[.084,.207],[.057,.22],[.046,.237],[.044,.282],[.053,.289],[.057,.302],[.054,.31],[.044,.312],[.037,.301],[.034,.239],[.06,.21],[.109,.165],[.121,.119],[.101,.067],[.055,.022],[0,.022]],
    pot2:[[0,0],[.095,0],[.098,.012],[.107,.024],[.137,.05],[.163,.097],[.167,.134],[.161,.178],[.141,.211],[.11,.234],[.103,.255],[.115,.264],[.116,.279],[.112,.285],[.1,.287],[.093,.272],[.091,.25],[.125,.208],[.152,.145],[.148,.091],[.099,.041],[.07,.023],[0,.023]],
    bowl:[[0,0],[.048,0],[.048,.008],[.06,.015],[.086,.037],[.104,.063],[.111,.086],[.111,.105],[.106,.109],[.102,.104],[.1,.082],[.093,.061],[.077,.041],[.052,.023],[.022,.018],[0,.018]]
  }[kind];
  const profile=vessel(shape,kind==="bowl"?20:24);
  const p=profile.attributes.position, colors=new Float32Array(p.count*3);
  const clay=new THREE.Color(kind==="pot"?"#b7653a":kind==="pot2"?"#945332":"#514039");
  for(let i=0;i<p.count;i++) {
    const a=Math.atan2(p.getX(i),p.getZ(i)),y=p.getY(i);
    const k=i%shape.length;
    const variation=1+.009*Math.sin(3*a+8*y)+.004*Math.cos(a*7);
    p.setXYZ(i,p.getX(i)*variation,y*(1+.004*Math.sin(a*5)),p.getZ(i)*variation);
    const slip=kind==="pot"?k===10||k===14:kind==="pot2"?k===8:k===8;
    const dark=k>shape.length*.63 ? .51+.32*y/.31 : .7+.34*Math.min(1,y/.17);
    clay.clone().multiplyScalar((slip?1.49:1)*dark*(.96+.043*Math.sin(18*a+y*41))).toArray(colors,3*i);
  }
  profile.setAttribute("color",new THREE.BufferAttribute(colors,3));
  profile.computeVertexNormals();
  return profile;
}

export function rolledCloth() {
  const parts:Piece[]=[];
  const core=new THREE.CylinderGeometry(.092,.092,.67,32,20).rotateZ(Math.PI/2);
  const p=core.attributes.position;
  for(let i=0;i<p.count;i++){
    const a=p.getX(i), b=1+(.032*Math.sin(a*43)+.018*Math.sin(a*99))*Math.sin((a+.335)*Math.PI/.67)-.034*Math.exp(-(((Math.abs(a)-.191)/.045)**2));
    p.setY(i,p.getY(i)*b*.94);
    p.setZ(i,p.getZ(i)*b);
  }
  core.computeVertexNormals();
  parts.push([core,"#9d522c"]);
  for(const x of [-.305,-.295,.295,.305]){
    parts.push([new THREE.TorusGeometry(.093,.0035,4,24).rotateY(Math.PI/2).scale(1,.94,1).translate(x,0,0),"#d39a62"]);
  }
  for (const sign of [-1,1]) {
    for(const x of [.182,.201]) parts.push([new THREE.TorusGeometry(.094,.006,4,16).rotateY(Math.PI/2).translate(x*sign,0,0),"#6d3b20"]);
    const spiral=new THREE.CatmullRomCurve3(Array.from({length:78},(_,i)=>{
      const a=i*.36,r=.009+.001045*i;
      return new THREE.Vector3(sign*(.3355+.001*Math.cos(a*3)),r*Math.cos(a)*.94,r*Math.sin(a));
    }));
    parts.push([new THREE.TubeGeometry(spiral,94,.0047,5), "#8b431f"]);
    parts.push([new THREE.TubeGeometry(spiral,94,.002,4).translate(sign*.004,.001,.003),"#d38a52"]);
  }
  return joined(parts);
}

export function folioPacket(open=false) {
  const p:Piece[]=[];
  for(let i=0;i<11;i++)p.push([plank(.497-(i%2)*.005,.005,.105,.0015*Math.sin(i*9),.012+i*.00525,0)
    .rotateY(Math.sin(i*1.73)*.008),["#bd9256","#e2bf7d","#ceb070","#a97941"][i%4]]);
  const wood="#8e4222";
  for(const y of open?[0]:[0,.07]){
    p.push([new RoundedBoxGeometry(.52,.012,.121,1,.0027).translate(0,y+.006,0),wood]);
    for(const z of [-.06,.06]) p.push([plank(.499,.002,.002,0,y+.005,z),"#dba45e"]);
  }
  const top=open?.071:.086;
  for(const x of [-.146,.146]){
    const around=[[-.062,.004],[-.062,top-.006],[-.055,top],[.055,top],[.062,top-.006],[.062,.004],[.054,.002],[-.054,.002]];
    const cord=new THREE.CatmullRomCurve3(around.map(([z,y])=>new THREE.Vector3(x,y,z)),true,"catmullrom",.1);
    p.push([new THREE.TubeGeometry(cord,24,.0027,5,true),"#562d1c"]);
    if(!open)p.push([new THREE.TorusGeometry(.006,.002,6,9).rotateX(Math.PI/2).translate(x,top,.008),"#7c431d"]);
  }
  return joined(p);
}

/** The displayed top leaf has pierced binding holes. UVs map to the Met
 * tabletop crop, retained as a comparative image rather than invented script. */
export function writtenLeaf() {
  const s=new THREE.Shape();
  s.moveTo(-.246,-.047);s.lineTo(.247,-.046);s.lineTo(.249,.047);s.lineTo(-.244,.049);s.closePath();
  for(const x of [-.146,.146]){
    const hole=new THREE.Path();hole.absarc(x,0,.006,0,2*Math.PI,true);s.holes.push(hole);
  }
  const leaf=new THREE.ShapeGeometry(s,10);
  const p=leaf.attributes.position, uv=leaf.attributes.uv;
  for (let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/.498+.5,p.getY(i)/.096+.5);
  return leaf.rotateX(-Math.PI/2).translate(0,.0701,0);
}

export function lowStand() {
  const p:Piece[]=[[new RoundedBoxGeometry(.64,.038,.35,1,.006).translate(0,.201,0),"#965733"]];
  for(const x of [-.24,.24]){
    p.push([plank(.053,.182,.29,x,0,0),"#6a3c26"]);
    for(const z of [-.075,.075])p.push([new THREE.CylinderGeometry(.011,.011,.061,8).rotateZ(Math.PI/2).translate(x,.137,z),"#ad7650"]);
  }
  for(const z of [-.137,.137])p.push([plank(.45,.032,.018,0,.15,z),"#855439"]);
  for(const z of [-.175,.175]){
    p.push([plank(.613,.004,.0015,0,.198,z),"#c58e5d"]);
    for(const x of [-.242,.242])p.push([new THREE.CylinderGeometry(.006,.006,.005,9).rotateX(Math.PI/2).translate(x,.19,z),"#56311d"]);
  }
  return joined(p);
}
export function sleepingMat() {
  const p:Piece[]=[[plank(.96,.017,.75,0,0,0),"#a58759"]];
  for(let k=0;k<29;k++) p.push([plank(.96,.005,.017,0,.017,k*.025-.35),k%3?"#bea16c":"#ae915d"]);
  for(const x of [-.43,-.397,.397,.43]) p.push([plank(.018,.005,.75,x,.022,0),"#735237"]);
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
/** Surface texture in object space. Filter fine threads away at distance. */
export function handwork(kind:"wood"|"fibre"|"clay") {
  const mat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:kind==="clay"?.76:.93,
    side:kind==="fibre"?THREE.DoubleSide:THREE.FrontSide});
  mat.customProgramCacheKey=()=>"handwork-"+kind;
  mat.onBeforeCompile=sh=>{
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vLocal;")
      .replace("#include <begin_vertex>","#include <begin_vertex>\nvLocal=position;");
    const shade={
      wood:`float k=95.*(vLocal.z+.23*vLocal.y)+.76*sin(15.*vLocal.x+10.*vLocal.z)+.8*sin(56.*vLocal.z);
        float grain=.63+.12*sin(k*2.23)+.07*sin(2.*k+sin(k))+.12*grainLine(k*5.+2.*sin(k*3.));
        diffuseColor.rgb*=grain+.19*smoothstep(.185,.218,vLocal.y);`,
      fibre:`float across=vLocal.x*1590.;
        float along=(vLocal.y+vLocal.z)*1474.+.85*sin(across*.05);
        float twill=grainLine(across)*grainLine(along);
        diffuseColor.rgb*=.89+.11*twill+.042*grainLine(.14*across)+.035*grainLine(along*.18);`,
      clay:`diffuseColor.rgb*=.93+.12*grainLine(vLocal.y*693.)+.08*grainLine(vLocal.y*319.+sin(vLocal.x*25.));`
    };
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vLocal;\nfloat grainLine(float a){return sin(a)*(1.-smoothstep(.4,3.,fwidth(a)));}")
      .replace("#include <color_fragment>","#include <color_fragment>\n"+shade[kind]);
  };
  return mat;
}
export const colouredSurface=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.86});

/** A conjectural hanging garment. The panel runs from the short fold
 * against the wall over a peg rail and down to the loose, longer edge. */
export function dryingRobe() {
  const parts:Piece[]=[];
  const cloth=new THREE.PlaneGeometry(1,1,52,39);
  const {position:p,uv}=cloth.attributes;
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i),t=3.8*v;
    const angle=Math.min(Math.PI,Math.max(0,(t-1)*Math.PI/.3));
    const drop=.42*Math.max(0,1-t)+.36*Math.max(0,t-1.3);
    const flow=Math.sin(35*u+.8*drop)+.24*Math.sin(69*u+2*drop);
    const x=(u-.5)*(.71+.073*drop)+.04*drop*Math.cos(u*7);
    const y=1.72-drop+.042*Math.sin(angle)-drop*(.048*Math.sin(5*u)+.017*Math.cos(23*u));
    const z=.112-.049*Math.cos(angle)+Math.min(1,drop*3.45)*(.022*flow+.032*drop+.012*Math.sin(drop*12+u*6));
    p.setXYZ(i,x,y,z);
  }
  // Reverse the plane's downward-running V for a forward-facing long fold.
  const indices=cloth.index!;
  for(let i=0;i<indices.count;i+=3){
    const tmp=indices.getX(i);
    indices.setX(i,indices.getX(i+1));indices.setX(i+1,tmp);
  }
  cloth.computeVertexNormals();
  parts.push([cloth,"#ac522b"]);
  parts.push([new THREE.CylinderGeometry(.026,.026,1.03,12).rotateZ(Math.PI/2).translate(0,1.72,.112),"#734127"]);
  for(const x of [-.435,.435])parts.push([new THREE.CylinderGeometry(.025,.033,.164,10).rotateX(Math.PI/2).translate(x,1.69,.08),"#68321e"]);
  const clothVertices=cloth.index!.count;
  const joinedRobe=joined(parts);
  const {color,uv:flat,position}=joinedRobe.attributes;
  // Bindings follow the cloth round the rail.
  for(let i=0;i<clothVertices;i++){
    const u=flat.getX(i),v=flat.getY(i);
    const edge=Math.min(u,1-u,v,1-v);
    const fold=.91+.13*Math.sin(35*u+1.2*v)+.05*Math.sin(69*u+v);
    const band=edge<.008?.57:edge<.021?1.34:edge<.033?.78:1;
    const tint=fold*band*(.67+.33*THREE.MathUtils.smoothstep(position.getZ(i),.06,.17));
    for(let k=0;k<3;k++)color.setComponent(i,k,color.getComponent(i,k)*tint);
  }
  return joinedRobe;
}

/** A worn plaster skirt. The small return and two narrow pigment bands
 * share a mesh across all rooms. Width is set in each instance's matrix. */
export function dado() {
  const parts:Piece[]=[];
  for(const [y,h,depth,col] of [
    [0,.075,.035,"#81513b"],[.075,.924,.013,"#d7bd92"],
    [.999,.016,.014,"#934227"],[1.015,.021,.013,"#d7bd92"],
    [1.036,.047,.014,"#803925"],[1.083,.056,.013,"#dec79e"],
  ] as const) parts.push([plank(1,h,depth,0,y,depth*.5),col]);
  const joinedWall=joined(parts);
  const {position:p,color,uv}=joinedWall.attributes;
  for(let i=0;i<p.count;i++){
    const y=p.getY(i),x=p.getX(i);
    const shade=.66+.34*Math.min(1,y*1.15);
    uv.setXY(i,x*1.55+.5,y*.58);
    for(let j=0;j<3;j++)color.setComponent(i,j,color.getComponent(i,j)*shade);
  }
  return joinedWall;
}

/** Small rounded chamfers break up the hard silhouette at the threshold. */
export function doorReturn() {
  const parts:Piece[]=[];
  for(const side of [-1,1]){
    for(const [w,h,y,depth,color] of [
      [.057,2.31,1.16,.054,"#6f3923"],[.095,.105,.056,.077,"#8c562e"],
      [.086,.035,.14,.071,"#ad7847"],[.091,.039,2.23,.072,"#ad7847"]
    ] as const)parts.push([new RoundedBoxGeometry(w,h,depth,1,.007).translate(side*.58,y,0),color]);
  }
  parts.push([new RoundedBoxGeometry(1.29,.086,.074,1,.01).translate(0,2.31,0),"#77472b"]);
  return joined(parts);
}

/** A shallow pool of ambient occlusion at the foot of small objects.
 * Kept separate from the actual objects so it never intercepts a click. */
export function contactPatch(){
  const geo=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2);
  return geo.translate(0,.006,0);
}
