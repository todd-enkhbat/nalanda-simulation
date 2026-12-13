import { clearWell } from "./wellPath";
import type { Dating } from "../generate/chronology";
import * as THREE from "three";
import { monasteryFloor, toWorld, toLocal } from "../generate/placement";
import type { Structure } from "../generate/structures";
import { standingBounds, stateAt } from "../generate/structures";
import { SITE } from "../generate/chronology";
import { hearthSize } from "../generate/construction";
import { db } from "../content";
import { resolve } from "@nalanda/timeline";
import { PONDS, WATER_Y, meshHeight } from "../scene/terrain";
import { frontOf, project, between, walkOf, buildPaths, type PathLine } from "./paths";
import { footprints, insideFootprint } from "../scene/terrain";

import type { ActivityId } from "./activities";
import { lessonBay } from "./rooms";
import { clearGalleryStair } from "./galleryPath";
import { bathingLane, bankFrame, wadingPoint } from "./shore";
import { atRound, pausedCircuit, type Round } from "./rounds";
import { publicVisits, templeApproach } from "./publicLife";
export { ACTIVITIES, type ActivityId } from "./activities";

export type Role = "upadhyaya" | "bhiksu" | "sthavira" | "novice" | "manava" | "pureMan" | "precentor" | "gatekeeper" | "pilgrim" | "villager";
export const ROLE_LABEL: Record<Role, string> = {
  upadhyaya: "Teacher (upādhyāya) on a preaching seat", bhiksu: "Monk (bhikṣu)", sthavira: "Elder (sthavira)", novice: "Novice / student", manava: "Lay pupil (māṇava)",
  pureMan: "Lay servant ('pure man')", precentor: "Precentor", gatekeeper: "Gatekeeper", pilgrim: "Pilgrim", villager: "Villager from Baragaon",
};

export type Pose = "walk" | "stand" | "sit" | "hidden";
/** A stretch of someone's day: walk the route, then hold the pose (or keep walking the loop at `pace` × their speed). */
export interface Seg { from: number; to: number; act: ActivityId; route: THREE.Vector3[]; pose: Pose; face?: number; loop?: THREE.Vector3[]; lift?: number; pace?: number; round?: Round }
export interface Agent {
  id: number; role: Role; home: string; robe: THREE.Color; skin: THREE.Color; lay: boolean; height: number; speed: number;
  /** 0 young … 1 old: posture, gait and pace */
  age: number;
  /** Companion in a staged cohort, indexed in this same world. */
  companion?: number;
  /** The cell (door number in its monastery) a resident sleeps in; two residents of one home may share it. */
  cell?: number;
  galleryHome?: Structure;
  segs: Seg[];
}

/* ───────── geometry helpers ───────── */

const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};

let MONS: Structure[] = [];
let TEMPLE: Structure | undefined;
/** Walking surface height: verandah floors and sunk courts inside monasteries, steps, else the land (wading in pools). */
export function heightAt(x: number, z: number) {
  if (TEMPLE?.templeAccess && Math.abs(x-TEMPLE.x)<24 && Math.abs(z-TEMPLE.z)<46) {
    const p = TEMPLE.templeAccess, q = toLocal(TEMPLE,x,z);
    if (Math.abs(q.x) < p.width / 2 && q.y >= p.footZ && q.y < p.topZ) {
      return (1 + Math.floor((q.y-p.footZ)/(p.topZ-p.footZ)*p.steps)) / p.steps * p.rise;
    }
    if (Math.abs(q.x) < 7.5 && q.y >= p.topZ && q.y <= p.topZ+4.9) return p.rise;
    if (Math.abs(q.x) <= p.courtHalfWidth && q.y >= p.northZ-p.thresholdRun && q.y < p.footZ) {
      return p.pavingY * Math.min(1,(q.y-p.northZ+p.thresholdRun)/p.thresholdRun);
    }
  }
  for (const s of MONS) {
    const p = s.plan!;
    const l = toLocal(s, x, z);
    const floor = monasteryFloor(p, l.x, l.y);
    if (floor !== undefined) return floor;
  }
  return meshHeight(x, z);
}

const v3 = (p: THREE.Vector2, y = 0) => new THREE.Vector3(p.x, y, p.y);

/** Path inside a monastery from a local point on the verandah ring to the outside front (and reverse). */
function ringPath(s: Structure, from: THREE.Vector2, to: THREE.Vector2) {
  // walk the verandah ring rectangle the short way round between two ring points
  const p = s.plan!, R = p.ring;
  const corners = [new THREE.Vector2(-R.x, -R.z), new THREE.Vector2(R.x, -R.z), new THREE.Vector2(R.x, R.z), new THREE.Vector2(-R.x, R.z)];
  const perim = 4 * (R.x + R.z);
  const param = (q: THREE.Vector2) => {
    if (Math.abs(q.y + R.z) < 0.01) return q.x + R.x;
    if (Math.abs(q.x - R.x) < 0.01) return 2 * R.x + q.y + R.z;
    if (Math.abs(q.y - R.z) < 0.01) return 2 * R.x + 2 * R.z + (R.x - q.x);
    return 4 * R.x + 2 * R.z + (R.z - q.y);
  };
  const a = param(from), b = param(to);
  const fwd = (b - a + perim) % perim, back = perim - fwd;
  const pts = [from.clone()];
  const cornerParams = [0, 2 * R.x, 2 * R.x + 2 * R.z, 4 * R.x + 2 * R.z];
  if (fwd <= back) {
    for (let k = 0; k < 4; k++) { const cp = cornerParams[k]; const d = (cp - a + perim) % perim; if (d > 0 && d < fwd) pts.push(corners[k].clone()); }
    pts.sort((u, w) => ((param(u) - a + perim) % perim) - ((param(w) - a + perim) % perim));
  } else {
    for (let k = 0; k < 4; k++) { const cp = cornerParams[k]; const d = (a - cp + perim) % perim; if (d > 0 && d < back) pts.push(corners[k].clone()); }
    pts.sort((u, w) => ((a - param(u) + perim) % perim) - ((a - param(w) + perim) % perim));
  }
  pts.push(to.clone());
  return clearGalleryStair(p, pts);
}
/** Snap a local point onto the verandah ring. */
export function onRing(s: Structure, q: THREE.Vector2) {
  const R = s.plan!.ring;
  const cx = THREE.MathUtils.clamp(q.x, -R.x, R.x), cz = THREE.MathUtils.clamp(q.y, -R.z, R.z);
  const dx = R.x - Math.abs(cx), dz = R.z - Math.abs(cz);
  return dx < dz ? new THREE.Vector2(Math.sign(cx || 1) * R.x, cz) : new THREE.Vector2(cx, Math.sign(cz || 1) * R.z);
}

