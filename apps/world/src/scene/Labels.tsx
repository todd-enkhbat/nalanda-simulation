import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { Html } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { buildStructures, stateAt } from "../generate/structures";
import { ACTIVITIES, sample, type ActivityId, type Sample } from "../sim/routine";
import { placeRole } from "../ui/places";
import { useStore } from "../store";

const tmp: Sample = { pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 };

/** Floating labels: what each building was, and what is happening there now (tallied from the people inside). */
export function Labels() {
  const show = useStore((s) => s.labels);
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const camera = useThree((s) => s.camera);
  const structures = useMemo(() => buildStructures(), []);
  const [now, setNow] = useState<Record<string, { act: ActivityId; n: number } | undefined>>({});
  const [near, setNear] = useState<Set<string>>(new Set());

  useEffect(() => {
    const tick = () => {
      const w = (window as any).__people;
      const hour = useStore.getState().hour;
      const tally: Record<string, Record<string, number>> = {};
      if (w) for (const a of w.agents) {
        sample(a, hour, tmp);
        if (tmp.pose === "hidden" || tmp.pose === "walk") continue;
        // nearest structure within 45 m
        let best: string | null = null, bd = 45;
        for (const s of structures) { const d = Math.hypot(s.x - tmp.pos.x, s.z - tmp.pos.z); if (d < bd) { bd = d; best = s.id; } }
        if (!best) continue;
        (tally[best] ??= {})[tmp.act] = (tally[best][tmp.act] ?? 0) + 1;
      }
      const out: typeof now = {};
      for (const [id, t] of Object.entries(tally)) {
        const [act, n] = Object.entries(t).sort((p, q) => q[1] - p[1])[0];
        out[id] = { act: act as ActivityId, n };
      }
      setNow(out);
      // only the three nearest buildings are labelled, so the view stays clear
      setNear(new Set(structures.map((s) => [s.id, Math.hypot(s.x - camera.position.x, s.z - camera.position.z)] as const)
        .filter(([, d]) => d < 170).sort((p, q) => p[1] - q[1]).slice(0, 2).map(([id]) => id)));
    };
    tick();
    const t = setInterval(tick, 1500);
    return () => clearInterval(t);
  }, [structures, camera]);

  if (!show || mode === "plan") return null;
  return (
    <>
      {structures.map((s) => {
        const st = stateAt(s, year, dating).state;
        const hide = st === "absent" || !near.has(s.id); // kept mounted (hidden) so overlays are not remounted
        const r = placeRole(s.id);
        const live = now[s.id];
        const standing = st === "standing";
        return (
          <Html key={s.id} position={[s.x, 18, s.z]} center zIndexRange={[5, 0]} style={{ pointerEvents: "none", display: hide ? "none" : "block" }}>
            <div className="plabel">
              <b>{s.name}</b>
              <span>{standing ? r.title : st === "mound" ? "Buried mound" : "Ruin"}</span>
              {standing && live && <em>Now: {ACTIVITIES[live.act].label} · {live.n}</em>}
            </div>
          </Html>
        );
      })}
    </>
  );
}
