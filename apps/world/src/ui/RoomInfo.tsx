import { cellDesign } from "../study/cells";
import { useEffect, useMemo, useState } from "react";
import { useStore } from "../store";
import { buildStructures, stateAt } from "../generate/structures";
import { db, cite } from "../content";
import { cellAt } from "../sim/rooms";
import { ME } from "../scene/me";
import { ACTIVITIES } from "../sim/routine";
import { ARTIFACTS } from "../scene/Artifacts";
import { CERT_COLOURS } from "../scene/World";
import { T } from "./T";
import { pretty } from "./Card";
import { SA_ACT } from "./sa";

/**
 * Where you are standing, what that space was for, what the excavators recorded about it, what is happening there now,
 * and what was found there — on a leaf in the corner. Updates as you walk.
 */
type Zone = { furnishing?: string; cell?: string; phase?: string; place: string; name: string; zone: "Cell" | "Verandah" | "Court" | "Shrine" | "Entrance" | "Temple" | "Stūpa" };
const ZONE_TEXT: Record<Zone["zone"], { en: string; sa: string; props: RegExp }> = {
  Cell: { en: "A monk's cell: one door to the verandah, no window, a raised bed recess and wall niches for lamp, pots and books. One or two monks lived in each.", sa: "layanam", props: /cell|niche|bed|couch|fitting/i },
  Verandah: { en: "The verandah ran round the court on pillars; its timber joists sat in beam holes in the wall. Monks studied and walked here out of the sun and rain.", sa: "ālindaḥ", props: /verandah|pillar|floor|stair|beam/i },
  Court: { en: "The open court: wells for water, long hearths for cooking, and lecture circles round teachers on raised seats.", sa: "aṅgaṇam", props: /well|oven|hearth|court|paving|drain/i },
  Shrine: { en: "The shrine on the east, its image facing west down the axis to the entrance; a narrow corbel-headed passage ran round it for circumambulation.", sa: "gandhakuṭī", props: /shrine|sanctum|image|passage/i },
  Entrance: { en: "The entrance hall with its porch, side niches and outer stair; the gatekeeper tested newcomers here with hard questions (Xuanzang).", sa: "dvārakoṣṭhakaḥ", props: /entrance|gate|porch|stair/i },
  Temple: { en: "A temple (caitya) holding a great image, raised on a terraced platform reached by a stair.", sa: "caityam", props: /image|sanctum|platform|stair|sculpture/i },
  "Stūpa": { en: "The great stūpa, rebuilt seven times over the centuries, with corner towers and stucco images; pilgrims walked round it.", sa: "mahāstūpaḥ", props: /stupa|tower|stair|stucco|votive/i },
};

function locate(structures: ReturnType<typeof buildStructures>, year: number): Zone | null {
  const { x, z } = ME.eye;
  for (const s of structures) {
    const st = stateAt(s, year, useStore.getState().dating).state;
    if (st === "absent") continue;
    const r = (s.rot * Math.PI) / 180, dx = x - s.x, dz = z - s.z;
    const lx = dx * Math.cos(r) - dz * Math.sin(r), lz = dx * Math.sin(r) + dz * Math.cos(r);
    if (s.plan) {
      const p = s.plan;
      if (Math.abs(lz) < p.hz && Math.abs(lx) < p.hx) {
        if (Math.abs(lx) < p.court.x && Math.abs(lz) < p.court.z) return { place: s.id, name: s.name, zone: "Court" };
        const cell = cellAt(s, lx, ME.eye.y, lz);
        if (cell) return { place: s.id, name: s.name, zone: "Cell", furnishing: cellDesign(s.id,cell.level,cell.index).title, cell: cell.id, phase: st };
        return { place: s.id, name: s.name, zone: "Verandah" };
      }
      if (lx >= p.hx && lx < p.hx + 12 && Math.abs(lz) < 9) return { place: s.id, name: s.name, zone: "Shrine" };
      if (lx <= -p.hx && lx > p.front - 2 && Math.abs(lz) < 9) return { place: s.id, name: s.name, zone: "Entrance" };
    } else if (Math.hypot(dx, dz) < (/temple-3$/.test(s.id) ? 40 : 18)) {
      return { place: s.id, name: s.name, zone: /temple-3$/.test(s.id) ? "Stūpa" : "Temple" };
    }
  }
  return null;
}

