import { useMemo, useRef } from "react";
import * as THREE from "three";
import { Sky, Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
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

const KIND_STYLE: Record<Kind, { color: string; roughness: number }> = {
  brick: { color: "#b0603a", roughness: 0.92 },
  floor: { color: "#d8c9a8", roughness: 0.95 },
  timber: { color: "#5a3a22", roughness: 0.8 },
  roof: { color: "#a89a86", roughness: 0.9 },
  stone: { color: "#9c968b", roughness: 0.85 },
  earth: { color: "#8a7350", roughness: 1 },
  stucco: { color: "#e6dcc8", roughness: 0.75 },
};

function useMaterials() {
  return useMemo(() => {
    const recon = new Map<Kind, THREE.MeshStandardMaterial>();
    for (const [k, s] of Object.entries(KIND_STYLE)) recon.set(k as Kind, new THREE.MeshStandardMaterial(s));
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
  const { dayOfYear, hour, year } = useStore();
  const sun = sunVector(dayOfYear, hour);
  const up = Math.max(sun.y, -0.2);
  const day = THREE.MathUtils.smoothstep(up, -0.08, 0.25);
  const sunPos: [number, number, number] = [sun.x * 1000, sun.y * 1000, sun.z * 1000];
  const target = useRef<THREE.Object3D>(new THREE.Object3D());
  const scene = useThree((s) => s.scene);
  scene.fog = useMemo(() => new THREE.Fog("#cfc6b4", 500, 2600), []);
  (scene.fog as THREE.Fog).color.setRGB(0.12 + 0.69 * day, 0.13 + 0.65 * day, 0.18 + 0.53 * day);
  const centre: [number, number, number] = [40, 0, -260];
  target.current.position.set(...centre);

  return (
    <>
      <Sky sunPosition={sunPos} turbidity={9} rayleigh={1.2 + (1 - day) * 2} mieCoefficient={0.006} mieDirectionalG={0.85} />
      <hemisphereLight args={["#dfe8ff", "#6b5a3e", 0.25 + 0.45 * day]} />
      <ambientLight intensity={0.06 + 0.04 * (1 - day)} color="#8090c0" />
      <primitive object={target.current} />
      <directionalLight
        castShadow
        position={[centre[0] + sun.x * 500, Math.max(sun.y, 0.02) * 500, centre[2] + sun.z * 500]}
        target={target.current}
        intensity={3.2 * day}
        color={new THREE.Color().setHSL(0.09, 0.6, 0.55 + 0.4 * THREE.MathUtils.smoothstep(up, 0, 0.5))}
        shadow-mapSize={[4096, 4096]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.6}
        shadow-camera-left={-420}
        shadow-camera-right={420}
        shadow-camera-top={420}
        shadow-camera-bottom={-420}
        shadow-camera-near={1}
        shadow-camera-far={1400}
      />
      {/* ground: dry-season fields around the precinct */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[40, -0.02, -260]} receiveShadow>
        <planeGeometry args={[4000, 4000]} />
        <meshStandardMaterial color={year < 1235 || year > 1900 ? "#8c8a5c" : "#7d8a52"} roughness={1} />
      </mesh>
      {/* the ~30 m north–south passage between the temple row and the monastery row,
          turned with the site's ~7.5° rotation */}
      <group position={[18, 0.01, -300]} rotation={[0, (-7.5 * Math.PI) / 180, 0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
          <planeGeometry args={[30, 500]} />
          <meshStandardMaterial color="#b8a888" roughness={1} />
        </mesh>
      </group>
      <Footprints />
      {structures.map((s) => (
        <StructureView key={s.id} s={s} mats={mats} />
      ))}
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
