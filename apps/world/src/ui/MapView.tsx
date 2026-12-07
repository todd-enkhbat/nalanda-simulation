import { db } from "../content";
import { useEffect, useMemo, useRef } from "react";
import { useStore } from "../store";
import { buildStructures, stateAt } from "../generate/structures";
import { pondRing, PONDS } from "../scene/terrain";
import { ME } from "../scene/me";
import { T } from "./T";
import { SA, siddham } from "./sa";

/**
 * The campus as a plan drawn in ink on a palm leaf: building outlines (standing, ruined or buried, by the year),
 * tanks, people, and you. Click a building to walk to it. M opens and closes it.
 */
const W = 900, H = 420;
export function MapView() {
  const open = useStore((s) => s.map);
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const lang = useStore((s) => s.lang);
  const cv = useRef<HTMLCanvasElement>(null);
  const structures = useMemo(() => buildStructures(), []);
  // map frame: the precinct runs north–south; draw north to the left so it fits a long leaf
  const view = { x0: -200, x1: 150, z0: -470, z1: 110 };
  const sx = (z: number) => ((view.z1 - z) / (view.z1 - view.z0)) * (W - 40) + 20; // north (−z) → right? keep north left
  const sy = (x: number) => ((x - view.x0) / (view.x1 - view.x0)) * (H - 40) + 20;
  const toPx = (x: number, z: number) => [W - sx(z), sy(x)] as const; // north at left, west at top
  useEffect(() => {
    if (!open) return;
    let raf = 0;
    const draw = () => {
      const c = cv.current;
      if (!c) return;
      const g = c.getContext("2d")!;
      g.clearRect(0, 0, W, H);
      g.lineJoin = "round";
      // tanks
      g.fillStyle = "rgba(40,80,70,.35)"; g.strokeStyle = "rgba(42,24,11,.6)";
      for (const p of PONDS) {
        g.beginPath();
        pondRing(p).forEach(([x,z],i)=>{
          const [px,py]=toPx(x,z);
          if(!i) g.moveTo(px,py); else g.lineTo(px,py);
        });
        g.closePath();g.fill();
      }
      // buildings: bounding outlines in their orientation
      g.font = "12px Georgia, serif"; g.textAlign = "center";
      for (const s of structures) {
        const st = stateAt(s, year, dating).state;
        if (st === "absent") continue;
        const r = (s.rot * Math.PI) / 180, c3 = Math.cos(r), sn = Math.sin(r);
        const hx = s.plan?.hx ?? 14, hz = s.plan?.hz ?? 14;
        const ring=db.layout.structures.find(row=>row.id===s.id)?.surveyRing;
        const pts = ring ? ring.map(([x,z])=>toPx(x,z)) : [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([lx, lz]) => toPx(s.x + lx * c3 + lz * sn, s.z - lx * sn + lz * c3));
        g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath();
        g.fillStyle = st === "standing" ? "rgba(184,52,27,.28)" : st === "mound" ? "rgba(110,90,50,.25)" : "rgba(90,60,30,.18)";
        g.fill(); g.lineWidth = 1.6; g.strokeStyle = "#2a180b"; g.stroke();
        const [tx, ty] = toPx(s.x, s.z);
        g.fillStyle = "#2a180b";
        const name = s.name.replace(/\s*\(.*\)/, "");
        if (lang === "sa") {
          const kind = /monastery/i.test(name) ? SA.Monastery : SA.Temple;
          g.font = "13px Siddham, serif"; g.fillText(`${siddham(kind)} ${name.replace(/\D+/g, "")}`.trim(), tx, ty + 4);
          g.font = "12px Georgia, serif";
        } else g.fillText(name.replace("Monastery", "M.").replace("Temple", "T."), tx, ty + 4);
      }
      // people
      const w = (window as any).__people;
      const live = (window as any).__live;
      if (w && live?.n) {
        g.fillStyle = "rgba(160,60,20,.85)";
        for (let i = 0; i < live.n; i++) {
          if (live.pose[i] === "hidden") continue;
          const [x, y] = toPx(live.x[i], live.z[i]);
          g.fillRect(x - 1, y - 1, 2, 2);
        }
      }
      // you: an arrow
      const [mx, my] = toPx(ME.eye.x, ME.eye.z);
      const cam = (window as any).__camera;
      let yaw = ME.heading;
      if (cam) { const d = cam.getWorldDirection(new cam.position.constructor()); yaw = Math.atan2(d.x, d.z); }
      const [ax, ay] = toPx(ME.eye.x + Math.sin(yaw) * 14, ME.eye.z + Math.cos(yaw) * 14);
      const ang = Math.atan2(ay - my, ax - mx);
      g.save(); g.translate(mx, my); g.rotate(ang);
      g.beginPath(); g.moveTo(10, 0); g.lineTo(-6, -6); g.lineTo(-3, 0); g.lineTo(-6, 6); g.closePath();
      g.fillStyle = "#1d5a8a"; g.fill(); g.strokeStyle = "#fbe9c4"; g.lineWidth = 1.5; g.stroke(); g.restore();
      raf = requestAnimationFrame(draw);
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [open, dating, year, lang, structures]); // eslint-disable-line
  if (!open) return null;
  const click = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * W, py = ((e.clientY - rect.top) / rect.height) * H;
    let best: (typeof structures)[number] | null = null, bd = 30;
    for (const s of structures) { if (stateAt(s, year, dating).state === "absent") continue; const [x, y] = toPx(s.x, s.z); const d = Math.hypot(x - px, y - py); if (d < bd) { bd = d; best = s; } }
    if (best) { useStore.getState().goTo(best.x, best.z); useStore.setState({ map: false }); }
  };
  return (
    <div className="mapleaf">
      <div className="maphead">
        <b><T en="Map" inline /></b> <span>north ← · click a building to walk there · M to close</span>
        <button className="close" onClick={() => useStore.setState({ map: false })} aria-label="Close map">×</button>
      </div>
      <canvas ref={cv} width={W} height={H} onClick={click} />
    </div>
  );
}
