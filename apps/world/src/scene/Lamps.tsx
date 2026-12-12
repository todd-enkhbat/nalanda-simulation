import { cellDesign } from "../study/cells";
import { cellAt } from "../sim/rooms";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { buildStructures, stateAt } from "../generate/structures";
import { sunVector } from "@nalanda/timeline";
import { toLocal, toWorld } from "../generate/placement";
import { vessel } from "../generate/furnishings";
import { useStore } from "../store";

/**
 * Small earthenware oil lamps beside the cell doors and before the shrine images, lit through the first and last
 * night watches (meditation, chanting before the image: Yijing). Lamp type by analogy with excavated terracotta lamps.
 */
export function Lamps() {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const hour = useStore(s => Math.floor(s.hour * 3600) / 3600);
  const day = useStore(s=>s.dayOfYear);
  const quality = useStore(s=>s.quality);
  const strength = 1-THREE.MathUtils.smoothstep(sunVector(day,hour).y,-.10,.12);
  const lit = strength > .015;
  const budget = quality === "high" ? 8 : quality === "medium" ? 5 : 3;
  const motion = useMemo(()=>window.matchMedia("(prefers-reduced-motion: reduce)"),[]);

  const pts = useMemo(() => {
    const out: THREE.Vector3[] = [];
    for (const s of buildStructures()) {
      const st = stateAt(s, year, dating).state;
      if (st !== "standing") continue;
      const r = (s.rot * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r);
      const w = (lx: number, lz: number, y: number) => new THREE.Vector3(s.x + lx * c + lz * sn, y, s.z - lx * sn + lz * c);
      const summit=s.templeAccess;
      if(summit?.summitY!==undefined && summit.summitSeatZ!==undefined) {
        for(const x of [-.91,.91]) out.push(w(x,summit.summitSeatZ-.29,summit.summitY+.52));
      }
      if(!s.plan) continue;
      const south=s.plan.doors.filter(d=>d.nz<-.9).sort((a,b)=>a.x-b.x);
      const keeperDoors=[south[Math.floor(south.length/3)],south[Math.floor(2*south.length/3)]];
      for (const [i,d] of s.plan.doors.entries()) {
        // A few small reading lights are staged on the unused end of the bed.
        // Their position is kept opposite the mat, clear of the walking aisle.
        for(const [level,y] of s.plan.floors.entries()){
          const {kind,side}=cellDesign(s.id,level,i);
          if(!"sch".includes(kind)||d.w<2.06)continue;
          const depth=s.plan.cellDepth+.39;
          const sideOffset=side*(Math.min(d.w-.3,2)*.5-.265);
          out.push(w(d.x-d.nx*depth+d.nz*sideOffset,d.z-d.nz*depth-d.nx*sideOffset,y+.45));
        }
        // in the jamb niche beside the door (L-shaped jamb niches are attested in 1A)
        out.push(w(d.x - d.nx * 0.15 + d.nz * 0.85, d.z - d.nz * 0.15 - d.nx * 0.85, s.plan.L0)); // on the floor beside the door
        if ((i%4===0 || keeperDoors.includes(d)) && s.plan.floors.length>1) out.push(w(d.x+d.nz*.85,d.z-d.nx*.85,s.plan.floors[1]));
      }
      if (s.plan.shrineX > s.plan.hx) out.push(w(s.plan.shrineX + .37, -0.9, s.plan.L0 + 0.9), w(s.plan.shrineX + .37, 0.9, s.plan.L0 + 0.9)); // on the pedestal
    }
    return out;
  }, [year, dating]);
  const oil=useRef<THREE.InstancedMesh>(null!), wick=useRef<THREE.InstancedMesh>(null!);
  const flame = useRef<THREE.InstancedMesh>(null!), bowl = useRef<THREE.InstancedMesh>(null!), halo = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    pts.forEach((p, i) => {
      bowl.current.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z));
      oil.current.setMatrixAt(i,m); wick.current.setMatrixAt(i,m);
      flame.current.setMatrixAt(i, m.makeTranslation(p.x+.084, p.y + 0.072, p.z));
      halo.current.setMatrixAt(i, m.makeTranslation(p.x+.084, p.y + 0.10, p.z));
    });
    bowl.current.instanceMatrix.needsUpdate = flame.current.instanceMatrix.needsUpdate = halo.current.instanceMatrix.needsUpdate = true;
    for (const mesh of [bowl.current, oil.current, wick.current, flame.current, halo.current]) {mesh.count=pts.length; mesh.instanceMatrix.needsUpdate=true; mesh.computeBoundingSphere();}
  }, [pts]);
  // real light from the lamps nearest the viewer (a handful of point lights that follow the camera)
  const camera = useThree((st) => st.camera);
  const lights = useRef<THREE.PointLight[]>([]);
  const last = useRef(-1);
  const activeLights = useRef(0);
  const inShrine = useRef(false);
  const inCell=useRef(false);
  const bounce=useRef<THREE.PointLight>(null!);
  const flameMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 8, 2.2), toneMapped: false }), []);
  useFrame(({ clock }) => {
    haloMat.uniforms.uF.value = strength;
    haloMat.uniforms.uT.value = motion.matches ? 0 : clock.elapsedTime;

    if (clock.elapsedTime - last.current > .22 || last.current === 0) {
      last.current = clock.elapsedTime;
      const shrine = buildStructures().find(s=>{
        if(!s.plan || s.plan.shrineX<=s.plan.hx || stateAt(s,year,dating).state!=="standing") return false;
        const v=toLocal(s,camera.position.x,camera.position.z);
        return v.x>s.plan.hx && v.x<s.plan.shrineX+2.5 && Math.abs(v.y)<3.4;
      });
      // Approximate reflected light from the open doorway and the floor below the lamps.
      // Confine this short-range fill to the occupied sanctum.
      inShrine.current = !!shrine;
      inCell.current=false;
      if(!shrine){
        for(const house of buildStructures()){
          const p=house.plan;
          if(!p||stateAt(house,year,dating).state!=="standing")continue;
          const local=toLocal(house,camera.position.x,camera.position.z);
          if(Math.abs(local.x)>p.hx||Math.abs(local.y)>p.hz)continue;
          const cell=cellAt(house,local.x,camera.position.y+.48,local.y);
          if(!cell)continue;
          const d=p.doors[cell.index];
          const src=toWorld(house,d.x-d.nx*1.46,d.z-d.nz*1.46);
          bounce.current.position.set(src.x,p.floors[cell.level]+1.75,src.y);
          inCell.current=true;
          break;
        }
      }
      if(shrine?.plan){
        const src=toWorld(shrine,shrine.plan.shrineX-2.1,.22);
        bounce.current.position.set(src.x,shrine.plan.L0+1.45,src.y);
      }
      const near = pts.filter(p=>p.distanceToSquared(camera.position)<81 && (!shrine ||
        toLocal(shrine,p.x,p.z).x>shrine.plan!.hx)).sort((a,b)=>a.distanceToSquared(camera.position)-b.distanceToSquared(camera.position));
      activeLights.current = Math.min(near.length, budget);
      for(let i=0;i<budget;i++) {
        const light=lights.current[i], point=near[i];
        if(!light) continue;
        if(point) light.position.set(point.x+.084,point.y+.18,point.z);
      }
    }
    // Keep the shader's light count stable when entering or leaving a room.
    // A new light count recompiles materials on the first frame of the turn.
    bounce.current.intensity = inShrine.current ? 1.3 + 6 * (1 - strength) : inCell.current ? .31+5.05*(1-strength) : 0;
    for (let i = 0; i < budget; i++) {
      const l = lights.current[i];
      if (!l) continue;
      if (i >= activeLights.current || !lit) { l.intensity = 0; continue; }
      const seed=l.position.x*2.31+l.position.z;
      const ripple=motion.matches?0:.045*Math.sin(clock.elapsedTime*7+seed)*Math.cos(clock.elapsedTime*4-seed);
      l.intensity=4.8*strength*(1+ripple);
    }
  });
  return (
    <>
      <instancedMesh ref={bowl} userData={{feature:"lamp"}} args={[BOWL, BOWL_MAT, Math.max(1, pts.length)]} />
      <pointLight ref={bounce} color="#ffe7c5" distance={5.2} decay={1.7} intensity={0}/>
      <instancedMesh ref={oil} userData={{feature:"lamp"}} args={[OIL,oilMat,Math.max(1,pts.length)]}/>
      <instancedMesh ref={wick} args={[WICK,wickMat,Math.max(1,pts.length)]}/>
      <instancedMesh ref={flame} args={[FLAME, flameMat, Math.max(1, pts.length)]} visible={lit} />
      {Array.from({ length: budget }, (_, i) => (
        <pointLight key={i} ref={(l) => { if (l) lights.current[i] = l; }} color="#ffa04a" distance={5.6} decay={1.7} visible={lit} intensity={0} />
      ))}
      <instancedMesh ref={halo} args={[HALO, haloMat, Math.max(1, pts.length)]} visible={lit} renderOrder={8} />
    </>
  );
}
const BOWL = vessel([[0,0],[.045,0],[.061,.009],[.096,.042],[.10,.052],[.093,.055],[.082,.047],[.063,.024],[0,.020]]);
// An oil pool sits below the lip. The pinched rim carries a dark wick.
const OIL = new THREE.CircleGeometry(.078,20).rotateX(-Math.PI/2).translate(0,.04,0);
const WICK = new THREE.CapsuleGeometry(.006,.042,3,6).rotateZ(-1.11).translate(.071,.052,0);
const oilMat = new THREE.MeshStandardMaterial({color:"#46341d",roughness:.16});
const wickMat = new THREE.MeshStandardMaterial({color:"#493221",roughness:1});
const BOWL_MAT = new THREE.MeshStandardMaterial({ color: "#7a4a2c", roughness: 0.9 });
const FLAME = new THREE.ConeGeometry(0.025, 0.09, 6).translate(0, 0.02, 0);
/** A soft camera-facing glow round each flame (a quad billboarded in the vertex shader, radial falloff). */
const HALO = new THREE.PlaneGeometry(.44, .52);
const haloMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  uniforms: { uF: { value: 1 }, uT:{value:0} },
  vertexShader: /* glsl */ `
    varying vec2 vUv; varying float brightness; uniform float uT;
    void main(){
      vUv = uv; brightness=.95+.05*sin(uT*6.+instanceMatrix[3].x)*sin(uT*9.+instanceMatrix[3].z);
      vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      c.xy += position.xy;
      gl_Position = projectionMatrix * c;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uF; varying vec2 vUv; varying float brightness;
    void main(){
      float d = length(vUv - 0.5) * 2.0;
      float g = exp(-d * d * 7.0) * 0.9 + exp(-d * 3.5) * 0.25;
      gl_FragColor = vec4(vec3(1.6, 0.85, 0.32) * g * uF * brightness, g);
    }`,
});
