import * as THREE from "three";
import type { Structure } from "../generate/structures";
import { stateAt } from "../generate/structures";
import { PONDS, WATER_Y, terrain, avenue } from "../scene/terrain";

/**
 * A day at Nālandā, after Yijing (resident c. 675–685) and Xuanzang/Huili. Hours are local clock hours.
 * Each activity names its evidence; where the sources are silent the choice is marked as reconstruction.
 */
export type ActivityId =
  | "sleep" | "lastWatch" | "bathing" | "forenoonLecture" | "imageBathing" | "vinayaExam" | "circumambulation"
  | "meal" | "rest" | "afternoonLecture" | "debate" | "chanting" | "firstWatch" | "serveMeal" | "carryWater"
  | "drum" | "procession" | "gate" | "pilgrimage" | "attendTeacher";

export interface Activity { label: string; evidence: string; certainty: "attested" | "inferred" | "analogy" | "conjecture" }
export const ACTIVITIES: Record<ActivityId, Activity> = {
  sleep: { label: "Sleeping (middle watch)", evidence: "Night in three watches; the middle for sleep (Yijing).", certainty: "attested" },
  lastWatch: { label: "Meditation, last night-watch", evidence: "First and last watches: remembrance, muttering of prayers, meditation (Yijing).", certainty: "attested" },
  bathing: { label: "Morning bath at the great pools", evidence: "At the ghaṇṭī signal 100–1,000 monks go out together to the 10+ great pools to bathe before the meal (Yijing).", certainty: "attested" },
  forenoonLecture: { label: "Lecture (one of ~100 daily pulpits)", evidence: "'About 100 pulpits arranged every day'; students attend without fail (Xuanzang/Huili).", certainty: "inferred" },
  imageBathing: { label: "Bathing the Buddha image", evidence: "Forenoon, the Karmadāna strikes the ghaṇṭā; perfumed water poured over the image in the court (Yijing).", certainty: "analogy" },
  vinayaExam: { label: "Vinaya recitation and examination", evidence: "New monks read the Vinaya daily and are examined every morning (Yijing).", certainty: "analogy" },
  circumambulation: { label: "Circumambulating the stūpa", evidence: "Pradakṣiṇā round stūpas is standard practice; the berm of the 5th stūpa served as a path (ASI, inferred).", certainty: "inferred" },
  meal: { label: "Midday meal on low rattan chairs", evidence: "After bathing, before the noon drum; individual low chairs ~7 in high; eating after noon is forbidden (Yijing).", certainty: "attested" },
  rest: { label: "Study in the cells", evidence: "Reconstruction: private study and rest after the meal.", certainty: "conjecture" },
  afternoonLecture: { label: "Afternoon lecture", evidence: "Discussion 'from morning till night; old and young help each other' (Xuanzang/Huili).", certainty: "inferred" },
  debate: { label: "Debate", evidence: "Those who cannot discuss the Tripiṭaka are little esteemed; debate is the culmination of study (Xuanzang/Huili, Yijing).", certainty: "inferred" },
  chanting: { label: "Evening chanting", evidence: "Late afternoon until twilight: a precentor goes hall to hall chanting 3–5 ślokas in each (Yijing).", certainty: "attested" },
  firstWatch: { label: "First night-watch: meditation, attending the teacher", evidence: "Pupils attend the teacher at the first and last watches (Yijing).", certainty: "analogy" },
  serveMeal: { label: "Serving the meal", evidence: "Monastic lay servants (jingren, 'pure men') serve the community (Yijing).", certainty: "analogy" },
  carryWater: { label: "Fetching water", evidence: "Reconstruction: servants' daily work.", certainty: "conjecture" },
  drum: { label: "Beating the gate drum", evidence: "At sunset and dawn a drum is beaten one round outside the gate by the pure men and porters (Yijing).", certainty: "attested" },
  procession: { label: "Precentor's chanting round", evidence: "Preceded by lay servants and children with incense and flowers, hall to hall (Yijing).", certainty: "attested" },
  gate: { label: "Gatekeeper questioning newcomers", evidence: "Outsiders wishing to join the discussions are tested with hard questions at the gate (Xuanzang).", certainty: "inferred" },
  pilgrimage: { label: "Pilgrims visiting the shrines", evidence: "Pilgrims such as Xuanzang and Yijing came from China and elsewhere (attested); numbers illustrative.", certainty: "inferred" },
  attendTeacher: { label: "Attending the teacher", evidence: "Pupil attends the teacher at the first and last night watches (Yijing).", certainty: "analogy" },
};

