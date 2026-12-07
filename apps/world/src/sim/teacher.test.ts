import { expect, it } from "vitest";
import { Claim } from "@nalanda/schema";
import record from "../../../../content/claims/daily-routine-c690.bathing-time.takakusu-1896-yijing.json";
import { isSavedQuestion, teacherReading } from "./teacher";

const bathing = Claim.parse(record);
const index = (c: Claim) => new Map([[c.id, c]]);

it("offers draft passages for inspection and only reviewed claims for replies", () => {
  const question = "Why did residents carry a bathing cloth?";
  expect(teacherReading(question, 680, index(bathing)).kind).toBe("draft");
  const checked: Claim = { ...bathing, review: { state: "checked" } };
  expect(teacherReading(question, 680, index(checked))).toMatchObject({ kind: "reviewed", excerpt: bathing.evidence[0] });
  expect(teacherReading(question, 900, index(checked)).kind).toBe("no-match");
  expect(teacherReading(question, 680, index({ ...checked, status: "legend" })).kind).toBe("no-match");
});

it("returns an explicit fallback for unknown topics, dates and missing citations", () => {
  const db = index(bathing);
  expect(teacherReading("What is a rocket?", 680, db).kind).toBe("no-match");
  expect(teacherReading("Bathing in 1100 CE?", 680, db).kind).toBe("no-match");
  expect(teacherReading("Bathing?", 680, index({ ...bathing, evidence: [] })).kind).toBe("no-match");
});

it("rejects invalid saved questions before replay", () => {
  expect(isSavedQuestion({ question: "When was the meal?", year: 680 })).toBe(true);
  expect(isSavedQuestion({ question: " ", year: 680 })).toBe(false);
  expect(isSavedQuestion({ question: "When?", year: "680" })).toBe(false);
});
