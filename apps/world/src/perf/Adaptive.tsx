import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { useStore } from "../store";
import { frameBudget } from "./frameBudget";
import { useArrival } from "../sim/arrival";

export function Adaptive() {
  const measure = useMemo(frameBudget, []);
  const compact = useMemo(() => matchMedia("(pointer:coarse), (max-width: 820px)"), []);
  useFrame((_, dt) => {
    if (document.hidden || useArrival.getState().playing) return;
    const { quality } = useStore.getState();
    const next = measure(dt, quality, compact.matches ? "medium" : "high");
    if (next !== quality) useStore.setState({ quality: next });
  });
  return null;
}
