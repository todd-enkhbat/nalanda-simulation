import { describe, expect, it } from "vitest";
import { profileOf } from "./residentProfile";
import type { Agent } from "./routine";

const a = (id: number, role: Agent["role"], cell: number | undefined, age: number, home = "place:monastery-1") =>
  ({ id, role, cell, age, home }) as Agent;

describe("resident profiles", () => {
  const agents = [a(0, "bhiksu", 3, 0.5), a(1, "novice", 3, 0.1), a(2, "bhiksu", 4, 0.3), a(3, "novice", 3, 0.1, "place:monastery-4")];

  it("pairs a pupil with the monk in the same cell of the same monastery", () => {
    expect(profileOf(agents[1], agents)).toMatchObject({ cell: 4, cellmate: 0, pupilOfCellmate: true, standing: "newly arrived" });
    expect(profileOf(agents[0], agents)).toMatchObject({ cellmate: 1, pupilOfCellmate: false, pupils: [1], standing: "established" });
  });

  it("never pairs across monasteries, and leaves a resident without a cell unpaired", () => {
    expect(profileOf(agents[3], agents).cellmate).toBeNull();
    expect(profileOf(a(9, "pilgrim", undefined, 0.5), agents)).toMatchObject({ cell: null, cellmate: null, pupils: [] });
  });
});
