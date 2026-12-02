import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Sky, Html, Environment } from "@react-three/drei";
import { surfaces, addGrime, addWeathering, photo } from "./textures";
import { Vegetation } from "./Vegetation";
import { Landscape } from "./Landscape";
import { Paths } from "./Paths";
import { Groundcover } from "./Groundcover";
import { CourtLife } from "./CourtLife";
import { People } from "./People";
import { Clock } from "./Clock";
import { Labels } from "./Labels";
import { WeatherFx } from "./Weather";
import { Lamps } from "./Lamps";
import { Soundscape } from "./Soundscape";
import { Interiors } from "./Interiors";
import { weatherAt } from "../sim/weather";
import { useFrame, useThree } from "@react-three/fiber";
import { Distant } from "./Distant";
import { Chatter } from "./Chatter";
import { Crowd } from "./Crowd";
import { Avatar } from "./Avatar";
import { Artifacts } from "./Artifacts";
import { Animals } from "./Animals";
import { Villages } from "./Villages";
import { Folios } from "./Folios";
import { Safe } from "./Safe";
import { Particles } from "./Particles";
import { SparkLayer, RuinsCapture } from "./Splats";
import { sunVector } from "@nalanda/timeline";
import type { Certainty } from "@nalanda/schema";
import { buildStructures, stateAt, type Kind, type Structure } from "../generate/structures";
import { useStore } from "../store";
import { db } from "../content";

export const CERT_COLOURS: Record<Certainty, string> = {
  attested: "#3fa34d",
  inferred: "#3a7bd5",
  analogy: "#e0a030",
  conjecture: "#c25bd6",
};

const KIND_STYLE: Record<Kind, { tint: string; bumpScale: number }> = {
  brick: { tint: "#ffffff", bumpScale: 2.2 },
  floor: { tint: "#ffffff", bumpScale: 1 },
  timber: { tint: "#ffffff", bumpScale: 1 },
  roof: { tint: "#ffffff", bumpScale: 1 },
  stone: { tint: "#ffffff", bumpScale: 1.5 },
  earth: { tint: "#ffffff", bumpScale: 2 },
  stucco: { tint: "#ffffff", bumpScale: 0.6 },
  paving: { tint: "#ffffff", bumpScale: 1.6 },
  pillar: { tint: "#ffffff", bumpScale: 0.5 },
  tile: { tint: "#ffffff", bumpScale: 1.2 },
  paint: { tint: "#ffffff", bumpScale: 0.4 },
};

function useMaterials() {
  return useMemo(() => {
    const tex = surfaces();
    const recon = new Map<Kind, THREE.MeshStandardMaterial>();
    for (const [k, s] of Object.entries(KIND_STYLE)) {
      const ph = photo(k);
      const rep = (x: THREE.Texture, r: number) => { const c = x.clone(); c.repeat.set(r, r); c.needsUpdate = true; return c; };
      if (ph) {
        const r = 1 / ph.size;
        recon.set(k as Kind, addGrime(new THREE.MeshStandardMaterial({
          color: ph.tint, map: rep(ph.map, r), normalMap: rep(ph.normal, r), normalScale: new THREE.Vector2(1, 1),
          roughnessMap: rep(ph.rough, r), roughness: 1,
        }), 1 / 6));
        continue;
      }
      const t = tex[k];
      const scale = k === "brick" || k === "paving" ? 0.5 : 1; // brick textures span 2 m
      const [map, bump, rough] = [t.map, t.bump, t.rough].map((x) => rep(x, scale));
      recon.set(k as Kind, addGrime(new THREE.MeshStandardMaterial({
        color: s.tint, map, bumpMap: bump, bumpScale: s.bumpScale, roughnessMap: rough, roughness: 1,
      }), k === "brick" ? 1 / 6 : 1 / 12));
    }
    for (const k of ["brick", "stucco", "earth"] as Kind[]) {
      const m = recon.get(k);
      if (m) addWeathering(m, k === "brick" ? 1 : 0.6);
    }
    const evidence = new Map<Certainty, THREE.MeshStandardMaterial>();
    for (const [c, color] of Object.entries(CERT_COLOURS)) {
      const conj = c === "conjecture";
      evidence.set(c as Certainty, new THREE.MeshStandardMaterial({
        color, roughness: 0.7, transparent: conj, opacity: conj ? 0.45 : 1, depthWrite: !conj,
      }));
    }
    return { recon, evidence };
  }, []);
}