export function RoomInfo() {
  const year = useStore((s) => s.year);
  const lang = useStore((s) => s.lang);
  const map = useStore((s) => s.map);
  const structures = useMemo(() => buildStructures(), []);
  const [zone, setZone] = useState<Zone | null>(null);
  const [now, setNow] = useState<[string, number][]>([]);
  const [open, setOpen] = useState(false); // folded to one line; + or I opens it
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.code === "KeyI") setOpen((o) => !o); };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    const tick = () => {
      const z = locate(structures, useStore.getState().year);
      setZone((prev) => (prev?.place === z?.place && prev?.zone === z?.zone && prev?.cell === z?.cell && prev?.phase === z?.phase ? prev : z));
      // what the people in this building are doing now
      const live = (window as any).__live;
      if (z && live?.n) {
        const s = structures.find((q) => q.id === z.place)!;
        const tally: Record<string, number> = {};
        for (let i = 0; i < live.n; i++) {
          if (live.pose[i] === "hidden") continue;
          if (Math.hypot(live.x[i] - s.x, live.z[i] - s.z) < 45) tally[live.act[i]] = (tally[live.act[i]] ?? 0) + 1;
        }
        setNow(Object.entries(tally).sort((a, b) => b[1] - a[1]).slice(0, 2));
      } else setNow([]);
    };
    tick();
    const h = setInterval(tick, 700);
    return () => clearInterval(h);
  }, [structures]);
  if (!zone || map) return null;
  const zt = ZONE_TEXT[zone.zone];
  const claims = db.claims.filter((c: any) => c.subject === zone.place && zt.props.test(c.property)).slice(0, 3);
  const finds = db.claims.filter((c: any) => c.subject === zone.place && /^finds/.test(c.property)).slice(0, 4);
  const arts = ARTIFACTS.filter((a) => a.place === zone.place);
  return (
    <aside className={open ? "roomleaf" : "roomleaf room-folded"}>
      <button className="close" onClick={() => setOpen(!open)} aria-expanded={open} aria-label={open ? "Collapse room notes" : "Open room notes"}>{open ? "–" : "+"}</button>
      <div className="where">
        <b><T en={zone.zone} /></b> <span>· {zone.name.replace(/\s*\(.*\)/, "")}{open ? "" : " · I for more"}</span>
      </div>
      {open && (
        <div className="cols">
          <p>{zone.place === "place:temple-2" ? "The east stair leads up to the sculptured plinth. Open the building evidence to inspect its carved register and compare the earlier silhouette." : zt.en}</p>
          {zone.cell && <p><b>{zone.furnishing}</b> · {zone.cell}. Furnishing and occupancy are interpretive.</p>}
          {now.length > 0 && (
            <p className="now"><b><T en="Now" inline />:</b> {now.map(([a, n]) => (lang === "sa" ? <T key={a} en={ACTIVITIES[a as keyof typeof ACTIVITIES].label} sa={SA_ACT[a]} inline /> : `${ACTIVITIES[a as keyof typeof ACTIVITIES].label} (${n})`)).map((el, k) => <span key={k}>{k ? " · " : ""}{el}</span>)}</p>
          )}
          {claims.map((c: any) => (
            <p key={c.id} className="rc" title={c.evidence.map((e: string) => cite(e).label).join("; ")}>
              <i style={{ background: CERT_COLOURS[c.certainty as keyof typeof CERT_COLOURS] }} /> {pretty(c.value).slice(0, 180)}
              <small> — {cite(c.evidence[0]).label.split(",").slice(-2).join(",")}</small>
            </p>
          ))}
          {(finds.length > 0 || arts.length > 0) && (
            <p className="finds"><b><T en="Found" inline /> ·</b> {finds.map((c: any) => (typeof c.value === "string" ? c.value : c.value.type ?? "").split(";")[0].slice(0, 90)).join(" · ")}
              {arts.some((a) => year >= a.from) && <em> (replicas on the stands in the west verandah — press E on one)</em>}</p>
          )}
        </div>
      )}
    </aside>
  );
}

/** The find report for one artifact, on a leaf. */
export function ArtifactCard() {
  const id = useStore((s) => s.artifact);
  if (!id) return null;
  const a = ARTIFACTS.find((q) => q.id === id);
  if (!a) return null;
  const c: any = db.claims.find((q: any) => q.id === a.claim);
  return (
    <aside className="card">
      <button className="close" onClick={() => useStore.setState({ artifact: null })} aria-label="Close">×</button>
      <h2><T en={a.en} sa={a.sa} /></h2>
      <div className="sub">Found at {a.place.replace("place:", "").replace("-", " ")} · in use from c. {a.from} CE · replica, simplified</div>
      {a.legend && <p><b>Legend on the seal:</b> <T en={a.legend} sa={a.legend} /> — “of the venerable community of monks of the great monastery of Nālandā”</p>}
      {c && (
        <div className="claim">
          <div className="claim-head"><span className="badge" style={{ background: CERT_COLOURS[c.certainty as keyof typeof CERT_COLOURS] }}>{c.certainty}</span>
            <span className="value">{typeof c.value === "string" ? c.value : Object.values(c.value).join("; ")}</span></div>
          {c.note && <div className="note">{c.note}</div>}
          {c.evidence.map((e: string) => { const ci = cite(e); return (<details key={e} className="evidence" open><summary>{ci.label}</summary>{ci.text && <blockquote>{ci.text}</blockquote>}{ci.url && <a href={ci.url} target="_blank" rel="noreferrer">open source ↗</a>}</details>); })}
        </div>
      )}
    </aside>
  );
}