/** Local route from a ring point to outside the entrance. */
export function exitPath(s: Structure, ringPt: THREE.Vector2) {
  const p = s.plan!;
  const w = new THREE.Vector2(-p.ring.x, 0);
  return [...ringPath(s, ringPt, w), new THREE.Vector2(-p.hx + 0.5, 0), new THREE.Vector2(p.front, 0)];
}

/* ───────── places ───────── */

export interface Place { id: string; front: THREE.Vector2; s: Structure }

/** Outdoor route between two world points: out along the spur to the avenue, along it, and in by the other spur. */
function avenueRoute(av: [number, number][], a: THREE.Vector2, b: THREE.Vector2) {
  const pa = project(av, a.x, a.y), pb = project(av, b.x, b.y);
  const pts = [a];
  if (pa.d > 1) pts.push(new THREE.Vector2(pa.x, pa.z));
  if (Math.abs(pa.s - pb.s) > 1) for (const [x, z] of between(av, pa.s, pb.s).slice(1, -1)) pts.push(new THREE.Vector2(x, z));
  if (pb.d > 1) pts.push(new THREE.Vector2(pb.x, pb.z));
  pts.push(b);
  return pts;
}

/**
 * Subjects taught (Xuanzang/Huili: Mahāyāna and the 18 schools; Vedas, hetuvidyā, śabdavidyā, cikitsāvidyā, Sāṅkhya, …;
 * Yijing: grammar → logic → Abhidharma; Śīlabhadra's Yogaśāstra). Which pulpit taught what is an illustrative assignment.
 */
export const SUBJECTS = [
  "Yogācārabhūmi (Yogaśāstra) — Śīlabhadra's specialty",
  "Abhidharma",
  "Hetuvidyā — logic and epistemology",
  "Śabdavidyā — Pāṇini's grammar",
  "Madhyamaka (Nāgārjuna)",
  "Vinaya — monastic discipline",
  "Cikitsāvidyā — medicine",
  "The eighteen (Nikāya) schools",
  "Vedas and Sāṅkhya (for debate)",
  "Prajñāpāramitā sūtras",
];

/* ───────── the population ───────── */

export interface World {
  agents: Agent[];
  places: Map<string, Place>;
  lectureSpots: Map<string, THREE.Vector3[]>; // per monastery: teacher seats
  /** preaching seats (pulpits) to draw */
  pulpits: { pos: THREE.Vector3; heading: number; subject: string; home: string }[];
}

const ROBES = ["#9a3b1e", "#a8471f", "#8a2f1a", "#b5562a", "#7c2a18", "#a3401c", "#c06a2c"].map((c) => new THREE.Color(c));
const SKINS = ["#6b4630", "#7a5136", "#5a3a26", "#86593b", "#4e3322"].map((c) => new THREE.Color(c));
const WHITE = new THREE.Color("#e8e2d2");

