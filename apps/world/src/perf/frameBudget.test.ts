import { expect, it } from "vitest";
import { frameBudget } from "./frameBudget";

it("adapts to sustained load and resists immediate oscillation", () => {
  const sample = frameBudget();
  let tier: Parameters<typeof sample>[1] = "medium";
  const run = (fps: number, n: number, ceiling: typeof tier = "high") => {
    for (let i = 0; i < fps * n; i++) tier = sample(1 / fps, tier, ceiling);
    return tier;
  };
  expect(run(20, 4)).toBe("medium");
  expect(run(20, 3)).toBe("low");
  expect(sample(10, tier, "high")).toBe("low");
  expect(run(60, 15)).toBe("low");
  expect(run(60, 45, "medium")).toBe("medium");
  expect(run(60, 32)).toBe("high");
});
