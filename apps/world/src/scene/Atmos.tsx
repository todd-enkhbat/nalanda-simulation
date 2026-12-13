import {wetClay} from "./textures";
import { useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { AtmosphereEffect } from "./AtmosphereEffect";
import { useStore } from "../store";
import { weatherAt } from "../sim/weather";

const ss = THREE.MathUtils.smoothstep;
const lerpC = (a: THREE.Color, b: THREE.Color, t: number, out: THREE.Color) => out.copy(a).lerp(b, THREE.MathUtils.clamp(t, 0, 1));
const C = (r: number, g: number, b: number) => new THREE.Color(r, g, b);
const NOON_SUN = C(1.0, 0.95, 0.86), LOW_SUN = C(1.0, 0.52, 0.26);
const DAY_MIST = C(0.72, 0.77, 0.84), DAWN_MIST = C(0.95, 0.78, 0.66), NIGHT_MIST = C(0.05, 0.07, 0.11);

/** The atmosphere pass, driven every frame by the clock and the weather model. */
export function AtmosPass() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const fx = useMemo(() => new AtmosphereEffect(camera), [camera]);
  if (import.meta.env.DEV) (window as any).__atmos = fx;
  const tmp = useMemo(() => ({ a: new THREE.Color(), b: new THREE.Color() }), []);
  useFrame(() => {
    const st = useStore.getState();
    const sun = (window as any).__sun as THREE.Vector3 | undefined;
    if (!sun) return;
    const w = weatherAt(st.dayOfYear, st.hour, st.weather);
    wetClay.value=w.rain;
    const h = st.hour;
    const up = sun.y;
    const day = ss(up, -0.16, 0.25), low = 1 - ss(up, 0.02, 0.4), sunUp = ss(up, -0.04, 0.06);
    fx.u<THREE.Vector3>("uSunDir").set(sun.x, Math.max(sun.y, -0.1), sun.z).normalize();
    // sun colour (linear HDR): gold when low, near white at noon, gone at night
    lerpC(NOON_SUN, LOW_SUN, low, fx.u<THREE.Color>("uSunCol")).multiplyScalar((0.4 + 1.4 * sunUp) * day * (1 - 0.7 * w.cloud * (w.cloud > 0.5 ? 1 : 0.4)));
    // ground mist: thick at winter dawns and after rain, a breath of it at dusk (hearth smoke), faint by day
    const dawn = ss(h, 4.5, 6.0) * (1 - ss(h, 7.0, 9.5));
    const dusk = ss(h, 17.0, 18.5) * (1 - ss(h, 21, 23));
    const mist = 0.00036 + 0.005 * w.fog * (1 - ss(h, 8.0, 10.0)) + 0.0045 * dawn * (0.4 + w.haze) + 0.003 * dusk + 0.008 * w.rain;
    fx.uniforms.get("uMist")!.value = mist;
    fx.uniforms.get("uMistFall")!.value = 0.22 - 0.1 * w.rain; // ~4.5 m scale height; deeper in rain
    lerpC(DAY_MIST, DAWN_MIST, low * (0.5 + 0.5 * dawn + 0.5 * dusk), tmp.a);
    lerpC(NIGHT_MIST, tmp.a, day, fx.u<THREE.Color>("uMistCol")).multiplyScalar(0.55 + 0.6 * day);
    fx.uniforms.get("uHaze")!.value = 0.09 + w.haze * 0.42 + w.fog * 0.35;
    // shafts: strongest when the air is moist or dusty and the sun is low
    fx.uniforms.get("uRays")!.value = sunUp * (0.045 + 0.65 * low) * (0.3 + 1.6 * Math.min(1, mist * 60) + 0.6 * w.haze) * (1 - w.rain);
    // grade: cool lifted shadows at dawn/night, warm highlights at the golden hours
    const night = 1 - day;
    fx.u<THREE.Color>("uShadowTint").setRGB(1 - 0.06 * low - 0.12 * night, 1 - 0.02 * low - 0.06 * night, 1 + 0.06 * low + 0.12 * night);
    fx.u<THREE.Color>("uHighTint").setRGB(1 + 0.07 * low * day, 1 + 0.01 * low * day, 1 - 0.08 * low * day);
  });
  return <primitive object={fx} dispose={null} />;
}