export function buildWorld(structures: Structure[], year: number, cap = 650, bathingRoute?: PathLine, dating: Dating = "earliest", waterLevel=WATER_Y): World {
  const standing = structures.filter((s) => { const st = stateAt(s, year, dating).state; return st === "standing"; });
  MONS = standing.filter((s) => s.plan);
  const paths = buildPaths(structures, year, dating);
  const av = paths.find(p => p.kind === "avenue")?.pts ?? [];
  const spurs=paths.filter(p=>p.kind==="spur" && p.pts.length>2);
  const access=(v:THREE.Vector2)=>{
    const line=spurs.find(p=>Math.hypot(p.pts[0][0]-v.x,p.pts[0][1]-v.y)<0.1);
    return line ? line.pts.map(([x,z])=>new THREE.Vector2(x,z)) : [v];
  };
  function outdoor(line:[number,number][],a:THREE.Vector2,b:THREE.Vector2) {
    const from=access(a), to=access(b);
    return [...from.slice(0,-1),...avenueRoute(line,from.at(-1)!,to.at(-1)!),...to.slice(0,-1).reverse()];
  }
  const places = new Map<string, Place>();
  for (const s of standing) places.set(s.id, { id: s.id, front: frontOf(s), s });
  const temple3 = places.get("place:temple-3");
  TEMPLE = temple3?.s;
  const shrines = standing.filter((s) => /temple-(1[234]|2)$/.test(s.id));
  const agents: Agent[] = [];
  const lectureSpots = new Map<string, THREE.Vector3[]>();
  const r = rng(year * 7 + 3);

  const world = (s: Structure, l: THREE.Vector2) => toWorld(s, l.x, l.y);
  const lift = (pts: THREE.Vector2[]) => pts.map((p) => v3(p));
  const route = (...parts: THREE.Vector2[][]) => lift(parts.flat());

  // per-monastery lecture circles in the court (teacher's seat + listeners)
  for (const m of MONS) {
    const c = m.plan!.court, spots: THREE.Vector3[] = [];
    for (const [fx, fz] of [[-0.5, -0.5], [0.45, -0.5], [-0.5, 0.5], [0.45, 0.5]]) spots.push(v3(world(m, new THREE.Vector2(fx * c.x, fz * c.z))));
    lectureSpots.set(m.id, spots);
  }

  const pulpits: World["pulpits"] = [];
  if (!MONS.length) return { agents, places, lectureSpots, pulpits };
  // after the raids only a small community remained: its size from the 1235 claim (Dharmasvāmin), not the 7th century's
  if (year >= SITE.destruction.earliest) {
    const size = resolve<number>(db.claimIndex, "place:nalanda-site", "communitySize")?.claim.value;
    if (typeof size === "number") cap = Math.min(cap, size);
  }
  const perMonastery = Math.max(6, Math.floor(cap / MONS.length) - 3);
  let id = 0;

  // the bathing tanks: by the avenue and the worn track down to the steps, then onto the steps or into the water
  const tanks = paths.filter((l) => l.kind === "tank");
  if (bathingRoute && tanks.length) tanks[0] = bathingRoute;
  const shrineApproach = (from: THREE.Vector2) => templeApproach(from,temple3!.s,tanks[0],(a,b)=>outdoor(av,a,b));
  const toTank = (f: THREE.Vector2, seed: number, inWater: boolean, tank?: number) => {
    let k = 0, bd = Infinity;
    tanks.forEach((t, q) => { const d = Math.hypot(t.pts[0][0] - f.x, t.pts[0][1] - f.y); if (d < bd) { bd = d; k = q; } });
    if (tank !== undefined) k = tank;
    const t = tanks[k], pd = PONDS[k], rr = rng(Math.imul(seed + 1, 2654435761));
    const track = t.pts.map(([x, z]) => new THREE.Vector2(x, z));
    const end = track[track.length - 1];
    const frame = bankFrame(pd, end);
    const spread = (rr() - 0.5) * 45, lane = 0.28 + rr() * 0.28;
    const entry = wadingPoint(pd, end, 0, 0.06, waterLevel, meshHeight);
    const edge = wadingPoint(pd, end, spread, 0.06, waterLevel, meshHeight);
    const spot = wadingPoint(pd, end, spread, inWater ? 0.20 + rr() * 0.46 : -0.03, waterLevel, meshHeight);
    const approach = outdoor(av, f, track[0]);
    const trip = (offset: number) => [...approach, ...bathingLane(track, offset).slice(1), entry, edge, spot];
    return { path: trip(lane), returning: trip(-lane).reverse(), face: Math.atan2(frame.normal.x, frame.normal.y) };
  };
  /** world direction of a local direction, as [x, z] */
  const dirW = (st: Structure, lx: number, lz: number): [number, number] => { const q = toWorld(st, lx, lz), o = toWorld(st, 0, 0); return [q.x - o.x, q.y - o.y]; };
  // does a route keep clear of every other building?
  const fpAll = footprints(standing, 0.6);
  const fpWalk = footprints(structures.filter((s) => { const state = stateAt(s, year, dating).state; return state === "standing" || state === "ruin"; }), 2.5);
  const clear = (self: Structure, pts: THREE.Vector2[]) => {
    const others = fpAll.filter((f) => f.s !== self);
    for (let q = 0; q < pts.length - 1; q++) {
      const L = pts[q].distanceTo(pts[q + 1]);
      for (let d = 0; d <= L; d += 1) { const p = pts[q].clone().lerp(pts[q + 1], L ? d / L : 0); if (insideFootprint(others, p.x, p.y)) return false; }
    }
    return true;
  };

  for (const m of MONS) {
    const plan = m.plan!;
    const doors = plan.doors;
    const front = places.get(m.id)!.front;
    const spots = lectureSpots.get(m.id)!;
    // most cells hold two: a monk and his pupil (a modelling choice; Yijing describes a pupil attending and serving his teacher)
    const n = Math.min(perMonastery, Math.round(doors.length * 1.6));
    const W = (lx: number, lz: number) => toWorld(m, lx, lz);
    const courtIn = W(-plan.court.x + 0.6, 0), ringW = new THREE.Vector2(-plan.ring.x, 0);
    // the walking path behind the monastery, reached round its north end (if that way is clear)
    const wk = walkOf(structures, m, fpWalk);
    const roundN = wk ? [W(plan.front, 0), W(plan.front, -plan.hz - 1.8), W(plan.hx + 9, -plan.hz - 1.8), wk[0]] : null;
    const around = roundN && clear(m, roundN) && clear(m, [wk![0], wk![1]]) ? roundN : null;
    // a corridor to stroll along instead: the east verandah
    const corridor = [W(plan.ring.x, -plan.ring.z * 0.85), W(plan.ring.x, plan.ring.z * 0.85)];
    const well = plan.well ? W(plan.well.x + (plan.well.x===0 ? -2.38 : 2.38), plan.well.z) : null;
    // kitchen garden east of the monastery, worked by the pure men (reconstruction)
    const garden = (rr: () => number) => W(plan.hx + 22 + rr() * 12, (rr() - 0.5) * plan.hz * 1.1);
    for (let i = 0; i < n; i++) {
      const roll = r();
      const second = i >= doors.length;
      const role: Role = i === 0 ? "sthavira" : second ? (roll < 0.6 ? "novice" : roll < 0.85 ? "bhiksu" : "manava") : roll < 0.6 ? "bhiksu" : roll < 0.8 ? "novice" : roll < 0.87 ? "manava" : "pureMan";
      const lay = role === "manava" || role === "pureMan";
      const cell = second ? Math.floor(((i - doors.length) * 1.37) % doors.length) : i;
      const door = doors[cell];
      const dLocal = new THREE.Vector2(door.x, door.z);
      const ringPt = onRing(m, dLocal);
      const lat = second ? 0.8 : 0; // the second sits beside the first at the door
      const home = (sitBack = 0) => world(m, new THREE.Vector2(door.x + door.nx * sitBack - door.nz * lat, door.z + door.nz * sitBack + door.nx * lat));
      const out = exitPath(m, ringPt).map((q) => world(m, q));
      const inn = [...out].reverse();
      const age = role === "sthavira" ? 0.8 + r() * 0.2 : role === "bhiksu" ? 0.2 + r() * 0.5 : role === "novice" ? 0.05 + r() * 0.12 : role === "manava" ? r() * 0.08 : 0.2 + r() * 0.5;
      const a: Agent = {
        id: id++, role, home: m.id, lay, age, cell,
        robe: lay ? WHITE.clone().offsetHSL(0, 0, (r() - 0.5) * 0.06) : ROBES[Math.floor(r() * ROBES.length)].clone().offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.06),
        skin: SKINS[Math.floor(r() * SKINS.length)].clone().offsetHSL(0, 0, (r() - 0.5) * 0.04),
        height: role === "manava" ? 0.78 + r() * 0.06 : role === "novice" ? 0.92 + r() * 0.06 : 0.96 + r() * 0.08 - (age > 0.8 ? 0.03 : 0),
        speed: (1.2 - age * 0.4) + r() * 0.2,
        segs: [],
      };
      const facing = Math.atan2(-door.nx, -door.nz) + (m.rot * Math.PI) / 180 + Math.PI;
      const H = v3(home(0.9));
      const homeSeg = (from: number, to: number, act: ActivityId, pose: Pose) => a.segs.push({ from, to, act, route: [H], pose, face: facing });
      const j = () => (r() - 0.5) * 0.25; // ± 7 minutes jitter
      const ringHome = [world(m, dLocal), world(m, ringPt)];
      const ringTo = (lp: THREE.Vector2) => route(ringPath(m, ringPt, lp).map((q) => world(m, q)));
      /** from the cell door into the court, to a world spot */
      const intoCourt = (spot: THREE.Vector2) => [H, ...ringTo(ringW), v3(courtIn), v3(spot)];
      const ringLoopHere = ringLoop(m);
      /** where the person is when their latest segment ends (so the next one starts there) */
      const last = () => { const sg = a.segs[a.segs.length - 1]; return sample(a, sg.to - 1e-4, TMP).pos.clone(); };
      /** back to the cell door from wherever the last segment ended */
      const homeRoute = (from: THREE.Vector3, viaAround = false) => {
        const l = toLocal(m, from.x, from.z);
        if (temple3 && tanks.length) {
          const q = toLocal(temple3.s,from.x,from.z);
          if (Math.abs(q.x)<4.1 && q.y >= -42 && q.y <= -25)
            return [from,...route(shrineApproach(front).reverse(),inn),H];
        }
        if (Math.abs(l.x) < plan.court.x && Math.abs(l.y) < plan.court.z)
          return [from, ...route([courtIn, ...ringPath(m, ringW, ringPt).map((q) => world(m, q))]), H];
        if (Math.abs(l.x) < plan.hx && Math.abs(l.y) < plan.hz) return [from, ...ringTo(onRing(m, new THREE.Vector2(l.x, l.y))).reverse(), H];
        if (viaAround && around) return [from, ...route([...around].reverse(), inn), H];
        return [from, ...route(outdoor(av, new THREE.Vector2(from.x, from.z), front), inn), H];
      };
      const walkLoop = () => { const [p, q] = wk!; return [v3(p), v3(q), v3(p)]; };

      // ── night and dawn ──
      homeSeg(0, 4.5, "sleep", "hidden");
      if (role === "pureMan") {
        // up before the monks: sweep the verandah ring while they sit the last watch
        homeSeg(4.5, 4.9 + j(), "sleep", "hidden");
        a.segs.push({ from: 4.95, to: 5.85, act: "sweeping", route: [H, ...ringTo(new THREE.Vector2(-plan.ring.x, -plan.ring.z))], pose: "walk", loop: ringLoopHere, pace: 0.22 });
      } else {
        homeSeg(4.5, 5.3 + j() * 0.4, "lastWatch", "sit");
        // tooth-wood at the edge of the verandah, before anything else
        a.segs.push({ from: 5.35 + j() * 0.2, to: 5.85, act: "toothwood", route: [H, v3(home(1.8))], pose: "stand", face: facing });
      }
      // ── the bath (servants: kitchen fires or the well) ──
      const bath = toTank(front, a.id * 7 + 1, true);
      const toBath = route(out, bath.path.slice(1));
      if (role === "pureMan") {
        const hearth = plan.hearths.length ? plan.hearths[i % plan.hearths.length] : null;
        if (hearth && r() < 0.6) {
          // kneel facing the hearth with ~0.6 m clear of its edge, so knees and reaching hands stay out of the brick
          const spot = W(hearth.x + (r() - 0.5) * 2.4, hearth.z - hearthSize.depth / 2 - 0.6);
          a.segs.push({ from: 5.9, to: 9.6, act: "cooking", route: intoCourt(spot), pose: "stand", face: Math.atan2(...dirW(m, 0, 1)) });
        } else if (well) {
          const ws = well.clone().add(new THREE.Vector2((r() - 0.5) * 0.8, (r() - 0.5) * 0.8));
          a.segs.push({ from: 5.9, to: 6.8 + j(), act: "drawWater", route: intoCourt(ws), pose: "stand", face: Math.atan2(...dirW(m, plan.well?.x===0 ? 1 : -1, 0)) });
          // then carrying the water round the cells on the head
          a.segs.push({ from: 6.85, to: 9.6, act: "carryWater", route: [v3(ws)], pose: "walk", loop: [v3(ws), v3(courtIn), v3(world(m, ringW)), ...ringLoopHere.slice(0, 4), v3(world(m, ringW)), v3(courtIn), v3(ws)], pace: 0.6 });
        } else {
          a.segs.push({ from: 5.9, to: 9.6, act: "carryWater", route: toBath, pose: "walk", loop: [...bath.returning, ...bath.path.slice(1)].map((p) => v3(p)), pace: 0.75 });
        }
      } else if (role === "novice" && r() < 0.6) {
        // novices sweep first, then bathe late
        a.segs.push({ from: 5.9, to: 6.6 + j(), act: "sweeping", route: [H, ...ringTo(new THREE.Vector2(-plan.ring.x, -plan.ring.z))], pose: "walk", loop: ringLoopHere, pace: 0.22 });
        const washAt = 6.55 + j() * 1.8;
        const atBroom = sample(a, washAt, TMP).pos.clone();
        a.segs.push({ from: washAt, to: 7.5 + j(), act: "bathing", route: [...homeRoute(atBroom), ...toBath], pose: "stand", face: bath.face });
      } else {
        a.segs.push({ from: (i % 4 === 0 ? 5.76 : 6.02 + (i % 7) * 0.084) + j(), to: 7.5 + j(), act: "bathing", route: [v3(home(1.8)), ...toBath], pose: "stand", face: bath.face });
      }
      let fromPool = role === "pureMan" ? null : bath.returning.map((p) => v3(p));
      // Residents spread their visits through the morning. A short stay returns each resident to
      // their own verandah before the forenoon assembly, rather than holding the entire roster in the water.
      const washing = a.segs[a.segs.length - 1];
      let homeAfterBath = false;
      if (fromPool && washing.act === "bathing") {
        const arrival = washing.from + len(washing.route) / a.speed / 3600;
        const returnAt = arrival + (90 + (i % 11) * 27) / 3600;
        const homeward = [...fromPool, ...route(inn.slice(1)), H];
        if (returnAt + len(homeward) / a.speed / 3600 < washing.to - 0.14) {
          a.segs.push({ from: returnAt, to: washing.to, act: "rest", route: homeward, pose: "sit", face: facing });
          washing.to = returnAt;
          homeAfterBath = true;
          fromPool = [H, ...route(out)];
        }
      }
      const westApproach = homeAfterBath ? [H, ...ringTo(ringW)]
        : [...(fromPool ?? []), ...route([W(-plan.hx + 0.5, 0), world(m,ringW)])];
      // ── forenoon ──
      const fRoll = r();
      if (role === "pureMan") {
        // (busy in the court until the meal)
      } else if (fRoll < 0.5 || role === "manava") {
        const sp = spots[Math.floor(r() * spots.length)];
        const ang = r() * Math.PI * 2, rad = 1.6 + r() * 2.2;
        const seat = new THREE.Vector2(sp.x + Math.cos(ang) * rad, sp.z + Math.sin(ang) * rad);
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "forenoonLecture", route: [...westApproach, v3(courtIn), v3(seat)], pose: "sit", face: Math.atan2(sp.x - seat.x, sp.z - seat.y) });
      } else if (fRoll < 0.62) {
        const spot = W(plan.court.x * 0.75 + (r() - 0.5) * 2, (r() - 0.5) * plan.court.z * 0.8);
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "imageBathing", route: [...westApproach, v3(courtIn), v3(spot)], pose: "stand", face: -((m.rot * Math.PI) / 180) + Math.PI / 2 });
      } else if (fRoll < 0.74) {
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "vinayaExam", route: homeAfterBath ? [H] : [...fromPool!, ...route(inn.slice(1)), H], pose: "sit", face: facing });
      } else if (fRoll < 0.88) {
        // walking up and down 'before eleven': on the quiet path behind the monastery, or along the corridor
        if (around) a.segs.push({ from: 7.5 + j(), to: 9.7, act: "walkingExercise", route: [...fromPool!, ...route(around.slice(1))], pose: "walk", loop: walkLoop(), pace: 0.45 });
        else a.segs.push({ from: 7.5 + j(), to: 9.7, act: "walkingExercise", route: [...westApproach, ...route(ringPath(m, ringW, onRing(m, toLocal(m, corridor[0].x, corridor[0].y))).map((q) => world(m, q)))], pose: "walk", loop: [v3(corridor[0]), v3(corridor[1]), v3(corridor[0])], pace: 0.45 });
      } else if (temple3) {
        const point = toWorld(temple3.s, (i%3-1)*1.65, -31-(i%4)*1.6);
        const face = Math.atan2(temple3.s.x-point.x,temple3.s.z-point.y);
        if (i%4 === 0) a.segs.push({ from: 7.5 + j(), to: 9.7, act: "worship", route: [...fromPool!, ...route(shrineApproach(front),[point])], pose: "stand", face });
        else a.segs.push({ from:7.5+j(), to:9.7, act:"forenoonLecture", route:[...westApproach,v3(courtIn),spots[i%spots.length]], pose:"sit" });
      }
      // ── the meal on the verandah (servants serve it) ──
      {
        const prev = a.segs[a.segs.length - 1];
        const fromPt = last();
        const back = homeRoute(fromPt, prev.act === "walkingExercise");
        a.segs.push({ from: 9.75 + j() * 0.3, to: 11.9, act: role === "pureMan" ? "serveMeal" : "meal", route: role === "pureMan" ? [...back, ...ringTo(new THREE.Vector2(-plan.ring.x, -plan.ring.z))] : back, pose: role === "pureMan" ? "walk" : "sit", face: facing, loop: role === "pureMan" ? ringLoopHere : undefined, pace: role === "pureMan" ? 0.5 : undefined });
      }
      // ── after noon: study, copying, a nap; novices wash robes at the tank ──
      const nRoll = r();
      if (role === "pureMan") {
        homeSeg(11.95, 13.9, "rest", "hidden");
      } else if (role === "novice" && nRoll < 0.45) {
        const wash = toTank(front, a.id * 13 + 5, false);
        const back = wash.returning;
        a.segs.push({ from: 11.95, to: 13.4, act: "washRobes", route: [H, ...route(out, wash.path.slice(1))], pose: "stand", face: wash.face });
        a.segs.push({ from: 13.45, to: 13.9, act: "rest", route: [...route(back), ...route(inn), H], pose: "sit", face: facing });
      } else if (nRoll < 0.6) homeSeg(11.95, 13.9 + j(), "rest", "sit");
      else if (nRoll < 0.8 && role !== "manava") homeSeg(11.95, 13.9 + j(), "copying", "sit");
      else homeSeg(11.95, 13.9 + j(), "rest", "hidden");
      // ── afternoon ──
      const aRoll = r();
      if (role === "pureMan") {
        if (around) {
          const toG = [H, ...route(out, around.slice(1), [garden(r)])];
          a.segs.push({ from: 13.9 + j(), to: 16.6, act: "fieldWork", route: toG, pose: "stand", face: r() * 6.28 });
          a.segs.push({ from: 16.65, to: 17.25, act: "rest", route: [...toG].reverse(), pose: "hidden" });
        } else {
          a.segs.push({ from: 13.9 + j(), to: 16.6, act: "carryWater", route: [H, ...toBath], pose: "walk", loop: [...bath.returning, ...bath.path.slice(1)].map((p) => v3(p)), pace: 0.75 });
          a.segs.push({ from: 16.65, to: 17.25, act: "rest", route: homeRoute(last()), pose: "hidden" });
        }
        // lamps along the verandah at dusk
        a.segs.push({ from: 17.3, to: 18.3, act: "lighting", route: [H, ...ringTo(new THREE.Vector2(-plan.ring.x, -plan.ring.z))], pose: "walk", loop: ringLoopHere, pace: 0.45 });
        homeSeg(18.35, 21, "firstWatch", "hidden");
        homeSeg(21.05, 24, "sleep", "hidden");
        agents.push(a);
        continue;
      } else if (aRoll < 0.36 && MONS.length > 1) {
        // cross the campus to another monastery's lecture
        const other = MONS[Math.floor(r() * MONS.length)];
        const osp = lectureSpots.get(other.id)!, sp = osp[Math.floor(r() * osp.length)];
        const ang = r() * Math.PI * 2, rad = 1.6 + r() * 2.4;
        const seat = new THREE.Vector2(sp.x + Math.cos(ang) * rad, sp.z + Math.sin(ang) * rad);
        const oPlan = other.plan!;
        const oIn = [world(other, new THREE.Vector2(oPlan.front, 0)), world(other, new THREE.Vector2(-oPlan.hx + 0.5, 0)), world(other, new THREE.Vector2(-oPlan.ring.x, 0)), world(other, new THREE.Vector2(-oPlan.court.x + 0.6, 0))];
        a.segs.push({ from: 13.9 + j(), to: 16.9, act: "afternoonLecture", route: [H, ...route(out, outdoor(av, front, places.get(other.id)!.front).slice(1), oIn), v3(seat)], pose: "sit", face: Math.atan2(sp.x - seat.x, sp.z - seat.y) });
        a.segs.push({ from: 16.95, to: 17.4, act: "chanting", route: [v3(seat), ...route(oIn.slice().reverse(), outdoor(av, places.get(other.id)!.front, front).slice(1), inn), H], pose: "sit", face: facing });
      } else if (aRoll < 0.54) {
        // Many small discussions across occupied houses; only a few meet on the temple approach.
        const visit = temple3 && i%5===0;
        const fc = visit ? toWorld(temple3.s, (r()-.5)*5,-32-r()*7)
          : W(plan.front-2.7-r()*2, (i%2?1:-1)*(3.8+r()*2.4));
        const trip = visit ? [...shrineApproach(front),fc] : [front,fc];
        a.segs.push({ from: 13.9 + j(), to: 16.9, act: "debate", route: [H, ...route(out,trip.slice(1))], pose: "stand", face: r()*6.28 });
        a.segs.push({ from: 16.95, to: 17.4, act: "chanting", route: [...route([...trip].reverse(),inn),H], pose:"sit", face:facing });
      } else if (aRoll < 0.7 && (shrines.length || temple3)) {
        const t = shrines.length ? shrines[Math.floor(r() * shrines.length)] : temple3!.s;
        const loop = circuit(t);
        a.segs.push({ from: 13.9 + j(), to: 16.9, act: "circumambulation", route: [H, ...route(out, outdoor(av, front, new THREE.Vector2(loop[0].x, loop[0].z)).slice(1))], pose: "walk", loop });
        a.segs.push({ from: 16.95, to: 17.4, act: "chanting", route: [loop[0], ...route(outdoor(av, new THREE.Vector2(loop[0].x, loop[0].z), front), inn), H], pose: "sit", face: facing });
      } else {
        // study at the door, then the late-afternoon walk
        homeSeg(13.9, 15.9 + j(), r() < 0.5 ? "rest" : "copying", "sit");
        if (around && r() < 0.6) {
          a.segs.push({ from: 15.95, to: 16.95, act: "walkingExercise", route: [H, ...route(out, around.slice(1))], pose: "walk", loop: walkLoop(), pace: 0.45 });
          a.segs.push({ from: 17.0, to: 17.4, act: "rest", route: homeRoute(last(), true), pose: "sit", face: facing });
        } else {
          a.segs.push({ from: 15.95, to: 17.4, act: "walkingExercise", route: [H, ...ringTo(onRing(m, toLocal(m, corridor[0].x, corridor[0].y)))], pose: "walk", loop: [v3(corridor[0]), v3(corridor[1]), v3(corridor[0])], pace: 0.4 });
        }
      }
      // ── evening chanting facing the shrine, then the first watch ──
      const cs = W(plan.court.x * (0.2 + r() * 0.6), (r() - 0.5) * plan.court.z * 1.6);
      const toCourt = [...homeRoute(last()), ...intoCourt(cs).slice(1)];
      a.segs.push({ from: 17.45 + j() * 0.3, to: 18.6, act: "chanting", route: toCourt, pose: lay ? "stand" : "sit", face: -((m.rot * Math.PI) / 180) + Math.PI / 2 });
      a.segs.push({ from: 18.65, to: 21, act: role === "novice" ? "attendTeacher" : "firstWatch", route: [...intoCourt(cs)].reverse(), pose: "sit", face: facing });
      homeSeg(21.05, 24, "sleep", "hidden");
      agents.push(a);
    }
  }

  // porters from Baragaon with head-loads of grain and jars of oil and ghee, morning and afternoon
  const vill = paths.find((l) => l.kind === "village");
  if (vill && MONS.length) {
    const track = vill.pts.map(([x, z]) => new THREE.Vector2(x, z)).reverse(); // village → avenue
    for (let k = 0; k < 8; k++) {
      const m = MONS[k % MONS.length], f = places.get(m.id)!.front;
      const there = [...track, ...outdoor(av, track[track.length - 1], f).slice(1)];
      const drop = new THREE.Vector2(f.x - 1.5 - (k % 3) * 1.1, f.y + 2 + (k % 2) * 1.2);
      const go = [...there.map((p) => v3(p)), v3(drop)], back = [...go].reverse();
      const t0 = 6.4 + k * 0.17;
      agents.push({
        id: id++, role: "villager", home: "village:baragaon", lay: true, age: 0.2 + r() * 0.5,
        robe: new THREE.Color().setHSL(0.09 + r() * 0.03, 0.12 + r() * 0.1, 0.7 + r() * 0.12), skin: SKINS[(k + 2) % SKINS.length].clone(),
        height: 0.95 + r() * 0.07, speed: 1.05 + r() * 0.2,
        segs: [
          { from: 0, to: t0, act: "sleep", route: [go[0]], pose: "hidden" },
          { from: t0, to: t0 + 1.4, act: "porter", route: go, pose: "stand", face: r() * 6.28 },
          { from: t0 + 1.4, to: t0 + 2.4, act: "porter", route: back, pose: "hidden" },
          { from: t0 + 6.8, to: t0 + 8.2, act: "porter", route: go, pose: "stand", face: r() * 6.28 },
          { from: t0 + 8.2, to: 24, act: "porter", route: back, pose: "hidden" },
        ],
      });
    }
  }

  // a teacher on a raised preaching seat at each lecture circle ("about 100 pulpits arranged every day")
  for (const m of MONS) {
    for (const sp of lectureSpots.get(m.id)!) {
      const heading = Math.atan2(-1, 0) - 0 + (m.rot * Math.PI) / 180; // facing west, toward the entrance side
      pulpits.push({ pos: sp.clone(), heading, subject: SUBJECTS[pulpits.length % SUBJECTS.length], home: m.id });
      const inn = [places.get(m.id)!.front, toWorld(m, -m.plan!.hx + 0.5, 0), toWorld(m, -m.plan!.ring.x, 0), toWorld(m, -m.plan!.court.x + 0.6, 0)].map((q) => v3(q));
      agents.push({
        id: id++, role: "upadhyaya", home: m.id, lay: false, age: 0.55 + ((id * 0.37) % 0.35), robe: ROBES[(id * 3) % ROBES.length].clone().multiplyScalar(0.85), skin: SKINS[id % SKINS.length].clone(),
        height: 1.0, speed: 0.9,
        segs: [
          { from: 0, to: 7.35, act: "sleep", route: [inn[0]], pose: "hidden" },
          { from: 7.35, to: 9.75, act: "forenoonLecture", route: [...inn, sp], pose: "sit", face: heading, lift: 0.45 },
          { from: 9.75, to: 13.75, act: "rest", route: [sp], pose: "hidden" },
          { from: 13.75, to: 16.95, act: "afternoonLecture", route: [sp], pose: "sit", face: heading, lift: 0.45 },
          { from: 16.95, to: 24, act: "sleep", route: [sp], pose: "hidden" },
        ],
      });
    }
  }

  // the precentor and his escort of children and servants: hall to hall, late afternoon to twilight
  if (MONS.length) {
    const hallFronts = MONS.map((m) => places.get(m.id)!.front);
    const order = [...hallFronts].sort((p, q) => q.y - p.y);
    const path: THREE.Vector3[] = [];
    order.forEach((f, k) => { if (k) path.push(...outdoor(av, order[k - 1], f).slice(1).map((p) => v3(p))); else path.push(v3(f)); });
    const escort = [0, 1, 2, 3, 4, 5];
    for (const k of escort) {
      const lead = k === 0;
      const escortPath = [...path,...path.slice(0,-1).reverse()].map(p=>p.clone().add(new THREE.Vector3(k%2?0.25:-0.25,0,0)));
      agents.push({
        id: id++, role: lead ? "precentor" : k < 4 ? "manava" : "pureMan", home: MONS[0].id, lay: !lead, age: lead ? 0.5 : k < 4 ? 0.03 : 0.4,
        robe: lead ? new THREE.Color("#8a2f1a") : WHITE.clone(), skin: SKINS[k % SKINS.length].clone(),
        height: lead ? 1.0 : k < 4 ? 0.78 : 0.97, speed: 0.75,
        segs: [
          { from: 0, to: 16.3, act: "sleep", route: [path[0]], pose: "hidden" },
          { from: 16.3 + k * 1.7 / 3600, to: 18.7, act: "procession", route: [], pose: "walk", loop: escortPath, face: 0 },
          { from: 18.7, to: 24, act: "sleep", route: [path[path.length - 1]], pose: "hidden" },
        ],
      });
    }
    // two pure men beat the gate drum at dawn and sunset (at the southern entrance)
    const gate = hallFronts.reduce((p, q) => (q.y > p.y ? q : p));
    for (const k of [0, 1]) {
      const g = v3(new THREE.Vector2(gate.x - 3 - k * 1.2, gate.y + 2));
      agents.push({
        id: id++, role: k ? "gatekeeper" : "pureMan", home: MONS[0].id, lay: !k, age: k ? 0.6 : 0.35, robe: k ? ROBES[0].clone() : WHITE.clone(), skin: SKINS[1].clone(),
        height: 1, speed: 1,
        segs: [
          { from:0,to:5.35,act:"sleep",route:[g],pose:"hidden" },
          { from:5.35,to:k?20:5.65,act:k?"gate":"drum",route:[g],pose:"stand",face:Math.PI/2 },
          ...(!k ? [{from:5.65,to:17.55,act:"rest" as const,route:[g],pose:"hidden" as const},
            {from:17.55,to:17.85,act:"drum" as const,route:[g],pose:"stand" as const,face:Math.PI/2}] : []),
          {from:k?20:17.85,to:24,act:"sleep",route:[g],pose:"hidden"},
        ],
      });
    }
  }
  publicVisits(agents,temple3?.s,MONS,paths,(a,b)=>outdoor(av,a,b),ROBES,SKINS);
  id = agents.length;
  // The unnamed teacher and pupil in the 680 CE exercise return to the same working bay.
  const lessonHome = MONS.find(s => s.id === "place:monastery-4");
  if (year === 680 && lessonHome) {
    const bay = lessonBay(lessonHome);
    for (const role of ["upadhyaya", "novice"] as const) {
      const teacher = role === "upadhyaya";
      const spot = teacher ? bay.teacher : bay.fellow;
      const facing = teacher ? bay.visitor : bay.teacher;
      const face = Math.atan2(facing.x - spot.x, facing.y - spot.y);
      const approach = [v3(bay.entry), v3(spot)];
      const residence = (!teacher && MONS.find(s => s.id === "place:monastery-1")) || lessonHome;
      const morning: Seg[] = [{from: 0, to: 7.4, act: "rest", route: [approach[0]], pose: "hidden"}];
      if (!teacher) {
        const plan = residence.plan!;
        const door = plan.doors[(Math.floor(plan.doors.length / 3) + 1) % plan.doors.length];
        const threshold = toWorld(residence, door.x + door.nx, door.z + door.nz);
        const porch = toWorld(residence, door.x + 1.5 * door.nx, door.z + 1.5 * door.nz);
        const ring = onRing(residence, new THREE.Vector2(door.x, door.z));
        const outward = toTank(frontOf(residence), 905, true, 0);
        const inward = toTank(frontOf(lessonHome), 905, true, 0);
        const toWater = route([porch], exitPath(residence, ring).map(p => world(residence, p)), outward.path.slice(1));
        const toLesson = route(inward.returning, [toWorld(lessonHome, -lessonHome.plan!.hx + 0.5, 0), bay.entry]);
        // This composite fellow occupies one route through all three stops in the teaching day.
        const depart = 5.75;
        const returnAt = depart + (len(toWater) + 95) / 3600;
        morning.splice(0, 1,
          {from: 0, to: 5.35, act: "sleep", route: [v3(threshold)], pose: "hidden"},
          {from: 5.35, to: depart, act: "toothwood", route: route([threshold, porch]), pose: "stand"},
          {from: depart, to: returnAt, act: "bathing", route: toWater, pose: "stand", face: outward.face},
          {from: returnAt, to: 7.4, act: "rest", route: toLesson, pose: "stand"},
        );
      }
      const lift = teacher ? 0.45 : 0;
      if (teacher) pulpits.push({pos: v3(spot), heading: face, home: lessonHome.id, subject: "Reason and example"});
      agents.push({
        id: id++, role, home: residence.id, robe: ROBES[teacher ? 4 : 6], skin: SKINS[teacher ? 1 : 0],
        age: teacher ? 0.72 : 0.15, lay: false, height: teacher ? 1 : 0.95, speed: 1,
        segs: [
          ...morning,
          {from: 7.4, to: 10, act: "forenoonLecture", route: approach, pose: "sit", face, lift},
          {from: 10, to: 13.75, act: "rest", route: [...approach].reverse(), pose: "hidden"},
          {from: 13.75, to: 16.95, act: "afternoonLecture", route: approach, pose: "sit", face, lift},
          {from: 16.95, to: 24, act: "rest", route: [...approach].reverse(), pose: "hidden"},
        ],
      });
    }
  }
  // Staged residents share the existing stair and floor datum. Only occupied, standing
  // monasteries with a modelled upper storey can host them.
  for (const m of MONS) {
    const plan=m.plan!, stair=plan.galleryStair, top=plan.floors[1];
    if (top===undefined || stair.centre===undefined) continue;
    const point=(x:number,z:number,y:number)=>{
      const w=toWorld(m,x,z);
      return new THREE.Vector3(w.x,y,w.y);
    };
    const x=stair.centre;
    const doors=plan.doors.filter(d=>d.nz < -0.9).sort((a,b)=>a.x-b.x);
    if (!doors.length) continue;
    for (const k of [0,1]) {
      const door=doors[Math.floor((k+1)*doors.length/3)];
      const base=point(x,stair.north-0.75-k*0.65,plan.L0);
      const landing=point(x,plan.ring.z,top);
      const desk=point(door.x,plan.ring.z,top);
      const room=point(door.x,door.z-door.nz*1.25,top);
      const up=[base,point(x,stair.north,plan.L0),point(x,stair.south,top),landing,desk];
      const down=[...up].reverse();
      const hour=5.7+k*0.35;
      const lamp=point(door.x+door.nz*.85,door.z-door.nx*.85+door.nz*.48,top);
      const homeRoute=[desk,room], outside=[...homeRoute].reverse();
      agents.push({
        id:agents.length,role:k?"novice":"bhiksu",home:m.id,galleryHome:m,lay:false,age:k?0.15:0.51,
        height:k?0.94:1,speed:0.86+0.09*k,robe:ROBES[(agents.length+k)%ROBES.length],skin:SKINS[(agents.length+k)%SKINS.length],
        segs:[
          {from:0,to:hour,act:"sleep",route:[room],pose:"hidden"},
          {from:hour,to:8.4+k*0.4,act:"walkingExercise",route:[...outside,...down.slice(1)],pose:"stand"},
          {from:8.4+k*0.4,to:12.1,act:"copying",route:up,pose:"sit",face:m.rot*Math.PI/180+Math.PI},
          {from:12.1,to:14,act:"rest",route:homeRoute,pose:"sit"},
          {from:14,to:18.2,act:"rest",route:outside,pose:"sit",face:m.rot*Math.PI/180+Math.PI},
          {from:18.2,to:18.6,act:"lighting",route:[desk,lamp],pose:"sit",face:m.rot*Math.PI/180},
          {from:18.6,to:24,act:"sleep",route:[lamp,desk,room],pose:"hidden"}
        ]});
    }
  }
  const wells=MONS.flatMap(m=>{
    const p=m.plan!,w=p.well;
    if(!w)return [];
    const c=toWorld(m,w.x,w.z);
    return [{x:c.x,z:c.y,floor:p.COURT}];
  });
  for(const a of agents)for(const seg of a.segs) for(const w of wells) {
    seg.route=clearWell(seg.route,w.x,w.z,w.floor);
    if(seg.loop)seg.loop=clearWell(seg.loop,w.x,w.z,w.floor);
  }
  return { agents, places, lectureSpots, pulpits };
}

