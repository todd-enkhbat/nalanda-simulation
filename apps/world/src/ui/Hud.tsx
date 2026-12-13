import scan from "../../public/splats/ruins-today.json";
import {beginJourney} from "../sim/journey";
import { nextCell } from "../study/views";
import { visitCell,useStudy,openStudy,returnFromRoom,enterRoom } from "../study/state";
import { rooms,roomIds } from "../study/rooms";
import { arrive,useArrival } from "../sim/arrival";
import { EveningWalk, returnToApproach } from "./EveningWalk";
import {useEvening} from "../sim/evening";
import { useStore, WALKING_CLOCK, type Mode } from "../store";
import { useEffect, useRef, useState } from "react";
import { useShallow } from "zustand/react/shallow";
import { useVisit, type Panel } from "../sim/visit";
import { goStop } from "./StudentDay";
import { Journal } from "./Journal";
import { WalkingBearing } from "./WalkingBearing";
import { MeetResident, ResidentBearing } from "./ResidentBearing";
import { CampusTimeline, SurveyControls } from "./CampusTimeline";
import { FieldResearch } from "./FieldResearch";
import { CERT_COLOURS } from "../scene/World";
import { weatherAt, type WeatherKind } from "../sim/weather";
import { startAudio, stopAudio, setVolume, volumes } from "../sim/audio";
import { T, LangToggle } from "./T";
import type { Certainty } from "@nalanda/schema";
import { CERTAINTY_MEANING } from "@nalanda/schema/certainty";
import { CertaintyMark, openWelcome } from "./Welcome";
import { openPalette } from "./paletteState";

const fmtHour = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.floor((h % 1) * 60)).padStart(2, "0")}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (d: number) => MONTHS[Math.min(11, Math.floor(((d - 1) / 365) * 12))];

/** A row of mutually exclusive choices (a segmented control) instead of a native dropdown. */
function Choice<T extends string | number>({ label, value, options, set }: { label: string; value: T; options: [T, string][]; set: (v: T) => void }) {
  return <div className="seg" role="radiogroup" aria-label={label}>
    {options.map(([v, l]) => <button key={String(v)} role="radio" aria-checked={v === value} onClick={() => set(v)}>{l}</button>)}
  </div>;
}

