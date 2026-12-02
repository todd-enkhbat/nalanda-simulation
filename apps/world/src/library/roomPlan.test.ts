import { expect, it } from "vitest";
import {
  canWalk,
  desks,
  farWall,
  readerSeat,
  stations,
  works,
  posts,
} from "./roomPlan";

it("leaves every reading station accessible while keeping walls, posts and furniture solid", () => {
  for (const work of works) {
    const { x, z } = desks[work];
    expect(canWalk(x, z)).toBe(false);
    expect(canWalk(x + 0.08, z + 1.67)).toBe(true);
  }
  for (const z of posts) expect(canWalk(3.95, z)).toBe(false);
  expect(canWalk(1.29, 5.38)).toBe(true);
  expect(canWalk(5.2, 0)).toBe(false);
  expect(canWalk(0, farWall)).toBe(false);
  for (const station of stations) {
    const seat = readerSeat(station);
    expect(canWalk(seat.x, seat.z)).toBe(false);
  }
  for (let z = -2; z >= -18; z -= 0.25) expect(canWalk(0, z)).toBe(true);
});
