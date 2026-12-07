import { describe, expect, it } from "vitest";
import { ACTIVITIES, sourceAnswer, type ActivityId } from "./activities";
import { residentReply } from "./encounter";
import type { Claim } from "@nalanda/schema";

const ids = Object.keys(ACTIVITIES) as ActivityId[];

describe("resident conversations", () => {
  it("has a reply written for every activity, so no one falls back to a stock line", () => {
    for (const id of ids) expect(residentReply(id), id).not.toMatch(/^My task just now/);
  });

  it("answers 'why' from the linked claim's passage, never from composed text", () => {
    const claim = {
      id: "claim:daily-routine-c690.bathing-time.takakusu-1896-yijing", certainty: "attested", status: "accepted",
      evidence: ["excerpt:takakusu-1896-yijing.16", "excerpt:b"], valid: { start: { earliest: 673, latest: 676 }, end: { earliest: 685, latest: 686 } },
    } as unknown as Claim;
    const claims = new Map([[claim.id, claim]]);
    const excerpt = (ref: string) => ref === "excerpt:takakusu-1896-yijing.16" ? { text: "There are more than ten great pools…", kind: "quote", label: "Yijing, p. 108" } : { label: ref };
    const at680 = sourceAnswer("bathing", 680, claims, excerpt);
    expect(at680.passage).toEqual({ text: "There are more than ten great pools…", kind: "quote", label: "Yijing, p. 108", url: undefined });
    expect(at680.certainty).toBe("attested");
    expect(at680.caveat).toBeNull();
    // outside the evidence period the practice is borrowed, and says so
    const at900 = sourceAnswer("bathing", 900, claims, excerpt);
    expect(at900.certainty).toBe("analogy");
    expect(at900.caveat).toMatch(/another period/);
  });

  it("is honest when no source is linked, or when the source only shows the setting", () => {
    const none = sourceAnswer("copying", 680, new Map(), () => ({ label: "" }));
    expect(none).toMatchObject({ passage: null, claim: null, certainty: "conjecture" });
    const lamp = { id: ACTIVITIES.lighting.claim, certainty: "attested", status: "accepted", evidence: [] } as unknown as Claim;
    const staged = sourceAnswer("lighting", 680, new Map([[lamp.id, lamp]]), () => ({ label: "" }));
    expect(staged.certainty).toBe("conjecture");
    expect(staged.caveat).toMatch(/not this action/);
  });
});
