import { useLayoutEffect, useRef, useState } from "react";
import { audioOn, startAudio, stopAudio } from "../sim/audio";
import { rooms, type RoomId } from "./rooms";
import { openStudy } from "./state";

const path = import.meta.env.BASE_URL + "film/";
const sequence: { at: number; label: string; room: RoomId }[] = [
  { at: 0, label: "Dew", room: "water" },
  { at: 4, label: "The west tank", room: "journey" },
  { at: 9, label: "The walk", room: "robe" },
  { at: 14, label: "The court", room: "teaching" },
  { at: 19, label: "The lesson", room: "manuscript" },
  { at: 23, label: "The precinct", room: "architecture" },
];

export function Film() {
  const player = useRef<HTMLVideoElement>(null);
  const [shot, setShot] = useState(0);
  const [failed, fail] = useState(false);
  const { room } = sequence[shot];
  useLayoutEffect(() => {
    const sound = audioOn();
    if (sound) stopAudio();
    return () => {
      if (sound) startAudio();
    };
  }, []);
  function cue(index: number) {
    const v = player.current;
    if (v) {
      v.currentTime = sequence[index].at;
      setShot(index);
      v.focus({ preventScroll: true });
    }
  }
  return (
    <section className="study-screening">
      <div>
        <small>Short film · 30 seconds</small>
        <h2>An imagined morning</h2>
        {failed ? (
          <p role="alert">
            Playback is unavailable.{" "}
            <a href={path + "Nalanda-1080p.mp4"} download>
              Download the film
            </a>
          </p>
        ) : (
          <video
            controls
            playsInline
            preload="metadata"
            poster={path + "Poster.webp"}
            aria-label="An imagined morning"
            ref={player}
            onError={() => fail(true)}
            onTimeUpdate={(e) => {
              const t = e.currentTarget.currentTime;
              setShot(Math.max(0, sequence.filter((s) => s.at <= t).length - 1));
            }}
            src={path + "Nalanda-1080p.mp4"}
          >
            <track kind="captions" src={import.meta.env.BASE_URL + "morning.vtt"} srcLang="en" label="English" />
          </video>
        )}
        <div className="study-tools film-credit">
          <span>A reconstruction with an original score</span>
          <a href={path + "Credits.txt"} target="_blank" rel="noreferrer">
            Credits ↗
          </a>
          <a href={path + "Evidence.json"} download>
            Evidence (JSON)
          </a>
        </div>
        <details className="study-note">
          <summary>Film description</summary>
          <p>
            A bead runs down a lotus leaf. Across the water, a tower comes into focus. A pupil in orange walks a
            tree-lined path. The camera passes into a brick court, then looks over a manuscript toward a seated teacher.
            The roofs and groves recede as the camera climbs. The film has music and ambient sound without dialogue.
          </p>
        </details>
      </div>
      <aside>
        <small>Jump to a shot</small>
        {sequence.map((s, i) => (
          <button key={s.at} disabled={failed} onClick={() => cue(i)} aria-current={i === shot}>
            <span>0:{String(s.at).padStart(2, "0")}</span>
            {s.label}
          </button>
        ))}
        <p className="study-note">Study this scene</p>
        <button onClick={() => openStudy(room, "rooms")}>{rooms[room].name} →</button>
      </aside>
    </section>
  );
}
