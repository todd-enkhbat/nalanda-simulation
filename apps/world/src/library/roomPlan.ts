import { create } from "zustand";

export const useArchive = create<{ open: boolean }>(() => ({ open: false }));
export function enterArchive() {
  if (document.pointerLockElement) document.exitPointerLock();
  useArchive.setState({ open: true });
}
export type Work = "wisdom" | "hodgson" | "logic" | "translation";
export const works: Work[] = ["wisdom", "hodgson", "logic", "translation"];
export const workLabels: Record<Work, string> = {
  wisdom: "The painted palm leaf",
  hodgson: "The Nālandā witness",
  logic: "A lesson in inference",
  translation: "The translators’ table",
};
export const desks: Record<Work, { x: number; z: number }> = {
  wisdom: { x: 0.3, z: 1.2 },
  hodgson: { x: -3.05, z: -3.55 },
  logic: { x: 2.75, z: -4.3 },
  translation: { x: -2.2, z: -9.1 },
};
export const stations = [
  ...works.map((work) => ({ work, ...desks[work] })),
  { work: "wisdom" as Work, x: 2.45, z: -9.8 },
  { work: "logic" as Work, x: -2.4, z: -15.0 },
  { work: "translation" as Work, x: 2.48, z: -15.6 },
];
export const posts = [-17.95, -13.45, -8.95, -4.45, 0.05, 4.55];
// One side seat leaves the copyist's working hands visible from the entrance.
export const readerSeat = (s: { x: number; z: number }) =>
  s.z === desks.wisdom.z
    ? { x: s.x - 1.42, z: s.z + 0.23, heading: 1.15 }
    : { x: s.x - 0.12, z: s.z - 0.93, heading: s.x > 0 ? -0.22 : 0.18 };
export const shelfReaders: {
  x: number;
  z: number;
  heading: number;
  work: Work;
}[] = [
  { x: -3.62, z: -1.12, heading: -1.45, work: "hodgson" },
  { x: 3.92, z: -11.4, heading: -1.8, work: "translation" },
];
export const farWall = -21.3;
/** Collision extents match the model's raised desks, perimeter shelves, doorway and posts. */
export function canWalk(x: number, z: number) {
  if (x < -4.02 || x > 4.67 || z < farWall + 1.47 || z > 7.39) return false;
  if (shelfReaders.some((p) => Math.hypot(x - p.x, z - p.z) < 0.42))
    return false;
  for (const table of stations) {
    if (Math.abs(x - table.x) < 1.38 && Math.abs(z - table.z) < 0.78)
      return false;
    const seat = readerSeat(table);
    if (Math.hypot(x - seat.x, z - seat.z) < 0.57) return false;
  }
  return !posts.some(
    (p) => Math.abs(z - p) < 0.46 && Math.abs(Math.abs(x) - 3.95) < 0.46,
  );
}
