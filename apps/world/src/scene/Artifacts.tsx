import { useMemo } from "react";
import * as THREE from "three";
import { toWorld } from "../generate/placement";
import { buildStructures, stateAt } from "../generate/structures";
import { useStore } from "../store";

/**
 * Objects the excavators found, back where they were found and in the years they existed, each on a low timber stand.
 * Click or press E on one to read the find report. Replicas are simplified; the facts are in the claims.
 */
export interface Artifact {
  id: string; claim: string; place: string; from: number; kind: "seal" | "plate" | "stupa" | "bronze" | "coin";
  en: string; sa: string; local: [number, number]; legend?: string;
}
export const ARTIFACTS: Artifact[] = [
  { id: "seal-m1", claim: "claim:monastery-1.finds-seal.asi-ar-1921-22", place: "place:monastery-1", from: 500, kind: "seal",
    en: "Seal of the Mahāvihāra (terracotta)", sa: "śrīnālandāmahāvihāramudrā", local: [-0.6, 3.2],
    legend: "śrī-nālandā-mahāvihārīya-ārya-bhikṣu-saṅghasya" },
  { id: "plate-devapala", claim: "claim:monastery-1.finds-inscription-devapala-plate.asi-ar-1924-25", place: "place:monastery-1", from: 850, kind: "plate",
    en: "Copper-plate grant of Devapāla", sa: "devapālasya tāmrapaṭṭaḥ", local: [-0.6, -3.2] },
  { id: "stupa-m1", claim: "claim:monastery-1.finds-sculpture-devapala-bronzes.asi-ar-1926-27", place: "place:monastery-1", from: 820, kind: "stupa",
    en: "Metal stūpa, 16½ in.", sa: "dhātustūpaḥ", local: [-0.6, 5.2] },
  { id: "bronze-m1", claim: "claim:monastery-1.finds-sculpture-devapala-bronzes.asi-ar-1926-27", place: "place:monastery-1", from: 820, kind: "bronze",
    en: "Bronze Avalokiteśvara with silver ornaments", sa: "avalokiteśvarapratimā", local: [-0.6, -5.2] },
  { id: "coin-m1", claim: "claim:monastery-1.finds-coin.asi-ec-1916-17", place: "place:monastery-1", from: 1120, kind: "coin",
    en: "Gold coin of Govindacandra (Gāhaḍavāla)", sa: "govindacandrasya suvarṇamudrā", local: [-0.6, 7.2] },
  { id: "seal-m4", claim: "claim:monastery-4.finds-seal.asi-ar-1922-23", place: "place:monastery-4", from: 560, kind: "seal",
    en: "Sealing from Monastery 4", sa: "mudrā", local: [-0.6, 3.2] },
];

function sealTexture() {
  // the double-faced sealing's device: the wheel of the Dharma between two deer, legend beneath
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 256);
  g.strokeStyle = "#e0e0e0"; g.fillStyle = "#e0e0e0"; g.lineWidth = 7;
  g.beginPath(); g.arc(128, 96, 42, 0, Math.PI * 2); g.stroke();
  for (let k = 0; k < 8; k++) { const a = (k / 8) * Math.PI * 2; g.beginPath(); g.moveTo(128, 96); g.lineTo(128 + Math.cos(a) * 42, 96 + Math.sin(a) * 42); g.stroke(); }
  for (const s of [-1, 1]) { g.beginPath(); g.ellipse(128 + s * 78, 132, 22, 12, 0, 0, Math.PI * 2); g.fill(); g.fillRect(128 + s * 78 - 4, 102, 8, 22); }
  g.fillRect(48, 168, 160, 6); g.lineWidth = 4;
  for (let k = 0; k < 9; k++) g.strokeRect(54 + k * 17, 182, 10, 22);
  const t = new THREE.CanvasTexture(c);
  return t;
}