export type Role = "upadhyaya" | "bhiksu" | "sthavira" | "novice" | "manava" | "pureMan" | "precentor" | "gatekeeper" | "pilgrim";
export const ROLE_LABEL: Record<Role, string> = {
  upadhyaya: "Teacher (upādhyāya) on a preaching seat", bhiksu: "Monk (bhikṣu)", sthavira: "Elder (sthavira)", novice: "Novice / student", manava: "Lay pupil (māṇava)",
  pureMan: "Lay servant ('pure man')", precentor: "Precentor", gatekeeper: "Gatekeeper", pilgrim: "Pilgrim",
};

export type Pose = "walk" | "stand" | "sit" | "hidden";
export interface Seg { from: number; to: number; act: ActivityId; route: THREE.Vector3[]; pose: Pose; face?: number; loop?: THREE.Vector3[]; lift?: number }
export interface Agent {
  id: number; role: Role; home: string; robe: THREE.Color; skin: THREE.Color; lay: boolean; height: number; speed: number;
  segs: Seg[];
}

/* ───────── geometry helpers ───────── */

const rng = (seed: number) => {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
};

/** Local (structure frame) → world. */
function toWorld(s: Structure, lx: number, lz: number) {
  const r = (s.rot * Math.PI) / 180;
  return new THREE.Vector2(s.x + lx * Math.cos(r) + lz * Math.sin(r), s.z - lx * Math.sin(r) + lz * Math.cos(r));
}
function toLocal(s: Structure, x: number, z: number) {
  const r = (s.rot * Math.PI) / 180, dx = x - s.x, dz = z - s.z;
  return new THREE.Vector2(dx * Math.cos(r) - dz * Math.sin(r), dx * Math.sin(r) + dz * Math.cos(r));
}

let MONS: Structure[] = [];
/** Walking surface height: verandah floors and sunk courts inside monasteries, steps, else the land (wading in pools). */
export function heightAt(x: number, z: number) {
  for (const s of MONS) {
    const p = s.plan!;
    const l = toLocal(s, x, z);
    if (Math.abs(l.y) < p.hz && l.x > -p.hx && l.x < p.hx) {
      if (Math.abs(l.x) < p.court.x && Math.abs(l.y) < p.court.z) return p.COURT;
      return p.L0;
    }
    if (l.x <= -p.hx && l.x > p.front + 1.5 && Math.abs(l.y) < 7) return THREE.MathUtils.clamp(((l.x - (p.front + 1.5)) / (-p.hx - (p.front + 1.5))) * p.L0 * 1.6, 0, p.L0);
  }
  const t = terrain(x, z);
  return t < WATER_Y ? Math.max(t, WATER_Y - 1.0) : t;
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
  return pts;
}
/** Snap a local point onto the verandah ring. */
function onRing(s: Structure, q: THREE.Vector2) {
  const R = s.plan!.ring;
  const cx = THREE.MathUtils.clamp(q.x, -R.x, R.x), cz = THREE.MathUtils.clamp(q.y, -R.z, R.z);
  const dx = R.x - Math.abs(cx), dz = R.z - Math.abs(cz);
  return dx < dz ? new THREE.Vector2(Math.sign(cx || 1) * R.x, cz) : new THREE.Vector2(cx, Math.sign(cz || 1) * R.z);
}

/** Local route from a ring point to outside the entrance. */
function exitPath(s: Structure, ringPt: THREE.Vector2) {
  const p = s.plan!;
  const w = new THREE.Vector2(-p.ring.x, 0);
  return [...ringPath(s, ringPt, w), new THREE.Vector2(-p.hx + 0.5, 0), new THREE.Vector2(p.front, 0)];
}

/* ───────── places ───────── */

export interface Place { id: string; front: THREE.Vector2; s: Structure }

function frontOf(s: Structure): THREE.Vector2 {
  if (s.plan) return toWorld(s, s.plan.front, 0);
  const bb = new THREE.Box3();
  for (const m of s.states.standing) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox!); }
  if (/temple-1[234]$/.test(s.id)) return toWorld(s, bb.max.x + 2, 0);
  if (/temple-3$/.test(s.id)) return toWorld(s, 0, bb.min.z - 2);
  return toWorld(s, bb.min.x - 3, 0);
}

