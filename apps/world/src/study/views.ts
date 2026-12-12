import survey from "../../public/splats/ruins-today.json";
import { buildStructures, stateAt, type Structure } from "../generate/structures";
import { eveningView, facingView } from "../sim/evening";
import { lessonBay } from "../sim/rooms";
import type { Viewpoint } from "../sim/visit";
import type { RoomId } from "./rooms";
import { cellDesign } from "./cells";

export const cellHouses = () => buildStructures().filter((s) => s.plan?.doors.length);
export const previewYear = (s: Structure, year: number) =>
  stateAt(s, year, "earliest").state === "standing" ? year : 850;
export type CellAddress = { building: number; level: number; index: number };
export function nextCell({ building, level, index }: CellAddress): CellAddress {
  const houses = cellHouses(),
    p = houses[building].plan!;
  if (index + 1 < p.doors.length) return { building, level, index: index + 1 };
  if (level + 1 < p.floors.length) return { building, level: level + 1, index: 0 };
  return { building: (building + 1) % houses.length, level: 0, index: 0 };
}

export function objectView(s: Structure, level: number, index: number) {
  const p = s.plan!,
    d = p.doors[index],
    design = cellDesign(s.id, level, index);
  const atBed = design.kind === "h" || design.kind === "r" || design.kind === "m" || design.kind === "q";
  const jar = design.kind === "k";
  const hanging = design.kind === "h";
  const portrait = typeof window !== "undefined" && window.innerWidth < window.innerHeight;
  const matCenter = design.side * Math.max(0, Math.min(d.w - 0.3, 2) - 0.96) * 0.38;
  const bedTarget = hanging
    ? -design.side * (portrait ? (d.w / 2 - 0.62) * 0.91 : 0.12)
    : matCenter + (design.kind === "r" ? design.side * 0.286 : 0);
  const offset = atBed ? bedTarget : design.side * (jar ? -1 : 1) * (d.w / 2 - 0.254);
  const depth = atBed
    ? p.cellDepth + 0.6
    : jar
      ? 1.59 + design.inset
      : Math.max(1.989, Math.min(design.depth, p.cellDepth - 0.24));
  const across = design.side * Math.min(0.26, d.w * 0.08);
  const x = d.x - d.nx * 2.03 + d.nz * across,
    z = d.z - d.nz * 2.03 - d.nx * across;
  const tx = d.x - d.nx * depth - d.nz * offset,
    tz = d.z - d.nz * depth + d.nx * offset;
  const view = facingView(
    s,
    x,
    z,
    p.floors[level] + 1.6,
    tx,
    tz,
    Math.atan2(
      atBed ? (hanging ? (portrait ? 0.16 : -0.14) : -0.495) : "acsd".includes(design.kind) ? -0.72 : -0.93,
      Math.hypot(x - tx, z - tz),
    ),
  );
  return { ...view, cameraEye: [view.eye[0], p.floors[level] + 1.04, view.eye[2]] as Viewpoint["eye"] };
}

export const waterHouse = "place:monastery-4";
export function roomView(id: RoomId): Viewpoint {
  const buildings = buildStructures();
  const building = (n: number) => buildings.find((s) => s.id === "place:monastery-" + n)!;
  const m = building(1),
    school = buildings.find((s) => s.id === waterHouse)!,
    q = school.plan!;
  const base = { year: 680, hour: 9, day: 235, place: null, dating: "earliest" as const };
  switch (id) {
    case "robe":
      return { ...base, ...objectView(m, 0, 10), hour: 7.8 };
    case "manuscript":
      return { ...base, ...objectView(school, 0, 1), hour: 11 };
    case "translation":
      return { ...base, ...objectView(building(7), 0, 10), hour: 14.3 };
    case "teaching":
      return { ...eveningView(5), angles: [-0.2, eveningView(5).angles[1] + 0.2] };
    case "debate": {
      const { teacher, visitor } = lessonBay(school);
      const x = teacher.x + 0.84,
        z = visitor.y + 1.18;
      return {
        ...base,
        eye: [x, q.L0 + 1.6, z],
        angles: [-0.48, Math.atan2(x - teacher.x - 0.46, z - teacher.y)],
        hour: 9.5,
      };
    }
    case "water": {
      // Lean in for the detail view. Movement resumes with the observer's
      // feet outside the rim, using the same split as a seated reading.
      const x = q.well?.x ?? 0,
        z = q.well?.z ?? 0;
      const safe = facingView(school, x + 0.77, z + 1.53, q.COURT + 1.6, x, z, -1.09);
      const detail = facingView(school, x + 0.45, z + 0.89, q.COURT + 1.62, x, z, -1.09);
      return { ...base, ...safe, cameraEye: detail.eye, hour: 8.8 };
    }
    case "carving":
      return { ...eveningView(2), hour: 13.5 };
    case "evening":
      return { ...eveningView(2), hour: 17.95 };
    case "journey":
      return { ...base, ...facingView(m, -m.plan!.hx - 8, 0.58, 1.6, 0, 0, 0.1), hour: 7 };
    case "history":
      return {
        ...base,
        ...facingView(m, -m.plan!.ring.x, m.plan!.ring.z * 0.27, m.plan!.floors[1] + 1.6, 0, 0, -0.25),
        hour: 16.5,
      };
    case "architecture":
    case "excavation": {
      const temple = buildings.find((s) => s.id === "place:temple-3")!;
      const modern = id === "excavation";
      const z = (temple.templeAccess?.northZ ?? -40) - 6;
      return {
        ...base,
        ...facingView(temple, modern ? -1.75 : -4, modern ? z + 2.8 : z, 1.6, 0, -8, modern ? 0.112 : 0.28),
        year: modern ? survey.surveyYear : 680,
        hour: modern ? 10.4 : 16.7,
      };
    }
  }
}