function StructureView({ s, mats }: { s: Structure; mats: ReturnType<typeof useMaterials> }) {
  const year = useStore((st) => st.year);
  const mode = useStore((st) => st.mode);
  const selected = useStore((st) => st.selected);
  const select = useStore((st) => st.select);
  const locked = useStore((st) => st.locked);
  const { state, rise } = stateAt(s, year);
  if (state === "absent") return null;
  const meshes = s.states[state === "rising" ? "standing" : state];
  const isSel = selected === s.id;
  return (
    <group
      position={[s.x, 0, s.z]}
      rotation={[0, (s.rot * Math.PI) / 180, 0]}
      scale={[1, Math.max(rise, 0.02), 1]}
      userData={{ entityId: s.id }}
      onClick={(e) => {
        if (locked) return;
        e.stopPropagation();
        select(s.id);
      }}
    >
      {meshes.map((m, i) => (
        <mesh
          key={i}
          geometry={m.geometry}
          material={mode === "evidence" ? mats.evidence.get(m.certainty) : mats.recon.get(m.kind)}
          castShadow
          receiveShadow
          userData={{ entityId: s.id, certainty: m.certainty }}
        />
      ))}
      {mode === "plan" && (
        <Html position={[0, 30, 0]} center style={{ pointerEvents: "none" }}>
          <div className={`label ${isSel ? "sel" : ""}`}>{s.name}</div>
        </Html>
      )}
    </group>
  );
}

export function World() {
  const structures = useMemo(() => buildStructures(), []);
  const mats = useMaterials();
  // only the atmosphere follows the clock every frame; everything else re-renders on its own state
  return (
    <>
      <Atmosphere mats={mats} />
      <Landscape structures={structures} />
      <Paths structures={structures} />
      <Safe name="groundcover"><Groundcover structures={structures} /></Safe>
      <Safe name="courtlife"><CourtLife structures={structures} /></Safe>
      <SparkLayer />
      <RuinsCapture />
      <People />
      <Crowd />
      <Avatar />
      <Artifacts />
      <Folios />
      <Safe name="animals"><Animals /></Safe>
      <Safe name="villages"><Villages /></Safe>
      <Clock />
      <Labels />
      <Chatter />
      <Vegetation structures={structures} />
      <WeatherFx />
      <Particles />
      <Lamps />
      <Soundscape />
      <Interiors />
      <Footprints />
      {structures.map((s) => (
        <StructureView key={s.id} s={s} mats={mats} />
      ))}
    </>
  );
}