/** World settings, in a pop-out that stays closed until asked for: era, time, weather, view, graphics, sound. */
function Settings() {
  // Select only what the panel shows; the whole-store subscription re-rendered it on every store write.
  const { hour, dayOfYear, mode, setYear, setHour, setDay, setMode, playing, setPlaying, speed, setSpeed } = useStore(useShallow((s) => ({
    hour: s.hour, dayOfYear: s.dayOfYear, mode: s.mode, setYear: s.setYear, setHour: s.setHour, setDay: s.setDay,
    setMode: s.setMode, playing: s.playing, setPlaying: s.setPlaying, speed: s.speed, setSpeed: s.setSpeed,
  })));
  const adaptive=useStore(s=>s.adaptive);
  const view = useStore((s) => s.view), quality = useStore((s) => s.quality), sound = useStore((s) => s.sound);
  const weather = useStore((s) => s.weather), labels = useStore((s) => s.labels);
  useStore((s) => s.lang);
  return <div className="pop-body">
    <section>
      <h3>Era</h3>
      <CampusTimeline change={setYear} />
    </section>
    <section>
      <h3>Time of day <output>{fmtHour(hour)}</output></h3>
      <input aria-label="Time of day" type="range" min={0} max={23.95} step={0.05} value={hour} onChange={(e) => setHour(+e.target.value)} />
      <div className="pop-row">
        <button className="icon-btn" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause time" : "Let time pass"}>{playing ? "❚❚" : "▶"}</button>
        <Choice label="Time passing per second" value={speed} set={setSpeed}
          options={[[WALKING_CLOCK, "Real time"], [1, "1 min"], [5, "5 min"], [20, "20 min"], [60, "1 hour"]]} />
      </div>
      <h3>Season <output>{month(dayOfYear)}</output></h3>
      <input aria-label="Day of year" type="range" min={1} max={365} step={1} value={dayOfYear} onChange={(e) => setDay(+e.target.value)} />
      <h3>Weather <output>{weather === "auto" ? weatherAt(dayOfYear, hour).label : ""}</output></h3>
      <Choice label="Weather" value={weather} set={(w) => useStore.getState().setWeather(w as WeatherKind)}
        options={[["auto", "As the season"], ["clear", "Clear"], ["mist", "Mist"], ["overcast", "Overcast"], ["rain", "Rain"], ["storm", "Storm"]]} />
    </section>
    <section>
      <h3>View</h3>
      <Choice label="What the buildings show" value={mode} set={setMode}
        options={[["reconstruction", "Reconstruction"], ["evidence", "Evidence"], ["plan", "Plan"]] as [Mode, string][]} />
      <div className="pop-row wrap">
        <Choice label="Camera" value={view} set={(v) => useStore.setState({ view: v })} options={[["first", "First person"], ["third", "Third person"]]} />
        <button className="chip" aria-pressed={labels} onClick={() => useStore.getState().setLabels(!labels)}>Labels</button>
        <button className="chip" onClick={() => { useVisit.setState({ panel: null }); useStore.setState({ map: true }); }}>Map</button>
        <button className="chip" onClick={() => { useVisit.setState({ panel: null }); useStore.getState().setGuide(true); }}>Guide</button>
        <button className="chip" onClick={openWelcome}>How this works</button>
        <button className="chip" onClick={arrive}>Replay opening</button>
        {import.meta.env.VITE_STUDY_FILM && <button className="chip" onClick={()=>openStudy("robe","film")}>Watch film</button>}
      </div>
      <h3>Language</h3>
      <LangToggle />
    </section>
    <section>
      <h3>Graphics</h3>
      <Choice<typeof quality|"auto"> label="Graphics quality" value={adaptive?"auto":quality}
        set={q=>useStore.setState(q==="auto"?{adaptive:true}:{adaptive:false,quality:q})}
        options={[["auto","Auto"],["low", "Light"], ["medium", "Balanced"], ["high", "Finest"]]} />
      {adaptive && <p className="study-budget">Adjusting to frame rate · {{low:"Light",medium:"Balanced",high:"Finest"}[quality]}</p>}
      <h3>Sound <button className="chip" aria-pressed={sound} onClick={() => { const s = !sound; useStore.getState().setSound(s); s ? startAudio() : stopAudio(); }}>{sound ? "On" : "Off"}</button></h3>
      {sound && ([["master", "All"], ["music", "Chant & music"], ["nature", "Nature"], ["signals", "Drums, conch, bells"]] as const).map(([k, l]) => (
        <label key={k} className="vol">{l}<input type="range" min={0} max={1} step={0.01} defaultValue={volumes()[k]} onChange={(e) => setVolume(k, +e.target.value)} /></label>
      ))}
    </section>
    <details className="keys">
      <summary>Keyboard and mouse</summary>
      <dl>
        <dt>Drag</dt><dd>look around</dd><dt>Click</dt><dd>read about a person or building</dd>
        <dt>W A S D</dt><dd>walk</dd><dt>← →</dt><dd>turn</dd><dt>Shift</dt><dd>run</dd><dt>Space</dt><dd>jump</dd>
        <dt>F</dt><dd>fly (Space up, C down)</dd><dt>V</dt><dd>first / third person</dd><dt>M</dt><dd>map</dd>
        <dt>I</dt><dd>room notes</dd><dt>J</dt><dd>your journal</dd>
        <dt>/ or ⌘K</dt><dd>search places, people, claims and sources</dd>
      </dl>
    </details>
  </div>;
}