/** Outdoor route between two world points along the avenue. */
function outdoor(av: [number, number][], a: THREE.Vector2, b: THREE.Vector2) {
  const nearestIdx = (p: THREE.Vector2) => {
    let best = 0, bd = Infinity;
    av.forEach(([x, z], i) => { const d = Math.hypot(p.x - x, p.y - z); if (d < bd) { bd = d; best = i; } });
    return best;
  };
  const i = nearestIdx(a), j = nearestIdx(b);
  const pts = [a];
  if (i !== j) {
    const step = i < j ? 1 : -1;
    for (let k = i; k !== j + step; k += step) pts.push(new THREE.Vector2(av[k][0], av[k][1]));
  } else pts.push(new THREE.Vector2(av[i][0], av[i][1]));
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

export function buildWorld(structures: Structure[], year: number, cap = 650): World {
  const standing = structures.filter((s) => { const st = stateAt(s, year).state; return st === "standing" || st === "rising"; });
  MONS = standing.filter((s) => s.plan);
  const av = avenue(structures);
  const places = new Map<string, Place>();
  for (const s of standing) places.set(s.id, { id: s.id, front: frontOf(s), s });
  const temple3 = places.get("place:temple-3");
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
  const perMonastery = Math.max(6, Math.floor(cap / MONS.length) - 3);
  let id = 0;

  const toPool = (m: Structure, seed: number) => {
    const f = places.get(m.id)!.front;
    let best = PONDS[0], bd = Infinity;
    for (const p of PONDS) { const d = Math.hypot(p.x - f.x, p.z - f.y); if (d < bd) { bd = d; best = p; } }
    // a spot just inside the pool edge facing the building
    const rr = rng(seed);
    const side = Math.abs(f.x - best.x) / best.w > Math.abs(f.y - best.z) / best.d ? "x" : "z";
    const sx = Math.sign(f.x - best.x) || 1, sz = Math.sign(f.y - best.z) || 1;
    return side === "x"
      ? new THREE.Vector2(best.x + sx * (best.w / 2 - 2 - rr() * 3), best.z + (rr() - 0.5) * (best.d - 10))
      : new THREE.Vector2(best.x + (rr() - 0.5) * (best.w - 10), best.z + sz * (best.d / 2 - 2 - rr() * 3));
  };

  for (const m of MONS) {
    const plan = m.plan!;
    const doors = plan.doors;
    const front = places.get(m.id)!.front;
    const spots = lectureSpots.get(m.id)!;
    const n = Math.min(perMonastery, doors.length);
    for (let i = 0; i < n; i++) {
      const roll = r();
      const role: Role = i === 0 ? "sthavira" : roll < 0.62 ? "bhiksu" : roll < 0.82 ? "novice" : roll < 0.9 ? "manava" : "pureMan";
      const lay = role === "manava" || role === "pureMan";
      const door = doors[Math.floor((i / n) * doors.length)];
      const dLocal = new THREE.Vector2(door.x, door.z);
      const ringPt = onRing(m, dLocal);
      const home = (sitBack = 0) => world(m, new THREE.Vector2(door.x + door.nx * sitBack, door.z + door.nz * sitBack));
      const out = exitPath(m, ringPt).map((q) => world(m, q));
      const inn = [...out].reverse();
      const a: Agent = {
        id: id++, role, home: m.id, lay,
        robe: lay ? WHITE.clone().offsetHSL(0, 0, (r() - 0.5) * 0.06) : ROBES[Math.floor(r() * ROBES.length)].clone().offsetHSL((r() - 0.5) * 0.02, 0, (r() - 0.5) * 0.06),
        skin: SKINS[Math.floor(r() * SKINS.length)].clone(),
        height: role === "manava" ? 0.8 : role === "novice" ? 0.93 + r() * 0.05 : 0.97 + r() * 0.07,
        speed: (role === "sthavira" ? 0.9 : 1.15) + r() * 0.25,
        segs: [],
      };
      const facing = Math.atan2(-door.nx, -door.nz) + (m.rot * Math.PI) / 180 + Math.PI;
      const homeSeg = (from: number, to: number, act: ActivityId, pose: Pose) =>
        a.segs.push({ from, to, act, route: [v3(home(0.9))], pose, face: facing });
      const j = () => (r() - 0.5) * 0.25; // ± 7 minutes jitter
      const ringHome = [world(m, dLocal), world(m, ringPt)];

      // night and dawn
      homeSeg(0, 4.5, "sleep", "hidden");
      homeSeg(4.5, 5.8 + j(), lay ? "lastWatch" : "lastWatch", lay ? "hidden" : "sit");
      // morning bath at the pools (servants go too, to fetch water)
      const pool = toPool(m, a.id);
      const toPoolRoute = route(ringHome, out, outdoor(av, front, pool).slice(1));
      const bathStart = 5.85 + j() * 0.5;
      a.segs.push({ from: bathStart, to: 7.5 + j(), act: lay ? "carryWater" : "bathing", route: toPoolRoute, pose: "stand", face: r() * 6.28 });
      const back = [...toPoolRoute].reverse(); // pool → cell door
      const backFront = route(outdoor(av, pool, front)); // pool → monastery entrance
      // forenoon
      const fRoll = r();
      if (role === "pureMan") {
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "carryWater", route: [...back], pose: "stand", face: r() * 6.28 });
      } else if (fRoll < 0.55 || role === "manava") {
        const sp = spots[Math.floor(r() * spots.length)];
        const ang = r() * Math.PI * 2, rad = 1.6 + r() * 2.2;
        const seat = new THREE.Vector2(sp.x + Math.cos(ang) * rad, sp.z + Math.sin(ang) * rad);
        const intoCourt = route([world(m, new THREE.Vector2(-plan.ring.x, 0)), world(m, new THREE.Vector2(-plan.court.x + 0.6, 0))]);
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "forenoonLecture", route: [...backFront, ...route(inn.slice(1, 3)), ...intoCourt, v3(seat)], pose: "sit", face: Math.atan2(sp.x - seat.x, sp.z - seat.y) });
      } else if (fRoll < 0.72) {
        const spot = world(m, new THREE.Vector2(plan.court.x * 0.75 + (r() - 0.5) * 2, (r() - 0.5) * plan.court.z * 0.8));
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "imageBathing", route: [...backFront, ...route(inn.slice(1, 3)), ...route([world(m, new THREE.Vector2(-plan.court.x + 0.6, 0))]), v3(spot)], pose: "stand", face: -((m.rot * Math.PI) / 180) + Math.PI / 2 });
      } else if (fRoll < 0.86) {
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "vinayaExam", route: [...backFront, ...route(inn.slice(1)), v3(home(0.9))], pose: "sit", face: facing });
      } else if (temple3) {
        const loop = circuit(temple3.s);
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "circumambulation", route: [...route(outdoor(av, pool, temple3.front)), loop[0]], pose: "walk", loop });
      }
      // return home and the meal on the verandah
      const prev = a.segs[a.segs.length - 1];
      const fromPt = prev.loop ? prev.loop[0] : prev.route[prev.route.length - 1];
      const homeRoute = (from: THREE.Vector3) => {
        const l = toLocal(m, from.x, from.z);
        const ringW = new THREE.Vector2(-plan.ring.x, 0);
        if (Math.abs(l.x) < plan.court.x && Math.abs(l.y) < plan.court.z) // in the court: up the steps, round the verandah
          return [...route([world(m, new THREE.Vector2(-plan.court.x + 0.6, 0)), ...ringPath(m, ringW, ringPt).map((q) => world(m, q))]), v3(home(0.9))];
        if (Math.abs(l.x) < plan.hx && Math.abs(l.y) < plan.hz) return [v3(home(0.9))]; // at the cell door already
        return [...route(outdoor(av, new THREE.Vector2(from.x, from.z), front), inn), v3(home(0.9))];
      };
      a.segs.push({ from: 9.75 + j() * 0.3, to: 11.9, act: role === "pureMan" ? "serveMeal" : "meal", route: [fromPt, ...homeRoute(fromPt)], pose: role === "pureMan" ? "walk" : "sit", face: facing, loop: role === "pureMan" ? ringLoop(m) : undefined });
      // after noon
      homeSeg(11.95, 13.9 + j(), "rest", r() < 0.5 ? "sit" : "hidden");
      const aRoll = r();
      if (role === "pureMan") {
        homeSeg(13.9, 17, "carryWater", "stand");
      } else if (aRoll < 0.4 && MONS.length > 1) {
        // cross the campus to another monastery's lecture
        const other = MONS[Math.floor(r() * MONS.length)];
        const osp = lectureSpots.get(other.id)!, sp = osp[Math.floor(r() * osp.length)];
        const ang = r() * Math.PI * 2, rad = 1.6 + r() * 2.4;
        const seat = new THREE.Vector2(sp.x + Math.cos(ang) * rad, sp.z + Math.sin(ang) * rad);
        const oPlan = other.plan!;
        const oIn = [world(other, new THREE.Vector2(oPlan.front, 0)), world(other, new THREE.Vector2(-oPlan.hx + 0.5, 0)), world(other, new THREE.Vector2(-oPlan.ring.x, 0)), world(other, new THREE.Vector2(-oPlan.court.x + 0.6, 0))];
        a.segs.push({ from: 13.9 + j(), to: 16.9, act: "afternoonLecture", route: [v3(home(0.9)), ...route(ringHome.slice().reverse(), out, outdoor(av, front, places.get(other.id)!.front).slice(1), oIn), v3(seat)], pose: "sit", face: Math.atan2(sp.x - seat.x, sp.z - seat.y) });
        const last = v3(seat);
        a.segs.push({ from: 16.95, to: 17.4, act: "chanting", route: [last, ...route(oIn.slice().reverse(), outdoor(av, places.get(other.id)!.front, front).slice(1), inn), v3(home(0.9))], pose: "sit", face: facing });
      } else if (aRoll < 0.6 && temple3) {
        // debate in Temple 3's forecourt
        const fc = toWorld(temple3.s, (r() - 0.5) * 7, -34 - r() * 14);
        a.segs.push({ from: 13.9 + j(), to: 16.9, act: "debate", route: [v3(home(0.9)), ...route(ringHome.slice().reverse(), out, outdoor(av, front, fc).slice(1))], pose: "stand", face: r() * 6.28 });
        a.segs.push({ from: 16.95, to: 17.4, act: "chanting", route: [v3(fc), ...route(outdoor(av, fc, front), inn), v3(home(0.9))], pose: "sit", face: facing });
      } else if (aRoll < 0.78 && (shrines.length || temple3)) {
        const t = shrines.length && r() < 0.5 ? shrines[Math.floor(r() * shrines.length)] : temple3!.s;
        const loop = circuit(t);
        a.segs.push({ from: 13.9 + j(), to: 16.9, act: "circumambulation", route: [v3(home(0.9)), ...route(ringHome.slice().reverse(), out, outdoor(av, front, new THREE.Vector2(loop[0].x, loop[0].z)).slice(1))], pose: "walk", loop });
        a.segs.push({ from: 16.95, to: 17.4, act: "chanting", route: [loop[0], ...route(outdoor(av, new THREE.Vector2(loop[0].x, loop[0].z), front), inn), v3(home(0.9))], pose: "sit", face: facing });
      } else homeSeg(13.9, 17.4, "rest", "sit");
      // evening chanting facing the shrine, then the first watch
      const cs = world(m, new THREE.Vector2(plan.court.x * (0.2 + r() * 0.6), (r() - 0.5) * plan.court.z * 1.6));
      const toCourt = [v3(home(0.9)), ...route(ringPath(m, ringPt, new THREE.Vector2(-plan.ring.x, 0)).map((q) => world(m, q))), v3(world(m, new THREE.Vector2(-plan.court.x + 0.6, 0))), v3(cs)];
      a.segs.push({ from: 17.45 + j() * 0.3, to: 18.6, act: "chanting", route: toCourt, pose: lay ? "stand" : "sit", face: -((m.rot * Math.PI) / 180) + Math.PI / 2 });
      a.segs.push({ from: 18.65, to: 21, act: role === "novice" ? "attendTeacher" : "firstWatch", route: [...toCourt].reverse(), pose: "sit", face: facing });
      homeSeg(21.05, 24, "sleep", "hidden");
      agents.push(a);
    }
  }

  // a teacher on a raised preaching seat at each lecture circle ("about 100 pulpits arranged every day")
  for (const m of MONS) {
    for (const sp of lectureSpots.get(m.id)!) {
      const heading = Math.atan2(-1, 0) - 0 + (m.rot * Math.PI) / 180; // facing west, toward the entrance side
      pulpits.push({ pos: sp.clone(), heading, subject: SUBJECTS[pulpits.length % SUBJECTS.length], home: m.id });
      const inn = [places.get(m.id)!.front, toWorld(m, -m.plan!.hx + 0.5, 0), toWorld(m, -m.plan!.ring.x, 0), toWorld(m, -m.plan!.court.x + 0.6, 0)].map((q) => v3(q));
      agents.push({
        id: id++, role: "upadhyaya", home: m.id, lay: false, robe: ROBES[(id * 3) % ROBES.length].clone().multiplyScalar(0.85), skin: SKINS[id % SKINS.length].clone(),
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
      const off = k * 1.4;
      agents.push({
        id: id++, role: lead ? "precentor" : k < 4 ? "manava" : "pureMan", home: MONS[0].id, lay: !lead,
        robe: lead ? new THREE.Color("#8a2f1a") : WHITE.clone(), skin: SKINS[k % SKINS.length].clone(),
        height: lead ? 1.0 : k < 4 ? 0.78 : 0.97, speed: 0.75,
        segs: [
          { from: 0, to: 16.3, act: "sleep", route: [path[0]], pose: "hidden" },
          { from: 16.3 + (escort.length - k) * 0.004, to: 18.7, act: "procession", route: [], pose: "walk", loop: path.map((p) => p.clone().add(new THREE.Vector3(off * 0.3, 0, -off))), face: 0 },
          { from: 18.7, to: 24, act: "sleep", route: [path[path.length - 1]], pose: "hidden" },
        ],
      });
    }
    // two pure men beat the gate drum at dawn and sunset (at the southern entrance)
    const gate = hallFronts.reduce((p, q) => (q.y > p.y ? q : p));
    for (const k of [0, 1]) {
      const g = v3(new THREE.Vector2(gate.x - 3 - k * 1.2, gate.y + 2));
      agents.push({
        id: id++, role: k ? "gatekeeper" : "pureMan", home: MONS[0].id, lay: !k, robe: k ? ROBES[0].clone() : WHITE.clone(), skin: SKINS[1].clone(),
        height: 1, speed: 1,
        segs: [{ from: 0, to: 24, act: k ? "gate" : "drum", route: [g], pose: "stand", face: Math.PI / 2 }],
      });
    }
  }
  // pilgrims around Temple 3 during the day
  if (temple3) {
    const loop = circuit(temple3.s);
    for (let k = 0; k < 14; k++) {
      agents.push({
        id: id++, role: "pilgrim", home: temple3.id, lay: k % 3 !== 0,
        robe: k % 3 === 0 ? new THREE.Color("#4a4038") : new THREE.Color().setHSL(0.08 + r() * 0.06, 0.25, 0.65 + r() * 0.15), skin: SKINS[k % SKINS.length].clone(),
        height: 0.95 + r() * 0.08, speed: 0.7 + r() * 0.3,
        segs: [
          { from: 0, to: 8 + k * 0.1, act: "sleep", route: [loop[0]], pose: "hidden" },
          { from: 8 + k * 0.1, to: 16.5, act: "pilgrimage", route: [], pose: "walk", loop: loop.map((p) => p.clone().add(new THREE.Vector3((k % 3) * 0.8, 0, 0))), face: 0 },
          { from: 16.5, to: 24, act: "sleep", route: [loop[0]], pose: "hidden" },
        ],
      });
    }
  }
  return { agents, places, lectureSpots, pulpits };
}

/** Clockwise circuit (pradakṣiṇā) round a stūpa or temple, just outside its base. */
function circuit(s: Structure) {
  const bb = new THREE.Box3();
  for (const m of s.states.standing) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox!); }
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
  const pts = [[-R.x, -R.z], [R.x, -R.z], [R.x, R.z], [-R.x, R.z]].map(([x, z]) => v3(toWorld(s, x, z)));
  return [...pts, pts[0].clone()];
}

