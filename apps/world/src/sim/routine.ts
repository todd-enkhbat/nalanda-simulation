import * as THREE from "three";
import type { Structure } from "../generate/structures";
import { stateAt } from "../generate/structures";
import { PONDS, WATER_Y, terrain, avenue } from "../scene/terrain";
import { frontOf, project, between, walkOf, buildPaths } from "./paths";
import { footprints, insideFootprint } from "../scene/terrain";

/**
 * A day at Nālandā, after Yijing (resident c. 675–685) and Xuanzang/Huili. Hours are local clock hours.
 * Each activity names its evidence; where the sources are silent the choice is marked as reconstruction.
 */
export type ActivityId =
  | "sleep" | "lastWatch" | "bathing" | "forenoonLecture" | "imageBathing" | "vinayaExam" | "circumambulation"
  | "meal" | "rest" | "afternoonLecture" | "debate" | "chanting" | "firstWatch" | "serveMeal" | "carryWater"
  | "drum" | "procession" | "gate" | "pilgrimage" | "attendTeacher"
  | "toothwood" | "sweeping" | "walkingExercise" | "cooking" | "drawWater" | "copying" | "washRobes" | "fieldWork"
  | "lighting" | "porter" | "worship";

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
  toothwood: { label: "Chewing tooth-wood at dawn", evidence: "Every morning a twig of tooth-wood (dantakāṣṭha) is chewed and the mouth rinsed before anything else (Yijing ch. VIII).", certainty: "attested" },
  sweeping: { label: "Sweeping the verandah and court", evidence: "The pupil 'sometimes sweeps the apartment and the yard' for his teacher (Yijing ch. XXV).", certainty: "attested" },
  walkingExercise: { label: "Walking up and down (caṅkrama)", evidence: "Priests and laymen walk 'backwards and forwards along a path … they avoid noisy places', in the forenoon and late afternoon (Yijing ch. XXIII).", certainty: "attested" },
  cooking: { label: "Cooking at the court hearths", evidence: "Long brick hearths in the courts (ASI); the food prepared by the monastery's lay servants (analogy, Yijing).", certainty: "inferred" },
  drawWater: { label: "Drawing water at the court well", evidence: "'A fine well was recovered in a corner of the court' of each larger monastery (ASI); water is strained for insects before use (Yijing ch. XXV).", certainty: "inferred" },
  copying: { label: "Copying a palm-leaf manuscript", evidence: "Yijing copied texts at Nālandā; Pāla-period palm-leaf manuscripts with colophons naming Nālandā survive (analogy for the posture: incised with a stylus, then inked).", certainty: "analogy" },
  washRobes: { label: "Washing robes at the tank steps", evidence: "Robes are washed and dried on poles and lines (Vinaya, Cullavagga); the place is reconstruction.", certainty: "analogy" },
  fieldWork: { label: "Working the monastery's fields", evidence: "The 'pure men' cultivate fields for the saṅgha (Takakusu on Yijing ch. XXXII); the lands of 200+ villages (Yijing).", certainty: "inferred" },
  lighting: { label: "Lighting the evening lamps", evidence: "Lamps were offered at shrines (inscriptions record lamp endowments); servants lighting them at dusk is reconstruction.", certainty: "conjecture" },
  porter: { label: "Bringing grain and oil from the villages", evidence: "Revenues of about 100 villages (Xuanzang), 200+ (Yijing); 'two hundred householders … day by day contribute several hundred piculs of rice, butter and milk' (Huili).", certainty: "inferred" },
  worship: { label: "Worship at the shrine", evidence: "Offering incense and flowers, kneeling and chanting hymns at the stūpa (Yijing ch. XXXII).", certainty: "attested" },
};

export type Role = "upadhyaya" | "bhiksu" | "sthavira" | "novice" | "manava" | "pureMan" | "precentor" | "gatekeeper" | "pilgrim" | "villager";
export const ROLE_LABEL: Record<Role, string> = {
  upadhyaya: "Teacher (upādhyāya) on a preaching seat", bhiksu: "Monk (bhikṣu)", sthavira: "Elder (sthavira)", novice: "Novice / student", manava: "Lay pupil (māṇava)",
  pureMan: "Lay servant ('pure man')", precentor: "Precentor", gatekeeper: "Gatekeeper", pilgrim: "Pilgrim", villager: "Villager from Baragaon",
};

