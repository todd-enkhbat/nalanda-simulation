import {buildStructures,stateAt} from "../generate/structures";
import { useState } from "react";
import { db, cite } from "../content";
import { captureView, recall } from "../scene/FieldVisit";
import { enterArchive } from "../library/roomPlan";
import { facingView, eveningView, stopsAtDusk, useEvening } from "../sim/evening";
import { useVisit } from "../sim/visit";
import { useStore } from "../store";

export function visitEvening(index=0) {
  useEvening.setState({index,returnView:null,feature:null});
  useStore.setState({guide:false,person:null,artifact:null,folio:null,map:false,journal:false});
  recall(eveningView(index));
  useVisit.setState({panel:null,stop:index===5?"lesson":"cell"});
}
const notes=[
  ["Follow the doorway onto the verandah. Look back at the sleeping mat on the raised platform and the water pots by the door.","claim:monastery-1.cell-fittings-upper-level.asi-ar-1923-24"],
  ["Look beside the doorway. A resident pauses at the oil bowl. Its placement and the work of tending it are staged.","claim:monastery-9.finds-terracotta-lamp.asi-ar-1930-34"],
  ["Approach the pedestal. The smoke starts at the offering vessel. The arrangement of dishes and choice of blossoms are interpretive.","claim:daily-routine-c690.chanting-time.takakusu-1896-yijing"],
  ["Walk straight up the stair. Follow the landing to the cell doors, then turn and descend the same flight.","claim:monastery-1.stair-location-upper-storey-stair.asi-ar-1927-28"],
  ["Open the folio here, or enter the interpretive archive to compare witnesses. Your campus position is saved while you read.","claim:student.inference-example.dsbc-nyayapravesaka"],
  ["It is the next morning. Bring your selected line to the teacher and test the reasoning against the sound of the pot.","claim:student.inference-example.dsbc-nyayapravesaka"],
];
export function EvidenceLeaf({id}:{id:string}) {
  const claim=db.claimsById.get(id);
  if(!claim) return null;
  return <details className="field-source"><summary>Evidence · {claim.certainty}</summary>
    {claim.evidence.slice(0,2).map(e=>{const p=cite(e);return <p key={e}>{p.text}<br/><small>{p.url?<a href={p.url} target="_blank" rel="noreferrer">{p.label} ↗</a>:p.label}</small></p>})}
    {claim.note && <p>{claim.note}</p>}
  </details>;
}
export function EveningWalk(){
  const index=useEvening(s=>s.index);
  const [expanded,setExpanded]=useState(true);
  const year=useStore(s=>s.year);
  if(index===null)return null;
  const step=stopsAtDusk[index];
  return <aside className="evening-walk" aria-label="Evening walk">
    <button className="evening-title" aria-expanded={expanded} onClick={()=>setExpanded(!expanded)}>Evening walk <span>{index+1} / {stopsAtDusk.length}　{expanded?"−":"+"}</span></button>
    {expanded&&<section key={step.id}><h2>{step.name}</h2><p>{notes[index][0]}</p>
    <EvidenceLeaf id={notes[index][1]}/>
    <div className="field-actions">
      {year!==680&&<button onClick={()=>visitEvening(index)}>Restore the 680 CE stop</button>}
      {step.id==="reading"&&<button onClick={()=>enterArchive()}>Enter the interpretive archive</button>}
      {step.id==="lesson"&&<button onClick={()=>{visitEvening(index);useVisit.setState({panel:"day",stop:"lesson"});}}>Join the lesson</button>}
      {index>0&&<button onClick={()=>visitEvening(index-1)}>Previous view</button>}
      {index<5&&<button onClick={()=>visitEvening(index+1)}>Next viewpoint</button>}
      <button onClick={()=>useEvening.setState({index:null})}>Explore freely</button>
    </div></section>}
  </aside>;
}
export function returnToApproach(){
  const v=useEvening.getState().returnView;
  if(v)recall(v);
  useEvening.setState({returnView:null});
}
export function summitVisit(){
  const before=captureView();if(!before)return;
  const s=buildSummit();
  if(!s)return;
  useEvening.setState({returnView:before});
  recall({...before,...s,place:null,seated:false,cameraEye:undefined});
}
function buildSummit(){
  const s=buildStructures().find(s=>s.id==="place:temple-3")!;
  const {year,dating}=useStore.getState();
  if(stateAt(s,year,dating).state!=="standing" || s.templeAccess?.summitY===undefined)return null;
  return facingView(s,0,-2.65,s.templeAccess.summitY+1.6,0,2,-.12);
}
