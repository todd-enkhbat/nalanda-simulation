import { Html } from "@react-three/drei";
import type { MeshStandardMaterial } from "three";
import { templeMeasurements as m, templePhases, type TemplePhase } from "../generate/templeSection";
import type { Structure } from "../generate/structures";
import { meshHeight } from "./terrain";

type Vec3 = [number, number, number];
const ink = "#e5b558", chalk = "#f2e6c6", clay = "#b95939", paving = "#cca574";
function Mark({ size, at, color }: { size: Vec3; at: Vec3; color: string }) {
  return <mesh position={at}><boxGeometry args={size}/><meshBasicMaterial color={color}/></mesh>;
}
function Outline({ width, depth, y, color }: { width: number; depth: number; y: number; color: string }) {
  const line = 0.045;
  return <>
    {[-1, 1].map((sign) => <group key={sign}>
      <Mark size={[width, line, line]} at={[0, y, sign * (depth - line) / 2]} color={color}/>
      <Mark size={[line, line, depth]} at={[sign * (width - line) / 2, y, 0]} color={color}/>
    </group>)}
  </>;
}

/** Horizontal location of the two east fronts is illustrative; only their separation is measured. */
const east = m.wall.span / 2;
const sampleX = east + m.wall.setback;
const sampleZ = -m.wall.span / 2;
export function TempleSection({ building, phase, brick }: { building: Structure; phase: TemplePhase | 0; brick: MeshStandardMaterial }) {
  const grade = meshHeight(building.x, building.z) + 0.045;
  return <group position={[building.x, grade, building.z]} rotation={[0, building.rot * Math.PI / 180, 0]}>
    {phase >= 1 && <>
      <mesh position={[0, m.core.height / 2, 0]} material={brick} userData={{entityId:building.id}} castShadow receiveShadow>
        <boxGeometry args={[m.core.side, m.core.height, m.core.side]}/>
      </mesh>
      <Outline width={m.core.side} depth={m.core.side} y={m.core.height} color={ink}/>
      <Outline width={m.core.side} depth={m.core.side} y={m.core.otherHeight} color={chalk}/>
    </>}
    {m.foundations.filter((f) => f.phase <= phase).map((f) =>
      <Outline key={f.phase} width={f.width} depth={f.depth} y={f.level} color={phase === f.phase ? ink : chalk}/>)}
    {phase >= 4 && <>
      <Mark size={[0.12, 0.12, m.wall.span]} at={[east, 0.06, 0]} color={clay}/>
      <Mark size={[0.18, 0.18, m.wall.projectionWidth]} at={[east, 0.12, 0]} color={ink}/>
      <Mark size={[0.08, m.wall.heightLimit, 0.08]} at={[east, m.wall.heightLimit / 2, m.wall.span / 2]} color={ink}/>
    </>}
    {phase >= 5 && <>
      {/* The short sample marks the later material; its drawn width and thickness do not estimate the façade. */}
      <Mark size={[0.14, 0.35, 2.0]} at={[sampleX, 0.175, 0]} color={chalk}/>
      <Mark size={[m.wall.setback, 0.045, 0.045]} at={[east + m.wall.setback / 2, 0.025, 0]} color={ink}/>
    </>}
    {phase >= 6 && <Mark size={[2.4, 0.08, 2.4]} at={[sampleX, 0.04, sampleZ]} color={paving}/>}
    {phase === 7 && <>
      <Mark size={[2.4, 0.08, 2.4]} at={[sampleX, m.pavingInterval + 0.04, sampleZ]} color={paving}/>
      <Mark size={[0.06, m.pavingInterval, 0.06]} at={[sampleX + 1.1, m.pavingInterval / 2, sampleZ - 1.1]} color={ink}/>
    </>}
    <Html position={[0, phase < 4 ? 2.2 : 4.2, 0]} center zIndexRange={[8, 0]} style={{pointerEvents:"none"}}>
      <span className="temple-section-caption">{phase ? `Temple 3 · ${phase} · ${templePhases[phase-1].name}` : "Temple 3 · before the dated fabric"}</span>
    </Html>
  </group>;
}
