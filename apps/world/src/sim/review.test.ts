import { describe, expect, it } from "vitest";
import { dueIds, GAPS, schedule, untilText } from "./review";
import { choiceOrder, DAY_PATH, pathQuestions } from "./studyPaths";

const DAY = 86_400_000;

describe("spaced review", () => {
  it("lengthens the gap after each right answer and restarts after a wrong one", () => {
    let c = schedule(undefined, true, 0, 0);
    expect(c).toMatchObject({ box: 1, due: DAY, right: 1, wrong: 0 });
    c = schedule(c, true, 0, DAY);
    expect(c.due).toBe(DAY + 3 * DAY);
    c = schedule(c, false, 2, 4 * DAY);
    expect(c).toMatchObject({ box: 0, due: 4 * DAY + GAPS[0], right: 2, wrong: 1, last: 2 });
  });

  it("caps the gap and lists due questions oldest first", () => {
    let c = schedule(undefined, true, 0, 0);
    for (let i = 0; i < 10; i++) c = schedule(c, true, 0, 0);
    expect(c.box).toBe(GAPS.length - 1);
    expect(dueIds({ a: { ...c, due: 5 }, b: { ...c, due: 2 }, c: { ...c, due: 99 } }, 10)).toEqual(["b", "a"]);
  });

  it("says when a question comes back in plain words", () => {
    expect(untilText(DAY, 0)).toBe("tomorrow");
    expect(untilText(3 * DAY, 0)).toBe("in 3 days");
    expect(untilText(10 * 60_000, 0)).toBe("in 10 minutes");
  });
});

describe("the day path", () => {
  it("mixes the choice order but keeps every choice exactly once", () => {
    const orders = pathQuestions(DAY_PATH).map((id) => choiceOrder(id, 3));
    for (const o of orders) expect([...o].sort()).toEqual([0, 1, 2]);
    // the right answer (written first in the files) is not always shown first
    expect(new Set(orders.map((o) => o.indexOf(0))).size).toBeGreaterThan(1);
  });
});
