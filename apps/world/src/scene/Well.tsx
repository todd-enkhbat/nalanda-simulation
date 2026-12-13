import { useStore } from "../store";
import {contactSound} from "../sim/audio";
import { useStudy } from "../study/state";
import { useFrame } from "@react-three/fiber";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { bore, waterDepth } from "../generate/well";
import { vessel } from "../generate/furnishings";
import type { MonasteryPlan } from "../generate/structures";

function rope(points: THREE.Vector3[], radius: number) {
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), points.length, radius, 6, false);
}
function binding() {
  const loops = [-1.1, 0, 1.1].map((x) =>
    rope(
      Array.from({ length: 85 }, (_, i) => {
        const a = (i * Math.PI) / 8;
        return new THREE.Vector3(x + (i - 42) * 0.0021, 1.875 + 0.113 * Math.cos(a), 0.113 * Math.sin(a));
      }),
      0.014,
    ),
  );
  const coil = rope(
    Array.from({ length: 151 }, (_, i) => {
      const a = i * 0.26,
        r = 0.14 + 0.0008 * i;
      return new THREE.Vector3(-1.58 + r * Math.cos(a), 0.016 + 0.002 * Math.sin(2 * a), 0.22 + r * Math.sin(a));
    }),
    0.014,
  );
  return mergeGeometries([...loops, coil])!;
}
const coils = binding(),
  jar = vessel([
    [0, 0],
    [0.05, 0],
    [0.126, 0.059],
    [0.145, 0.142],
    [0.132, 0.215],
    [0.109, 0.232],
    [0.115, 0.255],
    [0.087, 0.258],
    [0.082, 0.234],
    [0.116, 0.195],
    [0.118, 0.114],
    [0.077, 0.049],
    [0, 0.023],
  ]);
// Three strands over a short loop that grips the jar below its lip.
const cable = mergeGeometries([
  ...[0, 1, 2].map((n) =>
    rope(
      Array.from({ length: 269 }, (_, i) => {
        const t = i / 268,
          a = t * Math.PI * 68 + (n * Math.PI * 2) / 3;
        return new THREE.Vector3(0.007 * Math.cos(a), -1.86 * t, 0.007 * Math.sin(a));
      }),
      0.008,
    ),
  ),
])!;
const sling = mergeGeometries([
  ...[-1, 1].map((sign) =>
    rope(
      [
        [0, -1.85],
        [0.034, -1.92],
        [0.098, -2.016],
        [0.115, -2.089],
      ].map(([x, y]) => new THREE.Vector3(sign * x, y, 0)),
      0.009,
    ),
  ),
  ...[0, 0.013].map((d) =>
    new THREE.TorusGeometry(0.114, 0.009, 5, 32).rotateX(Math.PI / 2).translate(0, -2.095 + d, 0),
  ),
])!;
const feature = { feature: "well" };

// The upright vessel's cavity stays dark below the returned lip.
const profile = jar.attributes.position;
const pigment = new Float32Array(profile.count * 3);
for (let i = 0; i < profile.count; i++) {
  const k = i % 13,
    y = profile.getY(i);
  const color = new THREE.Color(k >= 8 ? "#593925" : k === 4 ? "#dfac72" : "#9a5435");
  color.multiplyScalar(0.27 + 0.68 * THREE.MathUtils.smoothstep(y, 0, 0.25)).toArray(pigment, i * 3);
}
jar.setAttribute("color", new THREE.BufferAttribute(pigment, 3));