/** Clockwise circuit (pradakṣiṇā) round a stūpa or temple, just outside its base. */
function circuit(s: Structure) {
  const bb = standingBounds(s);
  let hx = (bb.max.x - bb.min.x) / 2 - 2, hz = (bb.max.z - bb.min.z) / 2 - 2, cx = (bb.max.x + bb.min.x) / 2, cz = (bb.max.z + bb.min.z) / 2;
  if (/temple-3$/.test(s.id)) { hx = 17.3; hz = 20; cx = 0; cz = 0; } // between the first terrace and the enclosure wall
  else { hx += 3; hz += 3; }
  // clockwise seen from above: keep the monument on the right
  const pts = [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([x, z]) => v3(toWorld(s, cx + x, cz + z)));
  return [...pts, pts[0].clone()];
}
/** Servers walking the verandah ring of a monastery. */
function ringLoop(s: Structure) {
  const R = s.plan!.ring;
  const pts = [[-R.x, -R.z], [R.x, -R.z], [R.x, R.z], [-R.x, R.z], [-R.x,-R.z]].map(([x,z]) => new THREE.Vector2(x,z));
  return clearGalleryStair(s.plan!,pts).map(p => v3(toWorld(s,p.x,p.y)));
}

/* ───────── evaluation: where is everyone at a given hour ───────── */

