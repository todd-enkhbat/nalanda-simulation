import { useStore, WALKING_CLOCK, type Mode } from "../store";
import { useEffect, useRef } from "react";
import { useVisit, type Panel } from "../sim/visit";
import { StudentDay, goStop } from "./StudentDay";
import { WalkingBearing } from "./WalkingBearing";
import { MeetResident, ResidentBearing } from "./ResidentBearing";
import { CampusTimeline, SurveyControls } from "./CampusTimeline";
import { FieldResearch } from "./FieldResearch";
import { CERT_COLOURS } from "../scene/World";
import { weatherAt, type WeatherKind } from "../sim/weather";
import { startAudio, stopAudio, setVolume, volumes } from "../sim/audio";
import { T, LangToggle } from "./T";

const fmtHour = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (d: number) => MONTHS[Math.min(11, Math.floor(((d - 1) / 365) * 12))];

function Settings() {
  const { hour, dayOfYear, mode, setYear, setHour, setDay, setMode, playing, setPlaying, speed, setSpeed } = useStore();
  useStore((s) => s.view); useStore((s) => s.map); useStore((s) => s.quality); useStore((s) => s.lang);
  const modes: [Mode, string][] = [
    ["reconstruction", "Reconstruction"],
    ["evidence", "Evidence"],
    ["plan", "Plan"],
  ];
  return <>
      <div className="field-settings">
        <CampusTimeline change={setYear} />
        <div className="row small">
          <button className="play" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause time" : "Play time"}>{playing ? "❚❚" : "▶"}</button>
          <select className="speed" value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="Time speed">
            <option value={WALKING_CLOCK}>Real time · walking pace</option>
            <option value={1}>1 min/s</option>
            <option value={5}>5 min/s</option>
            <option value={20}>20 min/s</option>
            <option value={60}>1 h/s</option>
          </select>
          <label><T en="Time" inline /> {fmtHour(hour)}</label>
          <input aria-label="Time of day" type="range" min={0} max={23.95} step={0.05} value={hour} onChange={(e) => setHour(+e.target.value)} />
          <label><T en="Season" inline /> {month(dayOfYear)}</label>
          <input aria-label="Day of year" type="range" min={1} max={365} step={1} value={dayOfYear} onChange={(e) => setDay(+e.target.value)} />
          <select className="speed" value={useStore.getState().weather} onChange={(e) => useStore.getState().setWeather(e.target.value as WeatherKind)} aria-label="Weather">
            <option value="auto">Weather: {weatherAt(dayOfYear, hour).label}</option>
            <option value="clear">Clear</option>
            <option value="mist">Morning mist</option>
            <option value="overcast">Overcast</option>
            <option value="rain">Monsoon rain</option>
            <option value="storm">Storm</option>
          </select>
          <div className="modes">
            <LangToggle />
            <button className={useStore.getState().view === "third" ? "on" : ""} title="V" onClick={() => useStore.setState({ view: useStore.getState().view === "first" ? "third" : "first" })}><T en={useStore.getState().view === "third" ? "Third person" : "First person"} inline /></button>
            <button className={useStore.getState().map ? "on" : ""} title="M" onClick={() => {useVisit.setState({panel:null});useStore.setState({map:true});}}><T en="Map" inline /></button>
            <select className="speed" value={useStore.getState().quality} onChange={(e) => useStore.setState({ quality: e.target.value as any })} aria-label="Graphics quality">
              <option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option>
            </select>
            <button className={useStore.getState().sound ? "on" : ""} onClick={() => { const s = !useStore.getState().sound; useStore.getState().setSound(s); s ? startAudio() : stopAudio(); }}><T en="Sound" inline /></button>
            <details className="mixer">
              <summary title="Volume">♪</summary>
              <div className="mixpanel">
                {([["master", "All"], ["music", "Chant & music"], ["nature", "Nature"], ["signals", "Drums, conch, bells"]] as const).map(([k, l]) => (
                  <label key={k}>{l}<input type="range" min={0} max={1} step={0.01} defaultValue={volumes()[k]} onChange={(e) => setVolume(k, +e.target.value)} /></label>
                ))}
              </div>
            </details>
            <button className={useStore.getState().labels ? "on" : ""} onClick={() => useStore.getState().setLabels(!useStore.getState().labels)}><T en="Labels" inline /></button>
            <button className={useStore.getState().guide ? "on" : ""} onClick={() => {useVisit.setState({panel:null});useStore.getState().setGuide(true);}}><T en="Guide" inline /></button>
            {modes.map(([m, l]) => (
              <button key={m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>
                <T en={l} inline />
              </button>
            ))}
          </div>
        </div>
      </div>
<p className="field-muted">WASD moves · arrow keys turn · Shift runs · Space jumps · F flies · V changes perspective · M opens the map · I opens room notes · J opens collected folios · E inspects.</p></>;
}

const titles = { day: "Student’s journal", research: "Research", settings: "Controls" };
function TouchWalk() {
  const move = (forward:number, side:number) => window.dispatchEvent(new CustomEvent("nalanda:walk",{detail:{forward,side}}));
  return <div className="touch-walk" aria-label="Walking controls">{([["↑",1,0,"forward"],["←",0,-1,"left"],["↓",-1,0,"backward"],["→",0,1,"right"]] as const).map(([icon,f,s,label]) =>
    <button key={label} aria-label={"Walk "+label} onPointerDown={e => {e.currentTarget.setPointerCapture(e.pointerId); move(f,s);}} onPointerUp={() => move(0,0)} onLostPointerCapture={() => move(0,0)} onPointerCancel={() => move(0,0)}>{icon}</button>)}</div>;
}
export function Hud() {
  const panel = useVisit(s => s.panel);
  const nearby = useVisit(s => s.nearby);
  const survey = useVisit(s => !!s.surveyReturn) && !panel;
  const year = useStore(s => s.year), minute = useStore(s => Math.floor(s.hour*60));
  const mode = useStore(s => s.mode), locked = useStore(s => s.locked), flying = useStore(s => s.flying);
  const other = useStore(s => !!(s.map || s.selected || s.artifact || s.guide || s.journal || s.folio || s.person !== null));
  const trigger = useRef<HTMLButtonElement | null>(null);
  const heading = useRef<HTMLDivElement>(null);
  function close() {
    useVisit.setState({panel:null,treeInspection:null});
    trigger.current?.focus({preventScroll:true});
  }
  function open(id: Exclude<Panel,null>, button: HTMLButtonElement) {
    if(id === panel){close();return;}
    if (document.pointerLockElement) document.exitPointerLock();
    trigger.current = button;
    useStore.setState({map:false,selected:null,artifact:null,guide:false,journal:false,folio:null,person:null});
    useVisit.setState({panel:id,treeInspection:null});
  }
  useEffect(() => {
    if (!panel) return;
    heading.current?.focus({preventScroll:true});
    const handler = (e: KeyboardEvent) => {if(e.key === "Escape"){e.preventDefault();close();}};
    window.addEventListener("keydown",handler);
    return () => window.removeEventListener("keydown",handler);
  },[panel]);
  return <>
    <header className="field-mast"><h1><T en="Walk Nālandā"/></h1><button className="mast-date" aria-label={"Open historical timeline, "+year+" CE"} onClick={e=>open("research",e.currentTarget)}>{year} CE</button><span>{fmtHour(minute/60+0.00001)}</span></header>
    {mode === "evidence" && <div className="field-legend">{Object.entries(CERT_COLOURS).map(([key,color]) => <span key={key}><i style={{background:color}}/>{key}</span>)}</div>}
    <WalkingBearing/>
    {!survey && !panel && !other && <ResidentBearing/>}
    {locked && <div className="crosshair">+</div>}
    {flying && <div className="field-flight">Flight · F to land</div>}
    {survey && <SurveyControls/>}
    <nav hidden={survey} className="field-dock" aria-label="World navigation">
      <button id="walk" hidden={locked || mode === "plan" || !!panel} className="dock-walk" onClick={() => {if(useStore.getState().sound)startAudio();}}>Walk freely</button>
      {(Object.keys(titles) as (keyof typeof titles)[]).map(key => <button key={key} aria-expanded={key === panel} aria-controls="field-workspace" onClick={e => open(key,e.currentTarget)}>{titles[key]}</button>)}
    </nav>
    {!survey && !panel && !other && mode !== "plan" && <TouchWalk/>}
    {!survey && !panel && !other && mode !== "plan" && <div className="field-context-actions">
      <MeetResident/>
      {nearby && <button className="field-context" onClick={e => {
      if (nearby === "lesson" && !useVisit.getState().seated) goStop("lesson", useStore.getState().hour);
      useVisit.setState({stop:nearby});open("day",e.currentTarget);
    }}>{({cell:"Your cell",water:"At the bathing pool",lesson:"Join the lesson",meal:"At the meal court",reading:"Open the reading",evening:"Evening assembly"})[nearby]} →</button>}
    </div>}
    {panel && <aside id="field-workspace" className="field-sheet" aria-label={titles[panel]}>
      <div className="sheet-head" tabIndex={-1} ref={heading}><span>Nālandā Mahāvihāra</span><button aria-label="Close workspace" onClick={close}>×</button></div>
      {panel === "day" ? <StudentDay/> : panel === "research" ? <FieldResearch/> : <><div className="field-kicker">World settings</div><h2>Controls</h2><Settings/></>}
    </aside>}
  </>;
}
