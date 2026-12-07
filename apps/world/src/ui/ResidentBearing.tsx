import { getResidentWorld } from "../scene/People";
import { residentNames, useEncounter } from "../sim/encounter";
import { useStore } from "../store";
const directions = ["Ahead","Ahead to the right","On your right","Behind to the right","Behind you","Behind to the left","On your left","Ahead to the left"];
export function MeetResident() {
  const id = useEncounter(s => s.nearby);
  const person = id === null ? null : getResidentWorld()?.agents[id];
  return person && <button className="meet-resident" onClick={() => {
    if (document.pointerLockElement) document.exitPointerLock();
    useStore.getState().setPerson(person.id);
  }}>Speak with the {residentNames[person.role].toLowerCase()} <kbd>T</kbd></button>;
}
export function ResidentBearing() {
  const {tracking, bearing, metres} = useEncounter();
  const person = tracking === null ? null : getResidentWorld()?.agents[tracking];
  if (!person) return null;
  return <div className="field-bearing resident-bearing" aria-label="Resident walking guidance">
    <span aria-hidden="true" style={{transform:`rotate(${bearing * 45}deg)`}}>↑</span>
    <div><b>{residentNames[person.role]} {metres >= 0 && `· ${metres} m`}</b>{metres < 0 ? "Locating resident…" : metres <= 1 ? "Beside you" : directions[bearing]}</div>
    <button aria-label="Stop following resident" onClick={() => useEncounter.setState({tracking:null})}>×</button>
  </div>;
}