export function Artifacts() {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const placed = useMemo(() => {
    const ss = new Map(buildStructures().map((s) => [s.id, s]));
    return ARTIFACTS.flatMap((a) => {
      const s = ss.get(a.place);
      if (!s?.plan || year < a.from) return [];
      const st = stateAt(s, year, dating).state;
      if (st !== "standing") return [];
      const r = (s.rot * Math.PI) / 180, p = s.plan;
      const lx = -p.ring.x + a.local[0], lz = a.local[1];
      const position = toWorld(s, lx, lz);
      return [{ a, x: position.x, z: position.y, y: p.L0, rot: r }];
    });
  }, [year, dating]);
  const mats = useMemo(() => {
    const bump = sealTexture();
    return {
      wood: new THREE.MeshStandardMaterial({ color: "#5a3a22", roughness: 0.75 }),
      cloth: new THREE.MeshStandardMaterial({ color: "#8f2f1a", roughness: 0.95 }),
      terracotta: new THREE.MeshStandardMaterial({ color: "#a65a36", roughness: 0.9, bumpMap: bump, bumpScale: 3 }),
      copper: new THREE.MeshStandardMaterial({ color: "#b4693c", metalness: 0.85, roughness: 0.38 }),
      bronze: new THREE.MeshStandardMaterial({ color: "#8a6a3a", metalness: 0.8, roughness: 0.42 }),
      silver: new THREE.MeshStandardMaterial({ color: "#d8d8d8", metalness: 1, roughness: 0.25 }),
      gold: new THREE.MeshStandardMaterial({ color: "#e2b44a", metalness: 1, roughness: 0.22 }),
    };
  }, []);
  const geos = useMemo(() => ({
    stand: new THREE.BoxGeometry(0.7, 0.5, 0.45).translate(0, 0.25, 0),
    cloth: new THREE.BoxGeometry(0.66, 0.012, 0.41).translate(0, 0.506, 0),
    seal: new THREE.CylinderGeometry(0.065, 0.07, 0.022, 32).translate(0, 0.523, 0),
    plate: new THREE.BoxGeometry(0.42, 0.007, 0.3).translate(0, 0.516, 0),
    plateSeal: new THREE.CylinderGeometry(0.05, 0.05, 0.03, 20).translate(-0.2, 0.53, 0),
    stupa: new THREE.LatheGeometry([[0, 0], [0.11, 0], [0.11, 0.03], [0.09, 0.05], [0.095, 0.1], [0.1, 0.16], [0.09, 0.22], [0.05, 0.26], [0.035, 0.27], [0.035, 0.3], [0.05, 0.31], [0.012, 0.32], [0.012, 0.42], [0, 0.42]].map(([r, y]) => new THREE.Vector2(r, y)), 28).translate(0, 0.512, 0),
    bronzeBody: new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.1, 0.03], [0.06, 0.05], [0.07, 0.1], [0.05, 0.17], [0.035, 0.2], [0.03, 0.21], [0.035, 0.24], [0.03, 0.27], [0, 0.28]].map(([r, y]) => new THREE.Vector2(r, y)), 24).translate(0, 0.512, 0),
    halo: new THREE.TorusGeometry(0.07, 0.006, 8, 32).translate(0, 0.76, -0.04),
    coin: new THREE.CylinderGeometry(0.012, 0.012, 0.002, 24).translate(0, 0.513, 0),
  }), []);
  if (mode === "plan") return null;
  return (
    <group>
      {placed.map(({ a, x, z, y, rot }) => (
        <group key={a.id} name={`artifact:${a.id}`} position={[x, y, z]} rotation={[0, rot, 0]} userData={{ artifact: a.id }}>
          <mesh geometry={geos.stand} material={mats.wood} castShadow receiveShadow userData={{ artifact: a.id }} />
          <mesh geometry={geos.cloth} material={mats.cloth} receiveShadow userData={{ artifact: a.id }} />
          {a.kind === "seal" && <mesh geometry={geos.seal} material={mats.terracotta} castShadow userData={{ artifact: a.id }} />}
          {a.kind === "plate" && <><mesh geometry={geos.plate} material={mats.copper} castShadow userData={{ artifact: a.id }} /><mesh geometry={geos.plateSeal} material={mats.copper} userData={{ artifact: a.id }} /></>}
          {a.kind === "stupa" && <mesh geometry={geos.stupa} material={mats.bronze} castShadow userData={{ artifact: a.id }} />}
          {a.kind === "bronze" && <><mesh geometry={geos.bronzeBody} material={mats.bronze} castShadow userData={{ artifact: a.id }} /><mesh geometry={geos.halo} material={mats.silver} userData={{ artifact: a.id }} /></>}
          {a.kind === "coin" && <mesh geometry={geos.coin} material={mats.gold} userData={{ artifact: a.id }} />}
        </group>
      ))}
    </group>
  );
}
