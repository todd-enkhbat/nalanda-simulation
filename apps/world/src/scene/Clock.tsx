import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { useStore } from "../store";

/** Advances the hour while playing (speed = game-minutes per real second); writes every frame so the sun, shadows and people move smoothly. */
export function Clock() {
  const acc = useRef(0);
  useFrame((_, dt) => {
    const st = useStore.getState();
    if (!st.playing) return;
    acc.current += Math.min(dt, 0.1) * (st.speed / 60);
    if (acc.current > 0) {
      st.setHour((st.hour + acc.current) % 24);
      acc.current = 0;
    }
  });
  return null;
}
