import { describe, expect, it } from "vitest";
import { stateAt, type Built } from "./chronology";

const built: Built = { from: 480, to: 540, certainty: "inferred", basis: "test" };

describe("stateAt after the raids", () => {
  it("leaves an ordinary building in ruin, then a mound", () => {
    expect(stateAt({ built }, 1200).state).toBe("ruin");
    expect(stateAt({ built }, 1236).state).toBe("mound");
  });
  it("keeps a building in late use standing until its community ends", () => {
    const s = { built, lateUse: { until: { earliest: 1240, latest: 1400 }, certainty: "conjecture" as const } };
    expect(stateAt(s, 1236).state).toBe("standing");
    expect(stateAt(s, 1300, "earliest").state).toBe("mound");
    expect(stateAt(s, 1300, "latest")).toEqual({ state: "standing", uncertainDate: true });
    expect(stateAt(s, 2026).state).toBe("ruin");
  });
});
