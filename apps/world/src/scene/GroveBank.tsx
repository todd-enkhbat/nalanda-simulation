import { useFrame } from "@react-three/fiber";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as T from "three";
import { useStore } from "../store";
import { toWorld } from "../generate/placement";
import { buildStructures, stateAt, type Structure } from "../generate/structures";
import { buildPaths } from "../sim/paths";
import { meshHeight, waterStage } from "./terrain";
import { useArrival } from "../sim/arrival";

export function groveCourse() {
  const { year, dating, dayOfYear } = useStore.getState();
  const path = buildPaths(buildStructures(), year, dating).find((p) => p.kind === "tank")!.pts;
  const [b, a] = path.slice(-2).map(([x, z]) => new T.Vector3(x, 0, z));
  const dir = b.clone().sub(a).normalize(),
    right = new T.Vector3(-dir.z, 0, dir.x);
  const origin = a.clone().addScaledVector(dir, -7.4);
  origin.y = waterStage(dayOfYear) + 0.14;
  const place = (distance: number, side: number, y: number) => {
    const p = a.clone().addScaledVector(dir, distance).addScaledVector(right, side);
    p.y = meshHeight(p.x, p.z) + y;
    return p;
  };
  return { dir, origin, place, right };
}
function seeded() {
  let n = 2637;
  return () => (n = Math.imul(n, 16807) >>> 0) / 4294967296;
}

/** A row of paired vertices sweeps each blade from its shaded base.
 * The silhouette comes from its spine, with no alpha cards. */