const reflection = new THREE.ShaderMaterial({
  uniforms: { t: { value: 0 }, day:{value:1} },
  vertexShader: `varying vec2 p;
    void main(){p=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `varying vec2 p;
    uniform float t,day;
    void main(){
      float r=length(p), ripple=sin(54.*r-7.*t)*.018+sin(p.y*42.+p.x*15.+t)*.023;
      float light=1.-smoothstep(.12,.45,length(p-vec2(-.12,.15))+ripple);
      vec3 water=mix(vec3(.018,.041,.033),vec3(.096,.145,.13),light);
      water*=.08+.92*(1.-smoothstep(.18,1.,r+ripple));
      // Fragment position in the throat of the well. Break the reflected
      // opening into bands, strongest on the sunward lip of a ripple.
      float caustic=pow(max(0.,cos(74.*r-4.8*t+6.*ripple)),10.);
      float vault=1.-smoothstep(.37,.42, length(p+vec2(.18,-.14))+ripple);
      water+=vec3(.18,.25,.28)*vault*(.34+caustic*.82);
      water+=vec3(.32,.21,.08)*caustic*(1.-smoothstep(.56,.92,r));
      gl_FragColor=vec4(water*mix(.11,1.,day),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** The apparatus, its motion and water level are curatorial conjecture.
 * Only the opening and masonry persist after the inhabited phase. */
export function Well({ plan, standing, station }: { plan: MonasteryPlan; station: boolean; standing: boolean }) {
  const drips=useRef<THREE.InstancedMesh>(null);
  const drop=useMemo(()=>new THREE.Matrix4(),[]);
  const cord = useRef<THREE.Group>(null),
    ring = useRef<THREE.Mesh>(null);
  const reduced = useMemo(() => matchMedia("(prefers-reduced-motion: reduce)"), []);
  const anchor = plan.well!;
  const line = useRef<THREE.Mesh>(null),
    bucket = useRef<THREE.Group>(null),
    fill = useRef<THREE.Mesh>(null);
  const elapsed = useRef(0),
    from = useRef(0);
  useFrame(({ clock }, dt) => {
    const t = reduced.matches ? 0 : clock.elapsedTime;
    reflection.uniforms.t.value = t;
    const h=useStore.getState().hour;
    reflection.uniforms.day.value=THREE.MathUtils.smoothstep(h,5,8)*(1-THREE.MathUtils.smoothstep(h,16,19));
    const state = station ? useStudy.getState().water : "empty";
    const last=elapsed.current;
    if (state === "drawing") {
      elapsed.current = reduced.matches ? 6 : elapsed.current + Math.min(0.1, dt);
      if (elapsed.current >= 6) useStudy.setState({ water: "drawn" });
    } else {
      elapsed.current = 0;
      from.current = state === "drawn" ? -0.61 : 0;
    }
    const u = elapsed.current,
      smooth = THREE.MathUtils.smoothstep;
    const submerged = waterDepth - 0.444 + 0.31;
    const lift =
      THREE.MathUtils.lerp(from.current, submerged, smooth(u, 0, 2.42)) - (submerged + 0.61) * smooth(u, 2.92, 6);
    if (line.current && bucket.current && fill.current && cord.current) {
      line.current.scale.y = 1 + lift / 1.86;
      bucket.current.position.y = -lift;
      fill.current.visible = from.current < 0 || u > 2.8;
      if(u && !reduced.matches && ((last<2.14 && u>=2.14)||(last<3.37 && u>=3.37))){
        const p=bucket.current.getWorldPosition(new THREE.Vector3());
        contactSound("water",p,1.55);
      }
      const damp = 1 - 0.91 * smooth(lift, 0.15, submerged);
      cord.current.rotation.x = damp * 0.027 * Math.sin(t * 1.77);
      cord.current.rotation.z = damp * 0.059 * Math.sin(t * 1.97);
    }
    if(drips.current){
      const show=!reduced.matches && u>3.17 && u<5.98;
      drips.current.visible=show;
      if(show){
        for(let i=0;i<8;i++){
          const f=(u*.97+i*.387)%1;
          const y=-lift-2.29-4.9*f*f;
          const r=y>-waterDepth?.006:0;
          drips.current.setMatrixAt(i,drop.makeScale(r,r*(2+f*6),r)
            .setPosition(.078*Math.sin(i*2.4),y,.112+.077*Math.cos(i*2.4)));
        }
        drips.current.instanceMatrix.needsUpdate=true;
      }
    }
    if (ring.current) {
      const splash = u > 2.02 && u < 5.32;
      const wave = splash ? ((u - 2.02) * 0.91) % 1 : (t * 0.35) % 1;
      ring.current.scale.setScalar(0.1 + wave * 0.73);
      (ring.current.material as THREE.MeshBasicMaterial).opacity = (splash ? 0.46 : 0.11) * (1 - wave);
    }
  });
  return (
    <group position={[anchor.x, plan.COURT, anchor.z]}>
      <mesh position-y={-waterDepth} rotation-x={-Math.PI / 2} userData={feature}>
        <circleGeometry args={[bore + 0.03, 48]} />
        <primitive attach="material" object={reflection} />
      </mesh>
      <mesh ref={ring} position-y={0.007 - waterDepth} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.97, 1, 48]} />
        <meshBasicMaterial color="#a1cbc0" transparent opacity={0.13} depthWrite={false} />
      </mesh>
      {standing && (
        <>
          {station && <instancedMesh ref={drips} args={[undefined,undefined,8]} frustumCulled={false}>
            <sphereGeometry args={[1,6,5]}/>
            <meshStandardMaterial color="#9ebdba" roughness={.12} metalness={.27}/>
          </instancedMesh>}
          <mesh geometry={coils} userData={feature} castShadow>
            <meshStandardMaterial color="#996539" roughness={0.94} />
          </mesh>
          <group ref={cord} position={[0, 1.875, 0.112]}>
            <mesh ref={line} geometry={cable} userData={feature} castShadow>
              <meshStandardMaterial color="#a87e4a" />
            </mesh>
            <group ref={bucket}>
              <mesh geometry={sling} userData={feature}>
                <meshStandardMaterial color="#a87e4a" />
              </mesh>
              <mesh geometry={jar} position-y={-2.319} userData={feature}>
                <meshStandardMaterial vertexColors roughness={0.76} />
              </mesh>
              <mesh ref={fill} position-y={-2.105} rotation-x={-Math.PI / 2} userData={feature}>
                <circleGeometry args={[0.102, 28]} />
                <meshStandardMaterial color="#527774" roughness={0.16} metalness={0.34} />
              </mesh>
            </group>
          </group>
        </>
      )}
    </group>
  );
}