/** The settings pop-out above the dock: closes on Escape, on a click outside it, or from its own button. */
function SettingsPop({ close }: { close: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); close(); } };
    const click = (e: PointerEvent) => { const t = e.target as Node; if (ref.current && !ref.current.contains(t) && !(t as HTMLElement).closest?.(".dock-gear")) close(); };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", click);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("pointerdown", click); };
  }, [close]);
  return <div ref={ref} tabIndex={-1} className="settings-pop" role="dialog" aria-label="Settings" id="settings-pop">
    <div className="pop-head"><span>Settings</span><button className="icon-btn" aria-label="Close settings" onClick={close}>×</button></div>
    <Settings />
  </div>;
}

const titles: Record<Exclude<Panel, null>, string> = { day: "Student’s journal", research: "Research", settings: "Settings" };
const DOCK = ["day", "research"] as const;
function TouchWalk() {
  const move = (forward:number, side:number) => window.dispatchEvent(new CustomEvent("nalanda:walk",{detail:{forward,side}}));
  return <div className="touch-walk" aria-label="Walking controls">{([["↑",1,0,"forward"],["←",0,-1,"left"],["↓",-1,0,"backward"],["→",0,1,"right"]] as const).map(([icon,f,s,label]) =>
    <button key={label} aria-label={"Walk "+label} onPointerDown={e => {e.currentTarget.setPointerCapture(e.pointerId); move(f,s);}} onPointerUp={() => move(0,0)} onLostPointerCapture={() => move(0,0)} onPointerCancel={() => move(0,0)}>{icon}</button>)}</div>;
}
export function Hud() {
  const summitReturn=useEvening(s=>s.returnView);
  const panel = useVisit(s => s.panel);
  const nearby = useVisit(s => s.nearby);
  const survey = useVisit(s => !!s.surveyReturn) && !panel;
  const year = useStore(s => s.year), minute = useStore(s => Math.floor(s.hour*60));
  const mode = useStore(s => s.mode), locked = useStore(s => s.locked), flying = useStore(s => s.flying);
  const other = useStore(s => !!(s.map || s.selected || s.artifact || s.guide || s.journal || s.folio || s.person !== null));
  const trigger = useRef<HTMLButtonElement | null>(null);
  const [settings, setSettings] = useState(false);
  const opening=useArrival(s=>s.playing);
  const visiting=useStudy(s=>s.visiting);
  const showCapture=useStudy(s=>s.surveyCapture);
  const status=useStore(s=>s.surveyStatus);
  const cell=useStudy(s=>s.cell);
  const water=useStudy(s=>s.water);
  const held=useVisit(s=>!!s.heldView);
  useEffect(()=>{if(opening)setSettings(false);},[opening]);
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
    <header className="field-mast"><h1><T en="Walk Nālandā"/></h1><button className="mast-date" aria-label={"Open historical timeline, "+year+" CE"} onClick={e=>open("research",e.currentTarget)}>{year} CE</button><span>{fmtHour(minute/60+0.00001)}</span>{!survey && <button className="study-launch" aria-label="Study rooms" aria-haspopup="dialog" onClick={()=>{setSettings(false);openStudy();}}>
      <svg width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6Q8 3 2 5V19Q8 17 12 20Q16 17 22 19V5Q16 3 12 6V20"/></svg>
      Study</button>}{!survey && <button className="study-launch journey-launch" onClick={()=>{setSettings(false);beginJourney();}}>Follow the monk</button>}</header>
    {mode === "evidence" && <div className="field-legend" role="note" aria-label="Certainty legend">{(Object.keys(CERT_COLOURS) as Certainty[]).map(key =>
      <span key={key} title={CERTAINTY_MEANING[key]}><CertaintyMark level={key}/><b>{key}</b><small>{CERTAINTY_MEANING[key]}</small></span>)}</div>}
    {!panel && !other && !survey && mode!=="plan" && <EveningWalk/>}
    <WalkingBearing/>
    {!survey && !panel && !other && <ResidentBearing/>}
    {locked && <div className="crosshair">+</div>}
    {flying && <div className="field-flight">Flight · F to land</div>}
    {survey && <SurveyControls/>}
    <nav hidden={survey} className="field-dock" aria-label="World navigation">
      <button id="walk" hidden={locked || mode === "plan" || !!panel} className="dock-walk" onClick={() => {if(useStore.getState().sound)startAudio();}}>Walk<span className="dock-long"> freely</span></button>
      <button className="dock-search" aria-label="Search the evidence" aria-keyshortcuts="/ Meta+K Control+K" title="Search (/ or ⌘K)" onClick={() => openPalette()}>
        <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>
        <span>Search</span><kbd>/</kbd>
      </button>
      {DOCK.map(key => <button key={key} aria-expanded={key === panel} aria-controls="field-workspace" onClick={e => open(key,e.currentTarget)}>{key==="day"?<><span className="dock-long">Student’s journal</span><span className="dock-short">Journal</span></>:titles[key]}</button>)}
      <button className="dock-gear" aria-label="Settings" aria-expanded={settings} aria-controls="settings-pop" title="Settings"
        onClick={() => { if (document.pointerLockElement) document.exitPointerLock(); setSettings(!settings); }}>
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7"/></svg>
      </button>
    </nav>
    {settings && !survey && <SettingsPop close={() => setSettings(false)} />}
    {!survey && !panel && !other && mode !== "plan" && <TouchWalk/>}
    {!survey && !panel && !other && mode !== "plan" && <div className="field-context-actions">
      {summitReturn && <button className="field-context" onClick={returnToApproach}>Return to approach</button>}
      {visiting && <div className="study-visit">
        {import.meta.env.VITE_SURVEY_ASSET && visiting==="excavation" && year===scan.surveyYear &&
          <button className="field-context" aria-pressed={!!showCapture}
            onClick={()=>useStudy.setState({surveyCapture:!showCapture})}>
            {!showCapture?"Photo survey":status==="ready"?"Modeled ruins":status==="failed"?"Survey unavailable · Back":"Loading survey…"}
          </button>}
        {!cell && visiting==="water" && held && <button className="field-context" disabled={water==="drawing"} aria-live="polite"
          onClick={()=>useStudy.setState({water:"drawing"})}>{water==="drawing"?"Drawing…":water==="drawn"?"Draw again":"Draw water"}</button>}
        <button className="field-context" onClick={()=>openStudy(visiting,"object",cell?.object)}>Examine · {cell?.title??rooms[visiting].name}</button>
        {cell?<button className="field-context" onClick={()=>visitCell(nextCell(cell))}>Next cell →</button>:
          <button className="field-context" onClick={()=>enterRoom(roomIds[(roomIds.indexOf(visiting)+1)%roomIds.length])}>Next room →</button>}
        <button className="field-context" onClick={returnFromRoom}>Return to walk</button>
      </div>}
      {!visiting && <MeetResident/>}
      {nearby && !visiting && <button className="field-context" onClick={e => {
      if (nearby === "lesson" && !useVisit.getState().seated) goStop("lesson", useStore.getState().hour);
      useVisit.setState({stop:nearby});open("day",e.currentTarget);
    }}>{({cell:"Your cell",water:"At the bathing pool",lesson:"Join the lesson",meal:"At the meal court",reading:"Open the reading",evening:"Evening assembly"})[nearby]} →</button>}
    </div>}
    {panel && <aside id="field-workspace" className="field-sheet" aria-label={titles[panel]}>
      <div className="sheet-head" tabIndex={-1} ref={heading}><span>Nālandā Mahāvihāra</span><button aria-label="Close workspace" onClick={close}>×</button></div>
      {panel === "day" ? <Journal/> : <FieldResearch/>}
    </aside>}
  </>;
}