function Atmosphere({ mats }: { mats: ReturnType<typeof useMaterials> }) {
  const dayOfYear = useStore((s) => s.dayOfYear), hour = useStore((s) => s.hour), wkind = useStore((s) => s.weather);
  const w = weatherAt(dayOfYear, hour, wkind);
  const sun = sunVector(dayOfYear, hour);
  (window as any).__sun = sun;
  const up = Math.max(sun.y, -0.2);
  const day = THREE.MathUtils.smoothstep(up, -0.16, 0.25);
  const sunUp = THREE.MathUtils.smoothstep(up, -0.03, 0.07); // direct sunlight only while the sun is up
  const sunPos: [number, number, number] = [sun.x * 1000, sun.y * 1000, sun.z * 1000];
  const target = useRef<THREE.Object3D>(new THREE.Object3D());
  const sunLight = useRef<THREE.DirectionalLight>(null!);
  // the analytic sky stays faintly grey after dusk; dim it toward a true night sky (stars and the Milky Way show)
  const skyRef = useRef<THREE.Mesh>(null!);
  const skyDim = useRef({ value: 1 });
  useEffect(() => {
    const m = skyRef.current?.material as THREE.ShaderMaterial | undefined;
    if (!m || m.userData.dim) return;
    m.userData.dim = true;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uDim = skyDim.current;
      sh.fragmentShader = sh.fragmentShader.replace("void main() {", "uniform float uDim;\nvoid main() {").replace(/}\s*$/, "  gl_FragColor.rgb *= uDim;\n}");
    };
    m.needsUpdate = true;
  }, []);
  skyDim.current.value = 0.035 + 0.965 * THREE.MathUtils.smoothstep(sun.y, -0.24, -0.03);
  const sunDir = useRef(new THREE.Vector3());
  sunDir.current.set(sun.x, Math.max(sun.y, 0.02), sun.z).normalize();
  // the shadow frustum follows the walker (snapped to texels) so shadows stay crisp close up
  useFrame(({ camera }) => {
    const L = sunLight.current;
    if (!L) return;
    const tex = 300 / 2048;
    const cx = Math.round(camera.position.x / tex) * tex, cz = Math.round(camera.position.z / tex) * tex;
    target.current.position.set(cx, 0, cz);
    L.position.set(cx + sunDir.current.x * 600, sunDir.current.y * 600, cz + sunDir.current.z * 600);
    target.current.updateMatrixWorld();
  });
  const scene = useThree((s) => s.scene);
  scene.fog = useMemo(() => new THREE.FogExp2("#cfc6b4", 0.0001), []);
  const murk = Math.max(w.fog, w.rain * 0.7, w.haze * 0.5);
  const fogC = new THREE.Color().setRGB(0.1 + 0.6 * day, 0.12 + 0.64 * day, 0.17 + 0.68 * day)
    .lerp(new THREE.Color(0.62 * day + 0.08, 0.64 * day + 0.08, 0.66 * day + 0.1), Math.min(1, w.rain + w.fog * 0.6))
    .lerp(new THREE.Color(0.85 * day, 0.74 * day, 0.58 * day), w.haze * 0.35 * (1 - w.rain));
  (scene.fog as THREE.FogExp2).color.copy(fogC);
  (scene.fog as THREE.FogExp2).density = 0.00007 + 0.0055 * murk * murk;
  const sunDim = 1 - 0.85 * Math.min(1, w.cloud * 1.1 - 0.15) * (w.cloud > 0.35 ? 1 : 0.3);
  // wet surfaces after rain
  for (const [k, m] of mats.recon) if (k !== "pillar" && k !== "paint") m.roughness = 1 - 0.45 * w.rain;
  const centre: [number, number, number] = [40, 0, -260];
  target.current.position.set(...centre);

  return (
    <>
      <Sky ref={skyRef as any} distance={40000} sunPosition={sunPos} turbidity={2 + 5 * w.haze + 3 * w.cloud} rayleigh={1.7 - (1 - day) * 1.2} mieCoefficient={0.004 + 0.006 * w.haze} mieDirectionalG={0.86} />
      <Distant />
      <hemisphereLight args={["#dfe8ff", "#7a6446", 0.1 + 0.3 * day + 0.35 * day * (1 - sunDim)]} />
      <ambientLight intensity={0.06 + 0.12 * (1 - day)} color="#8090c0" />
      {/* moonlight when the sun is down */}
      <directionalLight position={[centre[0] - 300, 400, centre[2] + 200]} intensity={0.55 * (1 - day) * (1 - w.cloud * 0.7)} color="#9fb3e0" />
      <primitive object={target.current} />
      <directionalLight
        ref={sunLight}
        castShadow
        target={target.current}
        intensity={2.6 * sunUp * Math.max(0.12, sunDim)}
        color={new THREE.Color().setHSL(0.09, 0.6, 0.55 + 0.4 * THREE.MathUtils.smoothstep(up, 0, 0.5))}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0002}
        shadow-normalBias={0.05}
        shadow-camera-left={-150}
        shadow-camera-right={150}
        shadow-camera-top={150}
        shadow-camera-bottom={-150}
        shadow-camera-near={1}
        shadow-camera-far={1400}
      />
      <Environment key={`${Math.round(hour * 6)}-${Math.round(dayOfYear / 15)}`} frames={1} resolution={128} environmentIntensity={0.55 * (0.25 + 0.75 * day)}>
        <Sky sunPosition={sunPos} turbidity={9} rayleigh={1.2} mieCoefficient={0.006} mieDirectionalG={0.85} />
      </Environment>
    </>
  );
}

/** OpenStreetMap ruin outlines (ODbL), drawn in Plan and Evidence views for comparison. */
function Footprints() {
  const mode = useStore((s) => s.mode);
  const lines = useMemo(
    () =>
      db.footprints.map((f) => {
        const g = new THREE.BufferGeometry().setFromPoints(f.points.map(([x, z]) => new THREE.Vector3(x, 0.4, z)));
        return new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: "#ffffff" }));
      }),
    [],
  );
  if (mode === "reconstruction") return null;
  return (
    <>
      {lines.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
    </>
  );
}

