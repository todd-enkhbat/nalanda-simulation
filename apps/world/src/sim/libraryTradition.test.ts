import { expect, it } from "vitest";
import { Claim } from "@nalanda/schema";
import claim from "../../../../content/claims/nalanda-site.library-tradition.sastri-1942-epigraphy.json";
import passage from "../../../../content/excerpts/sastri-1942-epigraphy.02.json";
import layout from "../../../../data/layout/site-local.json";

it("keeps the literary library unlocated and assigns only the stated storey count", () => {
  expect(Claim.parse(claim)).toMatchObject({ status: "legend", certainty: "conjecture", evidence: [passage.id] });
  const buildings = claim.value.buildings;
  expect(buildings).toHaveLength(3);
  expect(buildings.filter(b => b.reportedStoreys)).toMatchObject([{ name: "Ratnodadhi", reportedStoreys: 9 }]);
  expect(buildings.flatMap(b => Object.keys(b))).not.toEqual(expect.arrayContaining(["x", "z"]));
  expect(layout.structures.some(s => /ratna|ratno|dharmaga/i.test(s.id))).toBe(false);
});
