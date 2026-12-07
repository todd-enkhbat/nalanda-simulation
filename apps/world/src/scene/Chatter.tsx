import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { useFrame } from "@react-three/fiber";
import { getResidentWorld, LIVE } from "./People";
import type { ActivityId } from "../sim/activities";
import { lineFor, type Line } from "../sim/speech";
import { useStore } from "../store";
import { siddham } from "../ui/sa";
import { ME } from "./me";

const MAX = 4,
  RANGE = 14;
const forms = {
  dialogue: "Composed dialogue",
  reading: "Text reading",
  action: "Modeled action",
};
interface Speaker {
  i: number;
  line: Line;
  distance: number;
}

export function Chatter() {
  const show = useStore((s) => s.labels);
  const lang = useStore((s) => s.lang);
  const [said, setSaid] = useState<Speaker[]>([]);
  const groups = useRef<(THREE.Group | null)[]>([]);

  useEffect(() => {
    const tick = () => {
      const world = getResidentWorld();
      const second = Math.floor(useStore.getState().hour * 3600);
      const out: Speaker[] = [];
      // Use the activity, gesture and position that the resident animation actually displayed.
      if (world && world.agents.length === LIVE.n) {
        for (let i = 0; i < LIVE.n; i++) {
          if (
            LIVE.pose[i] === "hidden" ||
            Math.abs(ME.eye.y - 1.6 - LIVE.y[i]) > 3
          )
            continue;
          const distance = Math.hypot(
            LIVE.x[i] - ME.eye.x,
            LIVE.z[i] - ME.eye.z,
          );
          if (distance > RANGE) continue;
          const line = lineFor(
            world.agents[i],
            LIVE.act[i] as ActivityId,
            second,
            !!LIVE.greeting[i],
          );
          if (line) out.push({ i, line, distance });
        }
      }
      out.sort((a, b) => a.distance - b.distance);
      const nearest = out.slice(0, MAX);
      setSaid((current) =>
        current.length === nearest.length &&
        current.every(
          (old, i) => old.i === nearest[i].i && old.line === nearest[i].line,
        )
          ? current
          : nearest,
      );
      const first = out.find((speaker) => speaker.line.form !== "action");
      const next =
        first && world
          ? {
              who: world.agents[first.i].role,
              text: first.line.text,
              sa: first.line.sa,
              src: first.line.src,
            }
          : null;
      const prev = useStore.getState().subtitle;
      if (
        prev?.who !== next?.who ||
        prev?.text !== next?.text ||
        prev?.src !== next?.src ||
        prev?.sa !== next?.sa
      )
        useStore.setState({ subtitle: next });
    };
    tick();
    const h = setInterval(tick, 700);
    return () => {
      clearInterval(h);
      useStore.setState({ subtitle: null });
    };
  }, []);

  useFrame(() => {
    if (!show) return;
    const world = getResidentWorld();
    said.forEach((speaker, k) => {
      const g = groups.current[k],
        i = speaker.i;
      if (!g) return;
      const agent = world?.agents[i];
      g.visible = !!agent && i < LIVE.n && LIVE.pose[i] !== "hidden";
      if (g.visible && agent)
        g.position.set(
          LIVE.x[i],
          LIVE.y[i] + (LIVE.pose[i] === "sit" ? 1.35 : 1.95) * agent.height,
          LIVE.z[i],
        );
    });
  });

  if (!show) return null;
  return (
    <>
      {Array.from({ length: MAX }, (_, k) => {
        const s = said[k];
        return (
          <group
            key={k}
            ref={(g) => {
              groups.current[k] = g;
            }}
            visible={!!s}
          >
            <Html
              center
              zIndexRange={[6, 0]}
              style={{ pointerEvents: "none", display: s ? "block" : "none" }}
            >
              {s && (
                <div className="bubble" key={s.line.text} title={s.line.src}>
                  <small style={{ display: "block", fontSize: "0.7em" }}>
                    {forms[s.line.form]}
                  </small>
                  {lang === "sa" && s.line.sa ? (
                    <span lang="sa">
                      <span className="sid">{siddham(s.line.sa)}</span>
                      <br />
                      <span lang="sa-Latn">{s.line.sa}</span>
                    </span>
                  ) : (
                    s.line.text
                  )}
                </div>
              )}
            </Html>
          </group>
        );
      })}
    </>
  );
}
