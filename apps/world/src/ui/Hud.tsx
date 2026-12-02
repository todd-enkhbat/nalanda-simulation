import { useStore, type Mode } from "../store";
import { counts } from "../content";
import { CERT_COLOURS } from "../scene/World";
import { weatherAt, type WeatherKind } from "../sim/weather";
import { startAudio, stopAudio, setVolume, volumes } from "../sim/audio";
import { T, LangToggle } from "./T";

/** Draft periods (docs/ARCHITECTURE.md §4.1) — to be replaced by sourced period claims. */
const PERIODS = [
  { from: -Infinity, to: 415, label: "Before the monastery" },
  { from: 415, to: 455, label: "Gupta foundation (c. 427)" },
  { from: 455, to: 600, label: "Gupta–post-Gupta growth" },
  { from: 600, to: 700, label: "Age of Xuanzang and Yijing" },
  { from: 700, to: 750, label: "8th century" },
  { from: 750, to: 1190, label: "Pāla flourishing" },
  { from: 1190, to: 1235, label: "Destruction and decline" },
  { from: 1235, to: 1812, label: "Abandoned mounds" },
  { from: 1812, to: 1915, label: "Rediscovery" },
  { from: 1915, to: 1938, label: "ASI excavations" },
  { from: 1938, to: Infinity, label: "Ruins today" },
];

const era = (y: number) => PERIODS.find((p) => y >= p.from && y < p.to)?.label ?? "";
const fmtYear = (y: number) => (y < 0 ? `${-y} BCE` : `${y} CE`);
const fmtHour = (h: number) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const month = (d: number) => MONTHS[Math.min(11, Math.floor(((d - 1) / 365) * 12))];

export function Hud() {
  const { year, hour, dayOfYear, mode, locked, flying, setYear, setHour, setDay, setMode, playing, setPlaying, speed, setSpeed } = useStore();
  useStore((s) => s.view); useStore((s) => s.map); useStore((s) => s.quality); useStore((s) => s.lang);
  const modes: [Mode, string][] = [
    ["reconstruction", "Reconstruction"],
    ["evidence", "Evidence"],
    ["plan", "Plan"],
  ];
  return (
    <>
      <header className="title">
        <h1><T en="Walk Nālandā" /></h1>
        <div className="sub">
          Unofficial student project · {counts.claims} claims · {counts.excerpts} excerpts · {counts.sources} sources
        </div>
      </header>

      <details className="warning">
        <summary>About this model</summary>
        Early build. <b>Dimensions</b> from the ASI excavation reports; <b>positions</b> from mapped ruin outlines (© OpenStreetMap
        contributors, ODbL) — which ruin is which number is inferred. One site-wide chronology for now. Textures, trees and lighting are atmosphere, not evidence — switch to
        Evidence view to see what is attested.
      </details>

      {mode !== "plan" && !locked && (
        <button id="walk" className="walk">
          <b>Click to walk</b>
          <span>WASD move · Shift run · Space jump · V first/third person · M map · I room notes · J folios found · F fly (Space up, C/Q down) · E inspect · Esc cursor</span>
        </button>
      )}
      {mode !== "plan" && locked && <div className="crosshair">+</div>}
      {mode !== "plan" && flying && <div className="flying">Flying · press F to land</div>}

      {mode === "evidence" && (
        <div className="legend">
          {Object.entries(CERT_COLOURS).map(([k, c]) => (
            <span key={k}>
              <i style={{ background: c }} /> {k}
            </span>
          ))}
        </div>
      )}

      <footer className="controls">
        <div className="row">
          <label>
            <span className="big">{fmtYear(year)}</span> <span className="era">{era(year)}</span>
          </label>
          <input type="range" min={380} max={2026} step={1} value={year} onChange={(e) => setYear(+e.target.value)} />
        </div>
        <div className="row small">
          <button className="play" onClick={() => setPlaying(!playing)} aria-label={playing ? "Pause time" : "Play time"}>{playing ? "❚❚" : "▶"}</button>
          <select className="speed" value={speed} onChange={(e) => setSpeed(+e.target.value)} aria-label="Time speed">
            <option value={1}>1 min/s</option>
            <option value={5}>5 min/s</option>
            <option value={20}>20 min/s</option>
            <option value={60}>1 h/s</option>
          </select>
          <label><T en="Time" inline /> {fmtHour(hour)}</label>
          <input type="range" min={4} max={20} step={0.05} value={hour} onChange={(e) => setHour(+e.target.value)} />
          <label><T en="Season" inline /> {month(dayOfYear)}</label>
          <input type="range" min={1} max={365} step={1} value={dayOfYear} onChange={(e) => setDay(+e.target.value)} />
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
            <button className={useStore.getState().map ? "on" : ""} title="M" onClick={() => useStore.setState({ map: !useStore.getState().map })}><T en="Map" inline /></button>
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
            <button className={useStore.getState().guide ? "on" : ""} onClick={() => useStore.getState().setGuide(!useStore.getState().guide)}><T en="Guide" inline /></button>
            {modes.map(([m, l]) => (
              <button key={m} className={mode === m ? "on" : ""} onClick={() => setMode(m)}>
                <T en={l} inline />
              </button>
            ))}
          </div>
        </div>
      </footer>
    </>
  );
}
