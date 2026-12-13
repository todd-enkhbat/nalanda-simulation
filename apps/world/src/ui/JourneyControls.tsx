import { useEffect, useState } from "react";
import { useJourney, endJourney, leaveCamera, duration } from "../sim/journey";
import { useStore } from "../store";
import { audioOn, startAudio, stopAudio } from "../sim/audio";
import { openStudy } from "../study/state";
import "./journey.css";

const format = (t: number) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
function playback() {
  const { paused, time } = useJourney.getState();
  useJourney.setState({ paused: !paused, time: time >= duration ? 0 : time });
}
function examine() {
  useJourney.setState({ paused: true });
  openStudy("manuscript", "object", "open");
}
export function JourneyControls() {
  const ready = useJourney((s) => s.ready),
    paused = useJourney((s) => s.paused),
    free = useJourney((s) => s.free);
  const t = useJourney((s) => Math.floor(s.time * 10) / 10);
  const [enabled, setEnabled] = useState(audioOn);
  const sound = useStore((s) => s.sound) && enabled;
  const [clean, setClean] = useState(false);
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey || e.key === "Tab") return;
      if (e.key === "Escape") {
        endJourney();
        e.preventDefault();
        e.stopImmediatePropagation();
        return;
      }
      if (!useJourney.getState().ready) return;
      if (
        e.target instanceof HTMLElement &&
        e.target.closest("input,button") &&
        ["Space", "Enter", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "End", "Home"].includes(e.code)
      )
        return;
      if (
        [
          "KeyW",
          "KeyA",
          "KeyS",
          "KeyD",
          "ArrowUp",
          "ArrowDown",
          "ArrowLeft",
          "ArrowRight",
          "ShiftLeft",
          "ShiftRight",
        ].includes(e.code)
      ) {
        if (!e.code.startsWith("Shift")) leaveCamera();
        return;
      }
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === "KeyH") {
        setClean((c) => !c);
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        playback();
      }
      if (e.code === "KeyE") examine();
    };
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => {
      if (media.matches) useJourney.setState({ paused: true });
    };
    const followAudio = () => setEnabled(audioOn());
    const tick = setInterval(followAudio, 350);
    window.addEventListener("keydown", onKey, true);
    media.addEventListener("change", motion);
    const timeout = setTimeout(() => setMissing(true), 20000);
    return () => {
      window.removeEventListener("keydown", onKey, true);
      media.removeEventListener("change", motion);
      clearTimeout(timeout);
      clearInterval(tick);
    };
  }, []);
  useEffect(() => {
    if (paused) setClean(false);
  }, [paused]);
  const label = t >= duration ? "Replay" : paused ? "Play" : "Pause";
  const title =
    t < 13
      ? "The manuscript"
      : t < 34
        ? "At the gate"
        : t < 49
          ? "Across the threshold"
          : t < 62
            ? "The lesson"
            : "A painted leaf";
  if (ready && clean && !paused)
    return (
      <button className="journey-show" aria-label="Show controls" onClick={() => setClean(false)}>
        Show controls
      </button>
    );
  return (
    <section className={"journey" + (!ready ? " preparing" : "")} aria-label="Follow the manuscript">
      <header>
        <div>
          <small>Nālandā　 /　 An imagined morning</small>
          <h1>{ready ? title : missing ? "Still loading the figures…" : "Preparing the walk…"}</h1>
        </div>
        <div className="journey-actions">
          {ready && !paused && (
            <button aria-label="Hide controls" title="Hide controls (H)" onClick={() => setClean(true)}>
              <svg
                aria-hidden="true"
                width="19"
                height="19"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.5"
                viewBox="0 0 20 20"
              >
                <path d="M3 8V3h5m4 0h5v5m0 4v5h-5m-4 0H3v-5" />
              </svg>
            </button>
          )}
          <button onClick={endJourney} aria-label="Exit to campus">
            Exit <span aria-hidden="true">×</span>
          </button>
        </div>
      </header>
      {ready && (
        <footer>
          {!sound && !paused && (
            <div className="journey-sound" aria-live="polite">
              {t < 26.9
                ? "Footsteps on earth"
                : t < 33
                  ? "Footsteps pass"
                  : t < 37
                    ? "Footsteps on earth"
                    : t < 55
                      ? "Footsteps on brick"
                      : t < 62
                        ? "Recitation in the courtyard"
                        : t < 63.5
                          ? "Wood touches wood"
                          : t < 66.5
                            ? "Cord sliding"
                            : t < 69.7
                              ? "Cover lifted"
                              : "A stylus scratches"}
            </div>
          )}
          {t >= 61 && <div className="journey-credit">The Met · 2001.445c　 /　 A later comparison</div>}
          <div className="journey-row">
            <button onClick={playback} aria-label={label} title={label + " (Space)"}>
              <svg width="18" height="18" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                <path d={paused ? "M4 2L18 10L4 18Z" : "M4 2H8V18H4ZM12 2H16V18H12Z"} />
              </svg>
            </button>
            <time>
              {format(t)} <span>/ {format(duration)}</span>
            </time>
            <input
              type="range"
              min={0}
              max={duration}
              step={0.1}
              value={t}
              aria-valuetext={format(t) + " · " + title}
              aria-label="Journey time"
              onChange={(e) => useJourney.setState({ time: +e.target.value, paused: true, free: false })}
            />
            <button
              aria-pressed={sound}
              onClick={() => {
                useStore.getState().setSound(!sound);
                sound ? stopAudio() : startAudio();
                setEnabled(!sound);
              }}
            >
              Sound {sound ? "on" : "off"}
            </button>
            <button onClick={() => (free ? useJourney.setState({ free: false }) : leaveCamera())}>
              {free ? "Rejoin monk" : "Walk freely"}
            </button>
            <button className="journey-compare" onClick={examine}>
              Examine leaf
            </button>
          </div>
        </footer>
      )}
    </section>
  );
}
