import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number];
type Course = [level: number, projection: number];

/** A closed brick mass. Adjacent courses share an edge, including the underside of each offset. */
function profiledSolid(loopAt: (dy: number, projection: number) => Point[], courses: Course[], x: number, y: number, z: number) {
  const positions: number[] = [];
  const rings = courses.map(([dy, pr]) => loopAt(dy, pr).map(([u,v]) => [x+u,y+dy,z+v]));
  const n = rings[0].length;
  for (let j=1; j<rings.length; j++) {
    const lower = rings[j-1], upper = rings[j];
    for (let i=0; i<n; i++) {
      const next = (i+1)%n;
      positions.push(...lower[i],...upper[i],...lower[next], ...lower[next],...upper[i],...upper[next]);
    }
  }
  const bottom = rings[0], top = rings[rings.length-1];
  for (let i=0; i<n; i++) {
    const next = (i+1)%n;
    positions.push(x,bottom[i][1],z,...bottom[i],...bottom[next], x,top[i][1],z,...top[next],...top[i]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position",new THREE.Float32BufferAttribute(positions,3)); g.computeVertexNormals();
  return g;
}

/** Section of a corbelled brick terrace, from the broad basal offsets to the coping course.
 * The mid-field is a straight, battered wall. Relative profile sizes are reconstructed. */
export const terraceBatter = 0.35;
export const terraceFace = (span: number, height: number, dy: number) => span/2 - terraceBatter * dy/height;
export function templeTerrace(w: number, d: number, h: number, y: number, x=0, z=0) {
  const courses: Course[] = [[0,.26],[.065,.26],[.065,.21],[.13,.21],[.13,.12],[.17,.12],[.19,.07],[.20,.07],[.20,0],
    [.73,0],[.73,.045],[.755,.045],[.755,.085],[.78,.085],[.78,.13],[.805,.13],[.805,.19],[.847,.19],
    [.87,.12],[.885,.075],[.935,.075],[.935,.15],[.955,.15],[.955,.20],[1,.20]];
  return profiledSolid((dy,pr) => {
    const a=terraceFace(w,h,dy)+pr, b=terraceFace(d,h,dy)+pr;
    return [[-a,-b],[a,-b],[a,b],[-a,b]];
  }, courses.map(([f,pr]) => [h*f,pr]), x,y,z);
}

/** A projecting central bay on each side. A ring follows the returns as well as the flats. */
export const towerProjection = 0.26;
export function cornerShaft(w: number, h: number, registers: number, x: number, y: number, z: number) {
  const base = w/2, bay = w*.23;
  const outline = (_dy: number, p: number): Point[] => {
    const k=base+p, pr=towerProjection, b=bay+p;
    const side: Point[]=[[-k,-k],[-b,-k],[-b,-k-pr],[b,-k-pr],[b,-k]];
    const points: Point[]=[];
    for (let turn=0; turn<4; turn++) for (const [u,v] of side)
      points.push(turn===0?[u,v]:turn===1?[-v,u]:turn===2?[-u,-v]:[v,-u]);
    return points;
  };
  const courses: Course[]=[[0,.17],[.12,.17],[.12,.11],[.22,.11],[.22,.05],[.29,.05],[.29,0]];
  const height=(h-.29)/registers;
  for(let i=0; i<registers; i++) {
    const start=.29+i*height;
    for(const [f,pr] of [[.77,0],[.77,.045],[.80,.045],[.80,.10],[.835,.10],[.845,.145],[.90,.145],[.93,.065],[.96,.065],[.96,.11],[1,.11]] as Course[])
      courses.push([start+f*height,pr]);
    if(i<registers-1) courses.push([start+height,0]);
  }
  return profiledSolid(outline,courses,x,y,z);
}

export type PanelPose = "seated"|"preaching"|"standing";
export type TemplePanels = Record<PanelPose, THREE.Matrix4[]>;

type SculptedPanel = { frame: THREE.BufferGeometry; clay: THREE.BufferGeometry; sculpture: THREE.BufferGeometry };
const panels = new Map<string,SculptedPanel>();
const oval = (x:number,y:number,z:number,rx:number,ry:number,rz:number,segments=12) =>
  new THREE.SphereGeometry(1,segments,8).scale(rx,ry,rz).translate(x,y,z);
const cuboid = (x:number,y:number,z:number,w:number,h:number,d:number) =>
  new THREE.BoxGeometry(w,h,d).translate(x,y,z);
function limb(a: [number,number,number], b: [number,number,number], r: number, s: number) {
  const v = new THREE.Vector3(...b).sub(new THREE.Vector3(...a));
  const shape = new THREE.CylinderGeometry(s,r,v.length(),9,1);
  shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize()));
  return shape.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);
}
function combine(gs: THREE.BufferGeometry[]) {
  const uniform = gs.map(g=>{ const n=g.index?g.toNonIndexed():g; return n; });
  return mergeGeometries(uniform,false)!;
}

/** The front opens toward +Z. A continuous clay back extends into the parent masonry; the halo is vertical.
 * Seated, preaching and standing postures are schematic readings of the excavation descriptions. */
