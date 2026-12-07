import { Line } from "@react-three/drei";
import { db } from "../content";
import { useStore } from "../store";
import { meshHeight } from "./terrain";

const record = db.claimsById.get("claim:temple-3.survey-registration.asi-ar-1925-26")!;
const plan = record.value as {
  outlines: [number, number][][];
  controls: {name:string; point:[number,number,number]}[];
};
const temple = db.layout.structures.find(s => s.id === record.subject)!;

export function TempleSurveyOutline() {
  const visible = useStore(s => s.surveyOutline && s.selected === record.subject && s.mode === "reconstruction");
  if (!visible) return null;
  return <group position={[temple.x,meshHeight(temple.x,temple.z),temple.z]} rotation={[0,temple.rot*Math.PI/180,0]}>
    {plan.outlines.map((ring,i) => <Line key={i} points={[...ring,ring[0]].map(([x,z]) => [x,.04,z])}
      color="#ffdb83" lineWidth={2} depthTest={false} renderOrder={1000} />)}
    {plan.controls.map(({name,point}) => <mesh key={name} position={point} renderOrder={1000}>
      <sphereGeometry args={[.18,12,8]} /><meshBasicMaterial color="#ffdb83" depthTest={false} />
    </mesh>)}
  </group>;
}