function leaves(petal = false, broad = false) {
  const xyz: number[] = [],
    indices: number[] = [],
    colors: number[] = [];
  const random = seeded(),
    n = petal ? 23 : broad ? 9 : 12;
  const segments = petal ? 9 : broad ? 7 : 4;
  for (let i = 0; i < n; i++) {
    const a = i * 2.399 + random() * 0.36;
    const x = Math.cos(a),
      z = Math.sin(a),
      f = 1 - i / n;
    const high = petal ? 0.081 + 0.05 * (1 - f) : broad ? 0.22 + random() * 0.35 : 0.08 + random() * 0.24;
    const reach = petal ? 0.034 + 0.093 * f : broad ? 0.24 + 0.17 * random() : 0.054 + 0.158 * random();
    const base = petal ? 0.013 : random() * 0.067;
    const hue = random();
    for (let j = 0; j <= segments; j++) {
      const t = j / segments;
      const u = base + reach * t ** 1.6;
      const y = high * t + (broad ? 0.132 : petal ? -0.023 : 0.016) * Math.sin(Math.PI * t);
      const w = petal
        ? 0.033 * Math.sin(Math.PI * t) ** 0.74
        : broad
          ? 0.05 * Math.sin(Math.PI * t) ** 0.6
          : 0.008 * (1 - t ** 3);
      const start = xyz.length / 3;
      const color = petal
        ? new T.Color("#e79a80")
            .lerp(new T.Color("#fff0d5"), Math.sin(Math.PI * t) ** 0.5)
            .lerp(new T.Color("#ec8b97"), t ** 3)
        : new T.Color(broad ? "#172819" : "#283216").lerp(
            new T.Color(broad ? "#739553" : "#b6ae5c"),
            (0.45 + 0.55 * hue) * t,
          );
      for (const side of [-1, 0, 1]) {
        xyz.push(x * u + side * z * w, y + (petal ? 1 : -1) * Math.abs(side) * 0.28 * w, z * u - side * x * w);
        color
          .clone()
          .multiplyScalar(side === 0 ? 1.14 : 0.89)
          .toArray(colors, colors.length);
      }
      if (j) for (const k of [start, start + 1]) indices.push(k - 3, k, k - 2, k - 2, k, k + 1);
    }
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  geo.setAttribute("color", new T.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
const grasses = leaves(),
  broad = leaves(false, true),
  flower = leaves(true),
  stone = new T.IcosahedronGeometry(1, 0);
const tint = new T.MeshStandardMaterial({ roughness: 0.85, vertexColors: true, side: T.DoubleSide });
const clay = new T.MeshStandardMaterial({ color: "#907353", roughness: 0.68 });
const seeds = new T.SphereGeometry(0.018, 12, 8);

type Spot = { p: T.Vector3; angle: number; size: number };
function Plants({ points, geo }: { points: Spot[]; geo: T.BufferGeometry }) {
  const ref = useRef<T.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = ref.current,
      matrix = new T.Matrix4(),
      scale = new T.Vector3();
    points.forEach(({ p, angle, size }, i) => {
      scale.set(size, geo === stone ? 0.37 * size : size, geo === stone ? 0.74 * size : size);
      m.setMatrixAt(i, matrix.makeRotationY(angle).scale(scale).setPosition(p));
      m.setColorAt(i, new T.Color().setScalar(0.65 + 0.45 * Math.sin(angle * 0.5)));
    });
    m.instanceMatrix.needsUpdate = true;
    m.instanceColor!.needsUpdate = true;
    m.computeBoundingSphere();
  }, [points, geo]);
  return <instancedMesh ref={ref} args={[geo, geo === stone ? clay : tint, points.length]} receiveShadow />;
}

// Reuse the same ground assets around the other approaches. Each gate
// owns one batch and only submits it when the visitor is close enough.
export function GateGardens() {
  const year=useStore(s=>s.year), dating=useStore(s=>s.dating), mode=useStore(s=>s.mode);
  const ranges=useMemo(()=>buildStructures().filter(s=>s.plan && stateAt(s,year,dating).state!=="absent"),[year,dating]);
  if(mode!=="reconstruction")return null;
  return <>{ranges.map(range=><GateGarden key={range.id} range={range}/>)}</>;
}
function GateGarden({range}:{range:Structure}){
  const quality=useStore(s=>s.quality);
  const group=useRef<T.Group>(null!);
  const data=useMemo(()=>{
    const r=seeded();
    for(let i=0;i<Math.abs(Math.round(range.z));i++)r();
    const plan=range.plan!;
    const world=(x:number,z:number,height=0)=>{
      const p=toWorld(range,plan.hallFront+x,z);
      return new T.Vector3(p.x,meshHeight(p.x,p.y)+height,p.y);
    };
    const centre=world(-9,0);
    const grass:Spot[]=[],herbs:Spot[]=[],gravel:Spot[]=[];
    const n=quality==="low"?460:quality==="medium"?950:1600;
    for(let i=0;i<n;i++){
      const avenue=i%2===0, side=i%4<2?1:-1;
      const along=avenue ? r()*39-19.5 : r()*13.2+2.35;
      if(avenue && Math.abs(along)<3.2)continue;
      const edge=2.04+.26*Math.sin(along*1.6)+r()**1.8*2.38;
      const spot=(width:number,size:number)=>({
        p:avenue?world(-17.7+width*side,along,-.024):world(-along,side*width,-.024),
        angle:6.283*r(),size
      });
      grass.push(spot(edge,.5+r()*1.06));
      if(i%8===1 || i%8===4)herbs.push(spot(edge+.85,.53+r()*.97));
      if(i%3===0)gravel.push(spot(.75+r()*1.52,.034+r()*.067));
    }
    return {centre,grass,herbs,gravel,world};
  },[range,quality]);
  useFrame(({camera})=>{
    if(!group.current)return;
    group.current.visible=camera.position.distanceToSquared(data.centre)<(quality==="low"?29:45)**2;
  });
  return <group ref={group}>
    <Plants points={data.grass} geo={grasses}/><Plants points={data.herbs} geo={broad}/><Plants points={data.gravel} geo={stone}/>
    <GateLight range={range}/>
  </group>;
}

function GateLight({range}:{range:Structure}){
  const dust=useRef<T.Points>(null!);
  const {air,sun}=useMemo(()=>{
    const random=seeded(),plan=range.plan!;
    const air=new T.BufferGeometry(),sun=new T.BufferGeometry();
    const motes:number[]=[],uv:number[]=[],verts:number[]=[],ids:number[]=[];
    for(let j=0;j<18;j++){
      // Shafts through the road canopy, the gate and the open court.
      const x=plan.hallFront+(j<7?-18+random()*3:j<13?-4-random()*8:9+random()*4);
      const z=j<7?-15+j*5+random()*2:j<13?random()*7-3.5:random()*16-8;
      const w=.23+.8*random();
      const h=j<13?0:plan.L0;
      for(const y of [0,1])for(const side of [-1,1]){
        const d=w*side*(1-y*.38);
        verts.push(x+y*3.5+d*.68,h+y*(j<13?6:3.7),z+y*1.6-d*.76);
        uv.push(side,y);
      }
      const i=j*4;
      ids.push(i,i+1,i+2,i+2,i+1,i+3);
      for(let k=0;k<27;k++)motes.push(x+random()*4-1,h+.1+3*random(),z+random()*5-2.5);
    }
    air.setAttribute("position",new T.Float32BufferAttribute(motes,3));
    sun.setAttribute("position",new T.Float32BufferAttribute(verts,3));
    sun.setAttribute("uv",new T.Float32BufferAttribute(uv,2));
    sun.setIndex(ids);return {air,sun};
  },[range]);
  const uniforms=useMemo(()=>({intensity:{value:0}}),[]);
  useFrame(({clock})=>{
    if(!dust.current)return;
    const {hour,weather}=useStore.getState(), ss=T.MathUtils.smoothstep;
    const light=ss(hour,5.8,7.05)*(1-ss(hour,8.8,11))*(weather==="rain"?0:1);
    uniforms.intensity.value=.13*light;
    const t=clock.elapsedTime;
    dust.current.position.set(.115*Math.sin(t*.32),.086*Math.sin(t*.83),.077*Math.cos(t*.44));
    (dust.current.material as T.PointsMaterial).opacity=light*.72;
  });
  return <group position={[range.x,0,range.z]} rotation-y={range.rot*Math.PI/180}>
    <points geometry={air}>
      <pointsMaterial color={[2.51,1.77,.79]} size={.0065} blending={T.AdditiveBlending} transparent depthWrite={false}/>
    </points>
    <mesh geometry={sun}>
      <shaderMaterial uniforms={uniforms} side={T.DoubleSide} transparent depthWrite={false} blending={T.AdditiveBlending}
        vertexShader="varying vec2 at; varying float fade;void main(){at=uv;vec4 p=modelViewMatrix*vec4(position,1.);fade=smoothstep(1.,3.,-p.z)*(1.-smoothstep(11.,25.,-p.z));gl_Position=projectionMatrix*p;}"
        fragmentShader="uniform float intensity; varying vec2 at; varying float fade;void main(){float a=exp(-4.4*at.x*at.x)*sin(3.14159*at.y);gl_FragColor=vec4(1.,.67,.35,intensity*a*fade);}"/>
    </mesh>
  </group>;
}

export function GroveBank() {
  const quality = useStore((s) => s.quality);
  const group = useRef<T.Group>(null!);
  const data = useMemo(() => {
    const { place } = groveCourse(),
      random = seeded();
    const grass: Spot[] = [],
      herbs: Spot[] = [],
      gravel: Spot[] = [];
    const count = quality === "low" ? 750 : quality === "medium" ? 1470 : 2100;
    for (let i = 0; i < count; i++) {
      const d = random() * 25 - 4,
        s = i % 2 ? 1 : -1;
      const edge = 1.03 + 0.23 * Math.sin(d * 1.3) + random() ** 1.45 * 2.8;
      const spot = (distance: number, size: number) => ({
        p: place(d, distance * s, -0.012),
        angle: random() * 6.28,
        size,
      });
      grass.push(spot(edge, 0.5 + random() * 1.08));
      if (i % 7 === 0) herbs.push(spot(1.77 + random() * 3 + 0.3 * Math.sin(d), 0.4 + random() * 0.85));
      if (i % 4 === 0) gravel.push(spot(random() ** 0.4 * 1.47, 0.024 + random() * 0.054));
    }
    return { grass, herbs, gravel, centre: place(8, 0, 1) };
  }, [quality]);
  useFrame(({ camera }) => {
    group.current.visible = camera.position.distanceToSquared(data.centre) < 44 * 44;
  });
  return (
    <group ref={group}>
      <Plants points={data.grass} geo={grasses} />
      <Plants points={data.herbs} geo={broad} />
      <Plants points={data.gravel} geo={stone} />
    </group>
  );
}

/** Shallow water surrounding the first leaf, with curled lotus petals. */
export function Tank({ course, leaf }: { course: ReturnType<typeof groveCourse>; leaf: T.BufferGeometry }) {
  const pads = useMemo(() => {
    const random = seeded();
    return Array.from({ length: 31 }, (_, i) => {
      const p = course.origin
        .clone()
        .addScaledVector(course.dir, 0.41 + random() * 2.9)
        .addScaledVector(course.right, (i % 2 ? 1 : -1) * (0.36 + random() * 3.9));
      p.y -= 0.129 + random() * 0.018;
      return { p, s: 0.48 + random() * 0.95, a: random() * 6 };
    });
  }, [course]);
  return (
    <>
      {pads.map(({ p, s, a }, i) => (
        <group key={i} position={p} scale={s} rotation-y={a}>
          <mesh geometry={leaf} rotation-x={-Math.PI / 2} material={tint} />
          {i % 4 === 0 && (
            <>
              <mesh geometry={flower} material={tint} />
              <mesh geometry={seeds} position-y={0.043}>
                <meshStandardMaterial color="#f4b452" />
              </mesh>
            </>
          )}
        </group>
      ))}
    </>
  );
}

// Thin ribbons of dust below gaps in the canopy. Their direction is fixed
// relative to the path. Fog and depth testing let boughs break up the light.
export function MorningLight({ course, actor }: { course: ReturnType<typeof groveCourse>; actor: T.Object3D }) {
  const rim = useRef<T.DirectionalLight>(null!),
    dust = useRef<T.Points>(null!),
    shadow = useRef<T.Mesh>(null!);
  const { dir, right, place } = course;
  const { beams, motes } = useMemo(() => {
    const random = seeded(),
      positions: number[] = [],
      uv: number[] = [],
      indexes: number[] = [];
    for (let i = 0; i < 15; i++) {
      const bottom = place(i * 1.47, -1.98 + random() * 3.2, 0.05);
      const top = bottom.clone().addScaledVector(right, 4.2).addScaledVector(dir, 2.3);
      top.y += 6.2;
      const width = 0.14 + random() * 0.62;
      for (const h of [0, 1])
        for (const side of [-1, 1]) {
          const p = (h ? top : bottom).clone().addScaledVector(right, width * (h ? 0.5 : 1.15) * side);
          positions.push(...p.toArray());
          uv.push(side, h);
        }
      const j = i * 4;
      indexes.push(j, j + 1, j + 2, j + 2, j + 1, j + 3);
    }
    const beams = new T.BufferGeometry();
    beams.setAttribute("position", new T.Float32BufferAttribute(positions, 3));
    beams.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    beams.setIndex(indexes);
    const motes = new T.BufferGeometry();
    motes.setAttribute(
      "position",
      new T.Float32BufferAttribute(
        Array.from({ length: 420 }, () =>
          place(random() * 22 - 3, random() * 7 - 3.5, 0.14 + random() * 3.1).toArray(),
        ).flat(),
        3,
      ),
    );
    return { beams, motes };
  }, [course]);
  const elapsed = useRef(0);
  useFrame(({ clock }, delta) => {
    if (!useArrival.getState().playing) return;
    elapsed.current += Math.min(0.16, delta);
    const amount = 1 - T.MathUtils.smoothstep(elapsed.current, 10.1, 13.85);
    rim.current.intensity = 2.68 * amount;
    dust.current.position.y = 0.044 * Math.sin(clock.elapsedTime * 0.78);
    dust.current.position.x = 0.048 * Math.cos(clock.elapsedTime * 0.86);
    (dust.current.material as T.PointsMaterial).opacity = 0.75 * amount;
    shadow.current.position.copy(actor.position);
    shadow.current.position.y += 0.016;
    shadow.current.rotation.y = actor.rotation.y;
  });
  return (
    <>
      <directionalLight
        ref={rim}
        color="#ffd7a2"
        position={right.clone().multiplyScalar(4).addScaledVector(dir, 1.5).setY(2.1)}
      />
      <points ref={dust} geometry={motes}>
        <pointsMaterial color={[3.1, 2.12, 0.85]} size={0.011} transparent opacity={0.8} depthWrite={false} />
      </points>
      <mesh geometry={beams}>
        <shaderMaterial
          transparent
          depthWrite={false}
          blending={T.AdditiveBlending}
          side={T.DoubleSide}
          vertexShader="varying vec2 at; varying float fade;void main(){at=uv;vec4 p=modelViewMatrix*vec4(position,1.);fade=smoothstep(0.8,3.,-p.z)*(1.-smoothstep(9.,22.,-p.z));gl_Position=projectionMatrix*p;}"
          fragmentShader="varying vec2 at;varying float fade;void main(){float a=exp(-3.5*at.x*at.x)*sin(3.14159*at.y);gl_FragColor=vec4(1.,.61,.28,.082*a*fade);}"
        />
      </mesh>
      <mesh ref={shadow}>
        <planeGeometry args={[1.1, 1.65]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          side={T.DoubleSide}
          vertexShader="varying vec2 at;void main(){at=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,0.,position.y,1.);}"
          fragmentShader="varying vec2 at;void main(){gl_FragColor=vec4(.025,.012,.005,.71*pow(max(0.,1.-dot(at,at)),2.2));}"
        />
      </mesh>
    </>
  );
}
