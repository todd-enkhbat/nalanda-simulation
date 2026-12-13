import {useJourney,morning} from "../sim/journey";
import { useFrame } from "@react-three/fiber";
import { useStore } from "../store";
import { walkingClock } from "./residentMotion";

export const residentClock = walkingClock();

export function Clock() {
  // Sample before People. Keep React updates at most once per game second.
  useFrame((_, dt) => {
    const st = useStore.getState();
    const j = useJourney.getState();
    if (j.active) { residentClock.hour=morning+j.time/3600; return; }
    const next = residentClock.advance(st.hour, st.speed, dt, st.playing);
    if (next !== undefined) st.setHour(next);
  }, -2);
  return null;
}
