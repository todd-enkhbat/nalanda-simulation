import { describe, expect, it } from "vitest";
import { Claim } from "@nalanda/schema";
import { ACTIVITIES, activityReading } from "./activities";

const records = import.meta.glob("../../../../content/claims/*.json", { eager: true, import: "default" });
const claims = new Map(Object.values(records).map((raw) => {
  const claim = Claim.parse(raw);
  return [claim.id, claim];
}));

describe("the sources for a resident's day", () => {
  it("links each referenced action and excerpt to an existing claim", () => {
    for (const activity of Object.values(ACTIVITIES)) {
      if (!("claim" in activity)) continue;
      const claim = claims.get(activity.claim);
      expect(claim, activity.label).toBeDefined();
      if ("excerpt" in activity) expect(claim?.evidence).toContain(activity.excerpt);
    }
  });

  it("distinguishes Yijing's local testimony from analogy and staged roles", () => {
    expect(activityReading("bathing", 680, claims).certainty).toBe("attested");
    expect(activityReading("sweeping", 680, claims, "novice").certainty).toBe("analogy");
    expect(activityReading("sweeping", 680, claims, "pureMan").certainty).toBe("conjecture");
  });

  it("preserves the evidence period and lowers support for a distant year", () => {
    const reading = activityReading("bathing", 1000, claims);
    expect(reading.differentPeriod).toBe(true);
    expect(reading.certainty).toBe("analogy");
    expect(reading.claim?.certainty).toBe("attested");
  });
});
