/** Check the real generated route, the assigned class and the handoff.
 * No hand-maintained list of agent IDs or waypoint coordinates. */
import { strict as assert } from "node:assert";
import { Vector3 } from "three";
import { offlineWorld } from "./offline-world";
import type { Sample } from "../apps/world/src/sim/routine";

const server = await offlineWorld();
try {
  const { journeyPath, morning, duration } = (await server.ssrLoadModule(
    "/src/sim/journey.ts",
  )) as typeof import("../apps/world/src/sim/journey");
  const { buildStructures } = (await server.ssrLoadModule(
    "/src/generate/structures.ts",
  )) as typeof import("../apps/world/src/generate/structures");
  const { buildWorld, sample } = (await server.ssrLoadModule(
    "/src/sim/routine.ts",
  )) as typeof import("../apps/world/src/sim/routine");
  const path = journeyPath(),
    plan = path.range.plan!;
  const world = buildWorld(buildStructures(), 680);
  const state = { pos: new Vector3() } as Sample;
  for (const time of [0, duration]) {
    const near = (role: string, x: number, z: number) =>
      world.agents.filter((a) => {
        if (a.role !== role) return false;
        sample(a, morning + time / 3600, state);
        return state.pose === "sit" && Math.hypot(state.pos.x - x, state.pos.z - z) < 0.15;
      });
    const { teacher, fellow } = path.bay;
    assert.equal(near("novice", fellow.x, fellow.y).length, 1, "one seat to replace");
    assert.equal(near("upadhyaya", teacher.x, teacher.y).length, 1, "teacher at the lesson");
  }
  let maxTurn = 0,
    maxSpeed = 0,
    previous = path.pose(0),
    minVessel = Infinity;
  const touched = new Set<number>();
  for (let frame = 1; frame <= duration * 60; frame++) {
    const pose = path.pose(frame / 60);
    const delta = pose.yaw - previous.yaw;
    maxTurn = Math.max(maxTurn, (Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta))) * 180) / Math.PI);
    maxSpeed = Math.max(maxSpeed, 60 * (pose.d - previous.d));
    assert(pose.d >= previous.d - 1e-5 && Number.isFinite(pose.pos.y));
    if (pose.d >= path.threshold && pose.d < path.landing) touched.add(path.floor(pose.pos));
    minVessel = Math.min(minVessel, Math.hypot(path.bay.vessel.x - pose.pos.x, path.bay.vessel.y - pose.pos.z));
    previous = pose;
  }
  for (const tread of plan.treads.filter((o) => o.x < plan.hallFront)) assert(touched.has(tread.top));
  assert(maxTurn < 2 && maxSpeed < 1.7 && minVessel > 0.44);
  assert.equal(path.pose(29).d, path.pose(32).d);
  assert.equal(previous.sit, 1);
  assert.equal(previous.pos.y, plan.L0);
  console.log(
    `Checked ${duration * 60} frames. Route ${path.length.toFixed(2)} m. ${touched.size} tread heights. Max frame turn ${maxTurn.toFixed(2)}° at 60 Hz. Peak speed ${maxSpeed.toFixed(2)} m/s. Vessel clearance to centre ${minVessel.toFixed(2)} m.`,
  );
} finally {
  await server.close();
}
