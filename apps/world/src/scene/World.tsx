import {waterHouse} from "../study/views";
import {useJourney} from "../sim/journey";
import {GateFinish} from "./GateFinish";
import {GateGardens,GroveBank} from "./GroveBank";
import { Well } from "./Well";
import {useEvening} from "../sim/evening";
import { Suspense, memo, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { Sky, Html, Environment } from "@react-three/drei";
import { paintedSurface, addGrime, addWeathering, photo } from "./textures";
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
import { TempleReliefs, templeSurfaces } from "./TempleReliefs";
import { NicheImages } from "./NicheImages";
import { Chatter } from "./Chatter";
import { Crowd } from "./Crowd";
import { Avatar } from "./Avatar";
import { Artifacts } from "./Artifacts";
import { Animals } from "./Animals";
import { Villages } from "./Villages";
import { Folios } from "./Folios";
import { ArgumentStones } from "./ArgumentStones";
import { Safe } from "./Safe";
import { Particles } from "./Particles";
import { TempleSurveyOutline } from "./TempleSurveyOutline";
import { RuinsCapture } from "./RuinsCapture";
import { sunVector } from "@nalanda/timeline";
import type { Certainty } from "@nalanda/schema";
import { buildStructures, stateAt, type Kind, type Structure } from "../generate/structures";
import { useStore } from "../store";
import { db } from "../content";
import { useVisit } from "../sim/visit";
import { sectionPhase } from "../generate/templeSection";
import { TempleSection } from "./TempleSection";
import { burialSurface } from "./burialSurface";
import { dressedFinishClaim, dressedMonasteryBrick } from "./monasteryBrick";

export const CERT_COLOURS: Record<Certainty, string> = {
  attested: "#3fa34d",
  inferred: "#3a7bd5",
  analogy: "#e0a030",
  conjecture: "#c25bd6",
};

const KIND_STYLE: Record<Kind, { tint: string; bumpScale: number }> = {
  well: { tint: "#ffffff", bumpScale: .55 },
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
    const recon = new Map<Kind, THREE.MeshStandardMaterial>();
    for (const [k, s] of Object.entries(KIND_STYLE)) {
      if(k==="well"){
        const clay=photo("stucco",3)!;
        const fired=new THREE.MeshStandardMaterial({vertexColors:true,map:clay.map,normalMap:clay.normal,
          normalScale:new THREE.Vector2(s.bumpScale,s.bumpScale),roughness:.93});
        fired.onBeforeCompile=sh=>{
          sh.fragmentShader=sh.fragmentShader.replace("#include <map_fragment>",
            "diffuseColor.rgb *= .58+dot(texture2D(map,vMapUv).rgb,vec3(.49,1.45,.36));");
        };
        recon.set(k,fired);
        continue;
      }
      const ph = photo(k);
      const rep = (x: THREE.Texture, r: number) => { const c = x.clone(); c.repeat.set(r, r); c.needsUpdate = true; return c; };
      if (ph) {
        recon.set(k as Kind, addGrime(new THREE.MeshStandardMaterial({
          color: ph.tint, map: ph.map, normalMap: ph.normal, normalScale: new THREE.Vector2().setScalar(k === "stucco" || k === "paint" ? 0.36 : 0.8),
          roughnessMap: ph.rough, roughness: 1,
        }), 1 / 6));
        continue;
      }
      const t = paintedSurface(k);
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
    const dressed = new Map(recon);
    dressed.set("brick", dressedMonasteryBrick());
    return { recon, dressed, temple:templeSurfaces(recon), evidence, burial: burialSurface(), dryColors: new Map([...recon].map(([kind,m]) => [kind,m.color.clone()])) };
  }, []);
}