export type Pose = "walk" | "stand" | "sit" | "hidden";
/** A stretch of someone's day: walk the route, then hold the pose (or keep walking the loop at `pace` × their speed). */
export interface Seg { from: number; to: number; act: ActivityId; route: THREE.Vector3[]; pose: Pose; face?: number; loop?: THREE.Vector3[]; lift?: number; pace?: number }
export interface Agent {
  id: number; role: Role; home: string; robe: THREE.Color; skin: THREE.Color; lay: boolean; height: number; speed: number;
  /** 0 young … 1 old: posture, gait and pace */
  age: number;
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

/** Outdoor route between two world points: out along the spur to the avenue, along it, and in by the other spur. */
function outdoor(av: [number, number][], a: THREE.Vector2, b: THREE.Vector2) {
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

  // the bathing tanks: by the avenue and the worn track down to the steps, then onto the steps or into the water
  const tanks = buildPaths(structures, year).filter((l) => l.kind === "tank");
  const toTank = (f: THREE.Vector2, seed: number, inWater: boolean) => {
    let k = 0, bd = Infinity;
    tanks.forEach((t, q) => { const d = Math.hypot(t.pts[0][0] - f.x, t.pts[0][1] - f.y); if (d < bd) { bd = d; k = q; } });
    const t = tanks[k], pd = PONDS[k], rr = rng(seed);
    const track = t.pts.map(([x, z]) => new THREE.Vector2(x, z));
    const end = track[track.length - 1];
    const onX = Math.abs(Math.abs(end.x - pd.x) - pd.w / 2) < Math.abs(Math.abs(end.y - pd.z) - pd.d / 2);
    const inv = onX ? new THREE.Vector2(-Math.sign(end.x - pd.x), 0) : new THREE.Vector2(0, -Math.sign(end.y - pd.z));
    const along = new THREE.Vector2(-inv.y, inv.x), spread = (rr() - 0.5) * 26;
    const edge = end.clone().addScaledVector(along, spread);
    const spot = edge.clone().addScaledVector(inv, inWater ? 4 + rr() * 3 : 2.2);
    return { path: [...outdoor(av, f, track[0]), ...track.slice(1), edge, spot], face: Math.atan2(inv.x, inv.y) };
  };
  /** world direction of a local direction, as [x, z] */
  const dirW = (st: Structure, lx: number, lz: number): [number, number] => { const q = toWorld(st, lx, lz), o = toWorld(st, 0, 0); return [q.x - o.x, q.y - o.y]; };
  // does a route keep clear of every other building?
  const fpAll = footprints(standing, 0.6);
  const fpWalk = footprints(structures.filter((s) => stateAt(s, year).state !== "mound"), 2.5);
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
    // most cells hold two: a monk and his pupil (Yijing: the pupil lives with and serves his teacher)
    const n = Math.min(perMonastery, Math.round(doors.length * 1.6));
    const W = (lx: number, lz: number) => toWorld(m, lx, lz);
    const courtIn = W(-plan.court.x + 0.6, 0), ringW = new THREE.Vector2(-plan.ring.x, 0);
    // the walking path behind the monastery, reached round its north end (if that way is clear)
    const wk = walkOf(structures, m, fpWalk);
    const roundN = wk ? [W(plan.front, 0), W(plan.front, -plan.hz - 1.8), W(plan.hx + 9, -plan.hz - 1.8), wk[0]] : null;
    const around = roundN && clear(m, roundN) && clear(m, [wk![0], wk![1]]) ? roundN : null;
    // a corridor to stroll along instead: the east verandah
    const corridor = [W(plan.ring.x, -plan.ring.z * 0.85), W(plan.ring.x, plan.ring.z * 0.85)];
    const well = plan.well ? W(plan.well.x + 1.9, plan.well.z) : null;
    // kitchen garden east of the monastery, worked by the pure men (reconstruction)
    const garden = (rr: () => number) => W(plan.hx + 22 + rr() * 12, (rr() - 0.5) * plan.hz * 1.1);
    for (let i = 0; i < n; i++) {
      const roll = r();
      const second = i >= doors.length;
      const role: Role = i === 0 ? "sthavira" : second ? (roll < 0.6 ? "novice" : roll < 0.85 ? "bhiksu" : "manava") : roll < 0.6 ? "bhiksu" : roll < 0.8 ? "novice" : roll < 0.87 ? "manava" : "pureMan";
      const lay = role === "manava" || role === "pureMan";
      const door = doors[second ? Math.floor(((i - doors.length) * 1.37) % doors.length) : i];
      const dLocal = new THREE.Vector2(door.x, door.z);
      const ringPt = onRing(m, dLocal);
      const lat = second ? 0.8 : 0; // the second sits beside the first at the door
      const home = (sitBack = 0) => world(m, new THREE.Vector2(door.x + door.nx * sitBack - door.nz * lat, door.z + door.nz * sitBack + door.nx * lat));
      const out = exitPath(m, ringPt).map((q) => world(m, q));
      const inn = [...out].reverse();
      const age = role === "sthavira" ? 0.8 + r() * 0.2 : role === "bhiksu" ? 0.2 + r() * 0.5 : role === "novice" ? 0.05 + r() * 0.12 : role === "manava" ? r() * 0.08 : 0.2 + r() * 0.5;
      const a: Agent = {
        id: id++, role, home: m.id, lay, age,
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
          const spot = W(hearth.x + (r() - 0.5) * 2.4, hearth.z - 0.85);
          a.segs.push({ from: 5.9, to: 9.6, act: "cooking", route: intoCourt(spot), pose: "stand", face: Math.atan2(...dirW(m, 0, 1)) });
        } else if (well) {
          const ws = well.clone().add(new THREE.Vector2((r() - 0.5) * 0.8, (r() - 0.5) * 0.8));
          a.segs.push({ from: 5.9, to: 6.8 + j(), act: "drawWater", route: intoCourt(ws), pose: "stand", face: Math.atan2(...dirW(m, -1, 0)) });
          // then carrying the water round the cells on the head
          a.segs.push({ from: 6.85, to: 9.6, act: "carryWater", route: [v3(ws)], pose: "walk", loop: [v3(ws), v3(courtIn), v3(world(m, ringW)), ...ringLoopHere.slice(0, 4), v3(world(m, ringW)), v3(courtIn), v3(ws)], pace: 0.6 });
        } else {
          a.segs.push({ from: 5.9, to: 9.6, act: "carryWater", route: toBath, pose: "walk", loop: [...bath.path.map((p) => v3(p)), ...bath.path.slice().reverse().map((p) => v3(p))], pace: 0.75 });
        }
      } else if (role === "novice" && r() < 0.6) {
        // novices sweep first, then bathe late
        a.segs.push({ from: 5.9, to: 6.6 + j(), act: "sweeping", route: [H, ...ringTo(new THREE.Vector2(-plan.ring.x, -plan.ring.z))], pose: "walk", loop: ringLoopHere, pace: 0.22 });
        a.segs.push({ from: 6.65, to: 7.5 + j(), act: "bathing", route: [last(), ...homeRoute(last()).slice(1), ...toBath.slice(1)], pose: "stand", face: bath.face });
      } else {
        a.segs.push({ from: 5.85 + j() * 0.5, to: 7.5 + j(), act: "bathing", route: [H, ...toBath], pose: "stand", face: bath.face });
      }
      const pool = new THREE.Vector2(last().x, last().z);
      const fromPool = role === "pureMan" ? null : [...bath.path.slice().reverse().map((p) => v3(p))];
      // ── forenoon ──
      const fRoll = r();
      if (role === "pureMan") {
        // (busy in the court until the meal)
      } else if (fRoll < 0.5 || role === "manava") {
        const sp = spots[Math.floor(r() * spots.length)];
        const ang = r() * Math.PI * 2, rad = 1.6 + r() * 2.2;
        const seat = new THREE.Vector2(sp.x + Math.cos(ang) * rad, sp.z + Math.sin(ang) * rad);
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "forenoonLecture", route: [...fromPool!, ...route(inn.slice(1, 3)), ...route([world(m, ringW), courtIn]), v3(seat)], pose: "sit", face: Math.atan2(sp.x - seat.x, sp.z - seat.y) });
      } else if (fRoll < 0.62) {
        const spot = W(plan.court.x * 0.75 + (r() - 0.5) * 2, (r() - 0.5) * plan.court.z * 0.8);
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "imageBathing", route: [...fromPool!, ...route(inn.slice(1, 3)), ...route([courtIn]), v3(spot)], pose: "stand", face: -((m.rot * Math.PI) / 180) + Math.PI / 2 });
      } else if (fRoll < 0.74) {
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "vinayaExam", route: [...fromPool!, ...route(inn.slice(1)), H], pose: "sit", face: facing });
      } else if (fRoll < 0.88) {
        // walking up and down 'before eleven': on the quiet path behind the monastery, or along the corridor
        if (around) a.segs.push({ from: 7.5 + j(), to: 9.7, act: "walkingExercise", route: [...fromPool!, ...route(around.slice(1))], pose: "walk", loop: walkLoop(), pace: 0.45 });
        else a.segs.push({ from: 7.5 + j(), to: 9.7, act: "walkingExercise", route: [...fromPool!, ...route(inn.slice(1, 3)), ...route(ringPath(m, ringW, onRing(m, toLocal(m, corridor[0].x, corridor[0].y))).map((q) => world(m, q)))], pose: "walk", loop: [v3(corridor[0]), v3(corridor[1]), v3(corridor[0])], pace: 0.45 });
      } else if (temple3) {
        const loop = circuit(temple3.s);
        a.segs.push({ from: 7.5 + j(), to: 9.7, act: "circumambulation", route: [...fromPool!, ...route(outdoor(av, pool, temple3.front)), loop[0]], pose: "walk", loop });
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
        const back = [...wash.path].reverse();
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
          a.segs.push({ from: 13.9 + j(), to: 16.6, act: "carryWater", route: [H, ...toBath], pose: "walk", loop: [...bath.path.map((p) => v3(p)), ...bath.path.slice().reverse().map((p) => v3(p))], pace: 0.75 });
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
      } else if (aRoll < 0.54 && temple3) {
        // debate in Temple 3's forecourt
        const fc = toWorld(temple3.s, (r() - 0.5) * 7, -34 - r() * 14);
        a.segs.push({ from: 13.9 + j(), to: 16.9, act: "debate", route: [H, ...route(out, outdoor(av, front, fc).slice(1))], pose: "stand", face: r() * 6.28 });
        a.segs.push({ from: 16.95, to: 17.4, act: "chanting", route: [v3(fc), ...route(outdoor(av, fc, front), inn), H], pose: "sit", face: facing });
      } else if (aRoll < 0.7 && (shrines.length || temple3)) {
        const t = shrines.length && r() < 0.5 ? shrines[Math.floor(r() * shrines.length)] : temple3!.s;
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
  const vill = buildPaths(structures, year).find((l) => l.kind === "village");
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
      const off = k * 1.4;
      agents.push({
        id: id++, role: lead ? "precentor" : k < 4 ? "manava" : "pureMan", home: MONS[0].id, lay: !lead, age: lead ? 0.5 : k < 4 ? 0.03 : 0.4,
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
        id: id++, role: k ? "gatekeeper" : "pureMan", home: MONS[0].id, lay: !k, age: k ? 0.6 : 0.35, robe: k ? ROBES[0].clone() : WHITE.clone(), skin: SKINS[1].clone(),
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
        id: id++, role: "pilgrim", home: temple3.id, lay: k % 3 !== 0, age: 0.15 + ((k * 0.29) % 0.75),
        robe: k % 3 === 0 ? new THREE.Color("#4a4038") : new THREE.Color().setHSL(0.08 + r() * 0.06, 0.25, 0.65 + r() * 0.15), skin: SKINS[k % SKINS.length].clone(),
        height: 0.95 + r() * 0.08, speed: 0.7 + r() * 0.3,
        segs: [
          { from: 0, to: 8 + k * 0.1, act: "sleep", route: [loop[0]], pose: "hidden" },
          { from: 8 + k * 0.1, to: 16.5, act: "pilgrimage", route: [], pose: "walk", loop: loop.map((p) => p.clone().add(new THREE.Vector3((k % 3) * 0.8, 0, 0))), face: 0 },
          { from: 16.5, to: 24, act: "sleep", route: [loop[0]], pose: "hidden" },
        ],
      });
      // half of them stop at the foot of the great stair to bow and offer flowers, then go round again
      if (k % 2 === 0) {
        const pa = agents[agents.length - 1], walk = pa.segs[1];
        const t0 = 10 + (k % 5) * 0.35;
        walk.to = t0;
        const at = sample(pa, t0 - 1e-4, TMP).pos.clone();
        const spot = temple3.front.clone().add(new THREE.Vector2(((k % 7) - 3) * 1.1, -1.5 - (k % 3) * 0.9));
        const face = Math.atan2(temple3.s.x - spot.x, temple3.s.z - spot.y);
        pa.segs.splice(2, 0,
          { from: t0, to: t0 + 0.6, act: "worship", route: [at, v3(spot)], pose: "stand", face },
          { from: t0 + 0.6, to: 16.5, act: "pilgrimage", route: [v3(spot), walk.loop![0]], pose: "walk", loop: walk.loop, face: 0 });
      }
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
  } else if (seg.loop) {
    const LL = len(seg.loop);
    const d = ((t - travel) * a.speed * (seg.pace ?? (seg.act === "procession" ? 0.6 : 0.8))) % LL;
    out.heading = along(seg.loop, d, out.pos);
    // the precentor pauses to chant; the lamp-lighter stops at each lamp
    out.pose = (seg.act === "procession" && Math.floor(d / 40) % 3 === 2) || (seg.act === "lighting" && d % 9 < 2) ? "stand" : "walk";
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
