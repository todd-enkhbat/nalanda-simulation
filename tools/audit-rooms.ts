/** Exercise every cell against the built geometry. No screenshots or
 * invented dimensions serve as the test fixture for a door or floor. */
import { strict as assert } from "node:assert";
import { mkdir, writeFile } from "node:fs/promises";
import { MeshBVH } from "three-mesh-bvh";
import { DoubleSide, Ray, Vector3 } from "three";
import { offlineWorld } from "./offline-world";
import { layouts, cellDesign } from "../apps/world/src/study/cells";
import { cellAt } from "../apps/world/src/sim/rooms";
import { roomIds, rooms } from "../apps/world/src/study/rooms";
import { toLocal, toWorld } from "../apps/world/src/generate/placement";

const server = await offlineWorld();
try {
  const { buildStructures, stateAt } = (await server.ssrLoadModule(
    "/src/generate/structures.ts",
  )) as typeof import("../apps/world/src/generate/structures");
  const { roomView, objectView, cellHouses, previewYear, nextCell } = (await server.ssrLoadModule(
    "/src/study/views.ts",
  )) as typeof import("../apps/world/src/study/views");
  const { db } = (await server.ssrLoadModule("/src/content.ts")) as typeof import("../apps/world/src/content");
  const ss = buildStructures(),
    cells = [],
    byYear: Record<number, number> = {};
  for (const s of ss) {
    const p = s.plan;
    if (!p) continue;
    if (s.displayShift) console.log("Display offset", s.id, s.displayShift);
    const code = layouts[s.id.slice(6)];
    assert.equal(code.length, p.floors.length, s.id + " floors");
    const trees = s.states.standing.map((m) => new MeshBVH(m.geometry));
    const clearance = (from: Vector3, dir: Vector3) =>
      Math.min(...trees.map((t) => t.raycastFirst(new Ray(from, dir), DoubleSide)?.distance ?? Infinity));
    for (const [level, y] of p.floors.entries()) {
      assert.equal(code[level].replaceAll(" ", "").length, p.doors.length, s.id + " doors");
      for (const [i, d] of p.doors.entries()) {
        const design = cellDesign(s.id, level, i);
        const { eye, cameraEye } = objectView(s, level, i);
        const q = toLocal(s, eye[0], eye[2]);
        const from = new Vector3(q.x, y + 1.35, q.y);
        const thru = new Vector3(d.x - 2 * d.nx, y + 1.35, d.z - 2 * d.nz);
        const out = new Vector3(d.nx, 0, d.nz);
        const wall = clearance(thru, out.clone().negate()) + 2;
        const door = clearance(thru, out);
        const headroom = clearance(from, new Vector3(0, 1, 0));
        const floor = clearance(from, new Vector3(0, -1, 0));
        const id = cellAt(s, q.x, eye[1], q.y)?.id;
        const outside = ss.every((b) => {
          if (b === s || !b.plan) return true;
          for (const sign of [-1, 0, 1]) {
            const t = sign * d.w * 0.46;
            const edge = toWorld(s, d.x - d.nx * wall - d.nz * t, d.z - d.nz * wall + d.nx * t);
            const local = toLocal(b, edge.x, edge.y);
            if (Math.abs(local.x) < b.plan.hx && Math.abs(local.y) < b.plan.hz) return false;
          }
          return true;
        });
        const clear =
          outside &&
          Math.abs(wall - p.cellDepth - 1.05) < 0.02 &&
          id === design.id &&
          door >= 2.01 &&
          headroom > 0.29 &&
          Math.abs(floor - 1.35) < 0.08;
        cells.push({ ...design, eye, cameraEye, clear, door, wall, headroom, floor, expected: p.cellDepth + 1.05 });
      }
    }
    for (const year of [680, 850, 1170, 1235, 1924, 2020])
      byYear[year] =
        (byYear[year] ?? 0) +
        (stateAt(s, year, "earliest").state === "standing" ? p.doors.length * p.floors.length : 0);
  }
  const directory = cellHouses(),
    seen = new Set<string>();
  let addr = { building: 0, level: 0, index: 0 };
  for (let n = 0; n < cells.length; n++) {
    const h = directory[addr.building];
    assert.equal(stateAt(h, previewYear(h, 2020), "earliest").state, "standing");
    seen.add(cellDesign(h.id, addr.level, addr.index).id);
    addr = nextCell(addr);
  }
  assert.deepEqual(addr, { building: 0, level: 0, index: 0 });
  assert.deepEqual(seen, new Set(cells.map((c) => c.id)));
  const visits = roomIds.map((id) => {
    const view = roomView(id);
    assert([...view.eye, ...view.angles].every(Number.isFinite), id);
    for (const claim of rooms[id].sources) assert(db.claimsById.has("claim:" + claim), claim);
    return { id, ...view };
  });
  const failed = cells.filter((r) => !r.clear);
  const report = { byYear, visits, failed: failed.map((r) => r.id), cells };
  await mkdir("assets/dist", { recursive: true });
  await writeFile("assets/dist/rooms.json", JSON.stringify(report, null, 2));
  console.log(byYear, visits.length + " study scenes", cells.length + " cells", failed.length + " blocked");
  if (failed.length) console.log(failed.slice(0, 2));
  assert.equal(failed.length, 0);
} finally {
  await server.close();
}
