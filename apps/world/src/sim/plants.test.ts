import { expect, it } from "vitest";
import grove from "../../../../content/claims/nalanda-site.landscape.beal-1911-life.json";
import form from "../../../../content/claims/nalanda-site.mango-form.kew-powo-mangifera-indica.json";
import { inspectedMango, mangoFormClaim, mangoGroveClaim } from "./plants";

it("picks the individual rendered mango within reach and keeps historical and botanical support distinct", () => {
  const specimens = [{ x: -2, z: 30 }, { x: 8, z: 10 }];
  const mesh = { plantSpots: specimens, plantClaim: mangoGroveClaim };
  expect(inspectedMango(mesh, 1, 6)).toBe(specimens[1]);
  expect(inspectedMango(mesh, 0, 26)).toBeUndefined();
  expect(inspectedMango(mesh, undefined, 2)).toBeUndefined();
  expect(inspectedMango({ plantSpots: specimens, plantClaim: mangoFormClaim }, 0, 2)).toBeUndefined();
  expect(grove).toMatchObject({ id: mangoGroveClaim, evidence: ["excerpt:beal-1911-life.11"] });
  expect(form).toMatchObject({ id: mangoFormClaim, certainty: "analogy", evidence: ["excerpt:kew-powo-mangifera-indica.01"] });
});
