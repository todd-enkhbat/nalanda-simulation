import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useStore } from "../store";
import { weatherAt } from "../sim/weather";
import { startAudio, updateAudio } from "../sim/audio";
import { sample, type Sample } from "../sim/routine";

const tmp: Sample = { pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 };

/** Starts audio on the first click (browsers require a gesture) and feeds it the scene each frame. */
export function Soundscape() {
  const camera = useThree((s) => s.camera);
  const near = useRef({ chant: 0, voices: 0, t: 0 });
  useEffect(() => {
    const go = () => { if (useStore.getState().sound) startAudio(); };
    window.addEventListener("pointerdown", go);
    window.addEventListener("keydown", go);
    return () => { window.removeEventListener("pointerdown", go); window.removeEventListener("keydown", go); };
  }, []);
  useFrame(({ clock }) => {
    const st = useStore.getState();
    if (!st.sound) return;
    const w = weatherAt(st.dayOfYear, st.hour, st.weather);
    // every half second: how many people chanting / lecturing within earshot
    if (clock.elapsedTime - near.current.t > 0.5) {
      near.current.t = clock.elapsedTime;
      let chant = 0, voices = 0;
      const agents = (window as any).__people?.agents ?? [];
      for (const a of agents) {
        sample(a, st.hour, tmp);
        if (tmp.pose === "hidden") continue;
        const d = tmp.pos.distanceTo(camera.position);
        if (d > 60) continue;
        const k = 1 / (1 + (d / 12) ** 2);
        if (tmp.act === "chanting" || tmp.act === "procession") chant += k;
        if (tmp.act === "forenoonLecture" || tmp.act === "afternoonLecture" || tmp.act === "debate" || tmp.act === "vinayaExam") voices += k;
      }
      near.current.chant = Math.min(1, chant / 6);
      near.current.voices = Math.min(1, voices / 6);
    }
    updateAudio({ hour: st.hour, rain: w.rain, night: st.hour < 5 || st.hour > 19, chant: near.current.chant, voices: near.current.voices, outdoors: 1 });
  });
  return null;
}