export function devotionalPanel(pose: PanelPose): SculptedPanel {
  const existing=panels.get(pose);
  if(existing) return existing;
  const opening=.42, spring=.83;
  const silhouette = new THREE.Shape();
  silhouette.moveTo(-opening,0); silhouette.lineTo(opening,0); silhouette.lineTo(opening,spring);
  silhouette.absarc(0,spring,opening,0,Math.PI,false); silhouette.closePath();
  const backing = new THREE.ExtrudeGeometry(silhouette,{depth:.32,steps:1,bevelEnabled:false,curveSegments:12}).translate(0,.03,-.29);
  const arch = new THREE.Shape();
  arch.absarc(0,spring,opening+.095,0,Math.PI,false);
  arch.lineTo(-opening,spring); arch.absarc(0,spring,opening,Math.PI,0,true); arch.closePath();
  const frame=[new THREE.ExtrudeGeometry(arch,{depth:.22,bevelEnabled:false,curveSegments:12}).translate(0,.03,-.07),
    cuboid(0,.05,.018,1.07,.10,.23), cuboid(0,.102,.081,.90,.06,.32),
    cuboid(0,.129,.113,.73,.050,.39)];
  for(const sx of [-1,1]) {
    const x=sx*(opening+.046);
    frame.push(cuboid(x,.23,.018,.135,.16,.20),cuboid(x,.52,.018,.09,.51,.16),
      cuboid(x,.748,.028,.12,.060,.20),cuboid(x,.81,.023,.15,.085,.22));
  }
  const standing=pose==="standing", headY=standing?.924:.797, torsoY=standing?.67:.55;
  const clay: THREE.BufferGeometry[]=[backing];
  const figure: THREE.BufferGeometry[]=[
    oval(0,.192,.091,.32,.062,.155), oval(0,.235,.117,.286,.052,.143),
    oval(0,headY+.016,.035,.185,.206,.029,18), // the nimbus stands behind the head
    oval(0,torsoY,.142,.132,standing?.172:.149,.089),oval(0,torsoY+.10,.13,.171,.084,.078),
    oval(0,headY-.087,.145,.064,.081,.06),
    oval(0,headY,.155,.094,.127,.085,14), oval(0,headY+.073,.129,.092,.069,.084),
    oval(0,headY+.129,.132,.048,.051,.048),oval(0,headY-.002,.233,.023,.035,.023),
    oval(0,headY-.052,.228,.033,.009,.010),
  ];
  // A carved lotus ring on the bearing plinth; petal shoulders run into the round base.
  for(let i=0;i<9;i++) {
    const a=Math.PI*(i+.5)/9;
    figure.push(oval(.282*Math.cos(a),.219,.102+.124*Math.sin(a),.043,.041,.022,8));
  }
  const faceDetailsStart=figure.length;
  for(const sx of [-1,1]) {
    figure.push(oval(sx*.09,headY-.023,.146,.020,.047,.022),
      oval(sx*.04,headY+.017,.225,.027,.006,.012),
      oval(sx*.039,headY+.039,.218,.031,.010,.013));
    if(standing) {
      figure.push(limb([sx*.064,.53,.141],[sx*.065,.285,.153],.073,.048),
        oval(sx*.067,.267,.173,.061,.029,.055));
    } else {
      figure.push(oval(sx*.124,.302,.144,.161,.076,.111),
        limb([sx*.224,.30,.182],[-sx*.070,.329,.238],.053,.032));
    }
    const elbow: [number,number,number]=[sx*.172,torsoY-.015,.180];
    const hand: [number,number,number] = pose==="preaching"?[sx*.043,torsoY+.057,.236]:
      standing?[sx*.155,torsoY-.17,.170]:[sx*.038,.392,.235];
    figure.push(limb([sx*.131,torsoY+.099,.151],elbow,.049,.038),limb(elbow,hand,.037,.026),oval(...hand,.035,.026,.037));
  }
  // The sloping fold crosses the chest and continues to the near knee.
  figure.push(limb([-.101,torsoY+.097,.185],[.084,torsoY-.085,.198],.014,.018));
  // Shallow incision and contact colour gives small relief legibility in full sun. The
  // colours modulate one clay finish, without assigning historical pigments to a figure.
  figure.forEach((g,part)=>{
    const p=g.getAttribute("position"),nor=g.getAttribute("normal"),colors=[];
    for(let i=0;i<p.count;i++){
      const yy=p.getY(i), zz=p.getZ(i), nx=nor.getX(i),ny=nor.getY(i),nz=nor.getZ(i);
      const halo=part===2, hair=part===7||part===8;
      const edge=Math.max(0,Math.min(1,(zz-.055)/.15));
      const groove=yy>headY-.075 && yy<headY+.06 && zz>.213 && part>=faceDetailsStart;
      const value=(halo?.54:hair?.62:groove?.66:1)*(.56+.42*edge)*(.80+.20*Math.max(-.7,Math.min(1,.27*nx+.63*ny+.30*nz)));
      colors.push(value,value*.965,value*.93);
    }
    g.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  });
  const panel = {frame:combine(frame),clay:combine(clay),sculpture:combine(figure)};
  panels.set(pose,panel); return panel;
}

/** Reduced relief for views from across the enclosure. Seat, shoulders, head and halo retain their silhouette. */
const distantFigures=new Map<PanelPose,THREE.BufferGeometry>();
export function distantSculpture(pose:PanelPose) {
  const stored=distantFigures.get(pose);
  if(stored) return stored;
  const raised=pose==="standing";
  const parts=[
    [0,.20,.11,.30,.077,.14],[0,raised?.63:.33,.14,raised?.11:.25,raised?.32:.09,.11],
    [0,raised?.72:.57,.14,.15,.17,.09],[0,raised?.93:.80,.13,.096,.13,.085],
    [0,raised?.95:.82,.03,.18,.21,.026],
  ].map(([x,y,z,w,h,d])=>new THREE.SphereGeometry(1,8,5).scale(w,h,d).translate(x,y,z));
  const geometry=combine(parts),n=geometry.getAttribute("normal"),colors=[];
  for(let i=0;i<n.count;i++){const tone=.65+.14*n.getY(i)+.09*n.getZ(i);colors.push(tone,tone*.97,tone*.94);}
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));
  distantFigures.set(pose,geometry);
  return geometry;
}