/* ───────── evaluation: where is everyone at a given hour ───────── */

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
  const seg = a.segs.find((s) => hour >= s.from && hour < s.to) ?? a.segs[a.segs.length - 1];
  out.act = seg.act;
  const t = (hour - seg.from) * 3600; // seconds into the segment
  const L = seg.route.length > 1 ? len(seg.route) : 0;
  const travel = L / a.speed;
  if (t < travel) {
    out.heading = along(seg.route, t * a.speed, out.pos);
    out.pose = "walk";
    out.walkPhase = t * a.speed * 1.6;
  } else if (seg.loop) {
    const LL = len(seg.loop);
    const d = ((t - travel) * a.speed * (seg.act === "procession" ? 0.6 : 0.8)) % LL;
    out.heading = along(seg.loop, d, out.pos);
    out.pose = seg.act === "procession" && Math.floor(d / 40) % 3 === 2 ? "stand" : "walk"; // the precentor pauses to chant
    out.walkPhase = d * 1.6;
  } else {
    out.pos.copy(seg.route[seg.route.length - 1] ?? out.pos);
    out.heading = seg.face ?? 0;
    out.pose = seg.pose;
    out.walkPhase = 0;
  }
  out.pos.y = heightAt(out.pos.x, out.pos.z) + (out.pose === "sit" && t >= travel ? seg.lift ?? 0 : 0);
  return out;
}