function StructureView({ s, mats }: { s: Structure; mats: ReturnType<typeof useMaterials> }) {
  const dating = useStore((s) => s.dating);
  const year = useStore((st) => st.year);
  const mode = useStore((st) => st.mode);
  const selected = useStore((st) => st.selected);
  const select = useStore((st) => st.select);
  const locked = useStore((st) => st.locked);
  const section = useVisit((st) => s.id === "place:temple-3" ? st.templeSelection : null);
  const massing=useEvening(st=>s.id==="place:temple-2" && st.massing);
  const captured = useStore(st => s.id === "place:temple-3" && st.surveyStatus === "ready");
  if (captured && mode === "reconstruction") return null;
  if (section !== null && mode !== "plan") {
    return <TempleSection building={s} phase={sectionPhase(section, year, dating)} brick={mats.recon.get("brick")!}/>;
  }
  const { state } = stateAt(s, year, dating);
  if (state === "absent") return null;
  const meshes = s.states[state];
  const surfaces = state === "standing" && s.templePanels ? mats.temple : state === "standing" && s.usedClaims.includes(dressedFinishClaim) ? mats.dressed : mats.recon;
  const isSel = selected === s.id;
  return (
    <group
      position={[s.x, 0, s.z]}
      rotation={[0, (s.rot * Math.PI) / 180, 0]}
      userData={{ entityId: s.id }}
      onClick={(e) => {
        if (locked) return;
        e.stopPropagation();
        select(s.id);
      }}
    >
      {massing && state==="standing" && <group>
        <mesh position={[0,3.05,0]}><boxGeometry args={[18,2.5,13]}/><meshBasicMaterial color="#dcb577" wireframe/></mesh>
        <mesh position={[0,8.8,0]}><boxGeometry args={[8,9,8]}/><meshBasicMaterial color="#dcb577" wireframe/></mesh>
      </group>}
      {meshes.map((m, i) => (
        <mesh
          key={i}
          geometry={m.geometry}
          material={mode === "evidence" ? mats.evidence.get(m.certainty) : state === "mound" ? mats.burial : surfaces.get(m.kind)}
          castShadow
          receiveShadow
          userData={{ entityId: s.id, certainty: m.certainty, feature:m.kind==="well"?"well":s.id==="place:temple-2" && m.certainty==="analogy"?"frieze":undefined }}
        />
      ))}
      {s.plan?.well && mode === "reconstruction" && (state === "standing" || state === "ruin") && <Well station={s.id===waterHouse} plan={s.plan} standing={state === "standing"} />}
      {s.images && state === "standing" && <NicheImages images={s.images} evidence={mode === "evidence" ? mats.evidence.get("analogy") : undefined} />}
      {s.templePanels && state === "standing" && <TempleReliefs panels={s.templePanels} materials={surfaces}
        evidence={mode === "evidence" ? mats.evidence.get("inferred") : undefined}/>}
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
  const setFrameloop = useThree(s => s.setFrameloop);
  const invalidate = useThree(s => s.invalidate);
  useEffect(() => {
    const focusPreview = (event: Event) => {
      const active = (event as CustomEvent<boolean>).detail;
      setFrameloop(active ? "never" : "always");
      if (!active) invalidate();
    };
    window.addEventListener("nalanda:grove-preview", focusPreview);
    return () => window.removeEventListener("nalanda:grove-preview", focusPreview);
  }, [setFrameloop, invalidate]);
  // only the atmosphere follows the clock every frame; everything else re-renders on its own state
  return (
    <>
      <Atmosphere mats={mats} />
      <Landscape structures={structures} />
      <Paths structures={structures} />
      <Safe name="grove bank"><GroveBank/><GateGardens/></Safe>
      <Safe name="groundcover"><Groundcover structures={structures} /></Safe>
      <Safe name="courtlife"><CourtLife structures={structures} /></Safe>
      <RuinsCapture />
      <TempleSurveyOutline />
      <People />
      <Crowd />
      <Avatar />
      <Artifacts />
      <Folios />
      <ArgumentStones />
      <Safe name="animals"><Animals /></Safe>
      <Safe name="villages"><Villages /></Safe>
      <Clock />
      <Labels />
      <Chatter />
      <Suspense fallback={null}><Vegetation structures={structures} /></Suspense>
      <WeatherFx />
      <Particles />
      <Lamps />
      <Soundscape />
      <Interiors />
      <GateFinish/>
      <Footprints />
      {structures.map((s) => (
        <StructureView key={s.id} s={s} mats={mats} />
      ))}
    </>
  );
}

// A cube capture draws the sky six times and regenerates the reflection map.
// Its child must remain stable while the main sky and the walking clock advance.
const ReflectedSky = memo(function ReflectedSky({ day, hour, weather }: {
  day: number; hour: number; weather: ReturnType<typeof useStore.getState>["weather"];
}) {
  const sun = sunVector(day, hour);
  const w = weatherAt(day, hour, weather);
  const daylight = THREE.MathUtils.smoothstep(sun.y, -0.145, 0.18);
  return <Environment frames={1} resolution={128} environmentIntensity={0.30 * (0.25 + 0.75 * daylight)}>
    <Sky sunPosition={[sun.x * 1000, sun.y * 1000, sun.z * 1000]}
      turbidity={2 + 5 * w.haze + 3 * w.cloud} rayleigh={1.2} mieCoefficient={0.006} mieDirectionalG={0.85} />
  </Environment>;
});

function Atmosphere({ mats }: { mats: ReturnType<typeof useMaterials> }) {
  const dayOfYear = useStore((s) => s.dayOfYear), hour = useStore(s => Math.floor(s.hour * 3600) / 3600), wkind = useStore((s) => s.weather);
  const w = weatherAt(dayOfYear, hour, wkind);
  const sun = sunVector(dayOfYear, hour);
  (window as any).__sun = sun;
  const up = sun.y;
  const day = THREE.MathUtils.smoothstep(up, -0.145, 0.18);
  const sunUp = THREE.MathUtils.smoothstep(up, -0.008, 0.095); // direct sunlight only while the sun is up
  const sunPos: [number, number, number] = [sun.x * 1000, sun.y * 1000, sun.z * 1000];
  const turbidity = 2 + 5 * w.haze + 3 * w.cloud;
  const target = useRef<THREE.Object3D>(new THREE.Object3D());
  const sunLight = useRef<THREE.DirectionalLight>(null!);
  const quality = useStore((st) => st.quality);
  // the analytic sky stays faintly grey after dusk; dim it toward a true night sky (stars and the Milky Way show)
  const skyRef = useRef<THREE.Mesh>(null!);
  const skyDim = useRef({ value: 1 });
  useEffect(() => {
    const m = skyRef.current?.material as THREE.ShaderMaterial | undefined;
    if (!m || m.userData.dim) return;
    m.userData.dim = true;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uDim = skyDim.current;
      // The display curve in the sky shader predates our HDR compositor. Feed
      // daylight radiance into the same tone mapper as the brick and foliage.
      sh.fragmentShader = sh.fragmentShader.replace("void main() {", "uniform float uDim;\nvoid main() {")
        .replace("vec4( retColor, 1.0 )",
          "vec4(uDim * mix(retColor, texColor * 0.32, smoothstep(-0.02, 0.28, vSunDirection.y)), 1.0)");
    };
    m.needsUpdate = true;
  }, []);
  skyDim.current.value = 0.035 + 0.965 * THREE.MathUtils.smoothstep(sun.y, -0.24, -0.03);
  const sunDir = useRef(new THREE.Vector3());
  sunDir.current.set(sun.x, Math.max(sun.y, 0.02), sun.z).normalize();
  const sightline = useMemo(() => new THREE.Vector3(), []);
  // Keep a dense shadow map at walking scale and widen it for a campus survey.
  const nextShadow = useRef(0);
  const shadowEye = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  useFrame(({ camera, clock }) => {
    const L = sunLight.current;
    if (!L) return;
    // Keep the light and its projection in step with the cached shadow map.
    // Nearby feet still cast moving shadows without redrawing the entire
    // shadow pass at the display refresh rate: 12 Hz on Light, 30 Hz on
    // Balanced and Finest, every frame only while a fast time-lapse moves the sun.
    const fastSun = useStore.getState().playing && useStore.getState().speed >= 20;
    if (!fastSun && clock.elapsedTime < nextShadow.current &&
        shadowEye.current.distanceToSquared(camera.position) < 30 * 30) return;
    shadowEye.current.copy(camera.position);
    nextShadow.current = clock.elapsedTime + (quality === "low" ? 1 / 12 : 1 / 30);
    L.shadow.needsUpdate = true;
    const shadow = L.shadow.camera;
    const filming=useJourney.getState().active && !useJourney.getState().free;
    const halfWidth = camera.position.y > 40 ? 240 : filming ? 23 : quality==="high"?40:48;
    if (shadow.right !== halfWidth) {
      Object.assign(shadow, { left: -halfWidth, right: halfWidth, top: halfWidth, bottom: -halfWidth });
      shadow.updateProjectionMatrix();
    }
    camera.getWorldDirection(sightline);
    const lead = camera.position.y > 40 ? camera.position.y / Math.max(0.18, -sightline.y) : 9;
    const tex = 2 * halfWidth / L.shadow.mapSize.x;
    const cx = Math.round((camera.position.x + sightline.x * lead) / tex) * tex;
    const cz = Math.round((camera.position.z + sightline.z * lead) / tex) * tex;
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
  for (const [k, m] of mats.recon) if (k !== "pillar" && k !== "paint") {
    m.roughness = 1 - 0.45 * w.rain;
    m.color.copy(mats.dryColors.get(k)!).multiplyScalar(1 - (k === "brick" || k === "paving" ? 0.22 : 0.09) * w.rain);
  }
  const dressed = mats.dressed.get("brick")!, brick = mats.recon.get("brick")!;
  dressed.roughness = brick.roughness;
  dressed.color.copy(brick.color);
  const centre: [number, number, number] = [40, 0, -260];
  const sunTint = new THREE.Color("#ffb97f").lerp(new THREE.Color("#fff6e9"), THREE.MathUtils.smoothstep(up, 0.025, 0.6));

  return (
    <>
      <Sky ref={skyRef as any} distance={40000} sunPosition={sunPos} turbidity={turbidity} rayleigh={1.7 - (1 - day) * 1.2} mieCoefficient={0.004 + 0.006 * w.haze} mieDirectionalG={0.86} />
      <Distant />
      <hemisphereLight args={["#d3e1ee", "#c69a78", 0.14 + 0.98 * day + 0.38 * day * (1 - sunDim)]} />
      <ambientLight intensity={0.06 + 0.12 * (1 - day)} color="#8090c0" />
      {/* moonlight when the sun is down */}
      <directionalLight position={[centre[0] - 300, 400, centre[2] + 200]} intensity={0.20 * (1 - day) * (1 - w.cloud * 0.7)} color="#9fb3e0" />
      <primitive object={target.current} />
      <directionalLight
        ref={sunLight}
        castShadow={sunUp > 0}
        shadow-autoUpdate={false}
        target={target.current}
        intensity={2.4 * sunUp * Math.max(0.12, sunDim)}
        color={sunTint}
        shadow-mapSize={quality === "high" ? [4096, 4096] : quality === "medium" ? [2048, 2048] : [1024, 1024]}
        shadow-bias={-0.000055}
        shadow-normalBias={0.012}
        shadow-camera-left={quality === "high" ? -70 : -48}
        shadow-camera-right={quality === "high" ? 70 : 48}
        shadow-camera-top={quality === "high" ? 70 : 48}
        shadow-camera-bottom={quality === "high" ? -70 : -48}
        shadow-camera-near={1}
        shadow-camera-far={1400}
      />
      <ReflectedSky day={dayOfYear} hour={Math.round(hour * 6) / 6} weather={wkind} />
    </>
  );
}

/** OpenStreetMap ruin outlines (ODbL), drawn in Plan and Evidence views for comparison. */
function Footprints() {
  const mode = useStore((s) => s.mode);
  const lines = useMemo(
    () =>
      [...db.footprints.map(f=>({points:f.points,color:0xffffff})),
        ...db.layout.structures.flatMap(s=>s.surveyRing?[{points:s.surveyRing,color:0xdac177}]:[])].map(f => {
        const g = new THREE.BufferGeometry().setFromPoints(f.points.map(([x, z]) => new THREE.Vector3(x, 0.4, z)));
        return new THREE.LineLoop(g, new THREE.LineBasicMaterial({ color: f.color }));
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

