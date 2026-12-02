import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { useFrame, useThree } from "@react-three/fiber";
import { sample, type Sample } from "../sim/routine";
import { GREETING, lineFor, type Line } from "../sim/speech";
import { useStore } from "../store";
import { ME } from "./me";

const tmp: Sample = { pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 };
const MAX = 4, RANGE = 14;

/** Speech bubbles over the few nearest people who are talking: quotations from the curriculum, chants, greetings. */
export function Chatter() {
  const camera = useThree((s) => s.camera);
  const show = useStore((s) => s.labels);
  const [said, setSaid] = useState<{ i: number; line: Line }[]>([]);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const greeted = useRef(new Map<number, number>());

  useEffect(() => {
    const tick = () => {
      const w = (window as any).__people;
      if (!w) return;
      const hour = useStore.getState().hour, t = performance.now() / 1000;
      const out: { i: number; line: Line; d: number }[] = [];
      w.agents.forEach((a: any, i: number) => {
        sample(a, hour, tmp);
        if (tmp.pose === "hidden") return;
        const d = Math.hypot(tmp.pos.x - ME.eye.x, tmp.pos.z - ME.eye.z);
        if (d > RANGE || Math.abs(ME.eye.y - 1.6 - tmp.pos.y) > 3) return;
        // a greeting when you come close (once per approach)
        const g = greeted.current.get(i);
        if (d < 2.6 && tmp.act !== "lastWatch" && tmp.act !== "firstWatch" && (g === undefined || t - g > 40)) greeted.current.set(i, t);
        if (g !== undefined && t - g < 3.5) { out.push({ i, line: GREETING[i % GREETING.length], d: 0 }); return; }
        const line = lineFor(a, tmp.act, t);
        if (line) out.push({ i, line, d });
      });
      out.sort((p, q) => p.d - q.d);
      setSaid(out.slice(0, MAX));
      // the nearest speaker as a subtitle on a leaf (used when floating labels are off)
      const top = out[0];
      const role = top ? (w.agents[top.i].role as string) : "";
      const prev = useStore.getState().subtitle;
      const next = top ? { who: role, text: top.line.text, sa: top.line.sa, src: top.line.src } : null;
      if ((prev?.text ?? "") !== (next?.text ?? "")) useStore.setState({ subtitle: next });
    };
    tick();
    const h = setInterval(tick, 700);
    return () => clearInterval(h);
  }, [camera]);

  useFrame(() => {
    const w = (window as any).__people;
    if (!w) return;
    const hour = useStore.getState().hour;
    said.forEach((s, k) => {
      const g = groups.current[k];
      if (!g) return;
      sample(w.agents[s.i], hour, tmp);
      g.position.set(tmp.pos.x, tmp.pos.y + (tmp.pose === "sit" ? 1.35 : 1.95) * w.agents[s.i].height, tmp.pos.z);
    });
  });

  if (!show) return null;
  return (
    <>
      {/* fixed slots so the HTML overlays are not remounted as speakers change */}
      {Array.from({ length: MAX }, (_, k) => {
        const s = said[k];
        return (
          <group key={k} ref={(g) => { groups.current[k] = g; }} visible={!!s}>
            <Html center zIndexRange={[6, 0]} style={{ pointerEvents: "none", display: s ? "block" : "none" }}>
              <div className="bubble" key={s?.line.text} title={s?.line.src}>{s?.line.text}</div>
            </Html>
          </group>
        );
      })}
    </>
  );
}
