import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useStore } from "../store";

/** One game-second, in hours. At the walking clock the sun moves ~0.004° in that time, too little to see. */
const STEP = 1 / 3600;

/**
 * Advances the hour while playing (speed = game-minutes per real second). Writes once a game-second has gathered
 * (once a second at the walking clock, every frame in a time-lapse), so subscribers do not re-render every frame
 * while the sun, shadows and people still move smoothly.
 */
export function Clock() {
  const acc = useRef(0);
  useFrame((_, dt) => {
    const st = useStore.getState();
    if (!st.playing) return;
    acc.current += Math.min(dt, 0.1) * (st.speed / 60);
    if (acc.current >= STEP) {
      st.setHour((st.hour + acc.current) % 24);
      acc.current = 0;
    }
  });
  return null;
}