const TMP = { pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 } as Sample;
export interface Sample { pos: THREE.Vector3; heading: number; pose: Pose; act: ActivityId; walkPhase: number }

function along(pts: THREE.Vector3[], d: number, out: THREE.Vector3) {
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], L = a.distanceTo(b);
    if (d <= L || i === pts.length - 2) {
      const t = L > 0 ? Math.min(1, d / L) : 1;
      out.lerpVectors(a, b, t);
      return Math.atan2(b.x - a.x, b.z - a.z);
    }
    d -= L;
  }
  out.copy(pts[pts.length - 1] ?? out);
  return 0;
}
function length(pts: THREE.Vector3[]) {
  let L = 0;
  for (let i = 0; i < pts.length - 1; i++) L += pts[i].distanceTo(pts[i + 1]);
  return L;
}
const lenCache = new WeakMap<THREE.Vector3[], number>();
const len = (p: THREE.Vector3[]) => { let v = lenCache.get(p); if (v === undefined) { v = length(p); lenCache.set(p, v); } return v; };

export function sample(a: Agent, hour: number, out: Sample) {
  // the latest segment to have begun (between segments, people finish what they were doing)
  let seg = a.segs[0];
  for (const sg of a.segs) if (sg.from <= hour) seg = sg;
  out.act = seg.act;
  const t = (hour - seg.from) * 3600; // seconds into the segment
  const L = seg.route.length > 1 ? len(seg.route) : 0;
  const travel = L / a.speed;
  if (t < travel) {
    out.heading = along(seg.route, t * a.speed, out.pos);
    out.pose = "walk";
    out.walkPhase = t * a.speed * 1.6;
  } else if (seg.round) {
    atRound(seg.round, t-travel, a.speed, out);
  } else if (seg.loop) {
    const LL = len(seg.loop);
    const speed=a.speed*(seg.pace ?? (seg.act==="procession"?0.6:0.8));
    const stop = seg.act==="procession" ? pausedCircuit(LL,t-travel,speed,40,14)
      : seg.act==="lighting" ? pausedCircuit(LL,t-travel,speed,9,4) : undefined;
    const d = stop?.distance ?? ((t-travel)*speed)%LL;
    out.heading = along(seg.loop, d, out.pos);
    // the precentor pauses to chant; the lamp-lighter stops at each lamp
    out.pose = stop?.paused ? "stand" : "walk";
    out.walkPhase = d * 1.6;
  } else {
    out.pos.copy(seg.route[seg.route.length - 1] ?? out.pos);
    out.heading = seg.face ?? 0;
    out.pose = seg.pose;
    out.walkPhase = 0;
  }
  if (a.galleryHome) {
    const p=a.galleryHome.plan!, stair=p.galleryStair;
    const local=toLocal(a.galleryHome,out.pos.x,out.pos.z);
    if (Math.abs(local.x-stair.centre!)<0.25 && local.y>=stair.north && local.y<stair.south) {
      const step=1+Math.floor((local.y-stair.north)/(stair.south-stair.north)*stair.treads!);
      out.pos.y=p.L0+(p.floors[1]-p.L0)*step/stair.treads!;
    }
    return out;
  }
  out.pos.y = heightAt(out.pos.x, out.pos.z) + (out.pose === "sit" && t >= travel ? seg.lift ?? 0 : 0);
  return out;
}
