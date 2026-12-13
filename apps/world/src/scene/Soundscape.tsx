import { masonryBetween,refreshWalls } from "./occlusion";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { useStore } from "../store";
import { weatherAt } from "../sim/weather";
import { startAudio, updateAudio, type AudioScene } from "../sim/audio";
import { buildStructures } from "../generate/structures";
import { ME } from "./me";

/**
 * Feeds the sound engine: where you are and which way you face, how enclosed the space is (courts and verandahs ring,
 * fields are open), where the nearest chanting or recitation is coming from (from what people are actually doing),
 * and a few points in the groves for birds to call from. Audio starts on the first click or key (browser rule).
 */
export function Soundscape() {
  const scene = useThree(s=>s.scene);
  const camera = useThree((s) => s.camera);
  const monasteries = useMemo(() => buildStructures().filter((s) => s.plan), []);
  const st8 = useRef({ t: 0, enclosed: 0, chantAt: null as AudioScene["chantAt"], reciteAt: null as AudioScene["reciteAt"], voices: 0, groves: [] as AudioScene["groves"] });
  useEffect(() => {
    const go = () => { if (useStore.getState().sound) startAudio(); };
    window.addEventListener("pointerdown", go);
    window.addEventListener("keydown", go);
    return () => { window.removeEventListener("pointerdown", go); window.removeEventListener("keydown", go); };
  }, []);
  const fwd = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }, dt) => {
    const s = useStore.getState();
    if (!s.sound) return;
    const w = weatherAt(s.dayOfYear, s.hour, s.weather);
    const S = st8.current;
    if (clock.elapsedTime - S.t > 0.5) {
      S.t = clock.elapsedTime;
      // how enclosed: inside a monastery's walls
      let enc = 0;
      for (const m of monasteries) {
        const r = (m.rot * Math.PI) / 180, dx = ME.eye.x - m.x, dz = ME.eye.z - m.z;
        const lx = dx * Math.cos(r) - dz * Math.sin(r), lz = dx * Math.sin(r) + dz * Math.cos(r), p = m.plan!;
        if (Math.abs(lx) < p.hx && Math.abs(lz) < p.hz) enc = Math.abs(lx) < p.court.x && Math.abs(lz) < p.court.z ? 0.65 : 1;
      }
      S.enclosed = enc;
      // chanting and recitation: the monastery nearest you where many are doing it now
      const live = (window as any).__live;
      let best: AudioScene["chantAt"] = null, bestR: AudioScene["reciteAt"] = null, bc = 0, br = 0, voices = 0;
      if (live?.n) for (const m of monasteries) {
        let c = 0, rc = 0;
        for (let i = 0; i < live.n; i++) {
          if (live.pose[i] === "hidden") continue;
          if (Math.abs(live.x[i] - m.x) > 45 || Math.abs(live.z[i] - m.z) > 45) continue;
          const a = live.act[i];
          if (a === "chanting" || a === "procession" || a === "firstWatch") c++;
          if (a === "vinayaExam" || a === "forenoonLecture" || a === "afternoonLecture" || a === "debate") rc++;
        }
        const d = Math.hypot(ME.eye.x - m.x, ME.eye.z - m.z);
        if (c > 3 && c / (1 + d / 60) > bc) { bc = c / (1 + d / 60); best = { x: m.x, y: m.plan!.COURT + 1.2, z: m.z, level: Math.min(1, c / 25) }; }
        if (rc > 3 && rc / (1 + d / 60) > br) { br = rc / (1 + d / 60); bestR = { x: m.x, y: m.plan!.COURT + 1.2, z: m.z, level: Math.min(1, rc / 30) }; }
        voices += rc / (1 + (d / 30) ** 2);
      }
      refreshWalls(scene,s.year+s.dating,clock.elapsedTime);
      for(const source of [best,bestR]){
        if(source && masonryBetween(ME.eye,source)){
          source.level*=.23;
          if(source===bestR)voices*=.32;
        }
      }
      S.chantAt = best; S.reciteAt = bestR; S.voices = Math.min(1, voices / 20);
      // birds call from points in the trees around you
      S.groves = Array.from({ length: 6 }, (_, k) => { const a = k * 1.05 + clock.elapsedTime * 0.01, d = 50 + (k % 3) * 35; return { x: ME.eye.x + Math.cos(a) * d, y: 8, z: ME.eye.z + Math.sin(a) * d }; });
    }
    camera.getWorldDirection(fwd);
    updateAudio({
      inhabited: !!(window as any).__people?.agents?.length, hour: s.hour, day: s.dayOfYear, rain: w.rain, night: s.hour < 5 || s.hour > 19,
      listener: { x: ME.eye.x, y: ME.eye.y, z: ME.eye.z, fx: fwd.x, fz: fwd.z },
      enclosed: S.enclosed, chantAt: S.chantAt, reciteAt: S.reciteAt, voices: S.voices, groves: S.groves,
    });
    void dt;
  });
  return null;
}
