import { describe, expect, it } from "vitest";
import { db } from "../content";
import { PATHS, pathQuestions } from "./studyPaths";
import { dayKey, dayOfYear, todayPick, todayPool, touchesSensitive, week } from "./today";

describe("Today at Nālandā", () => {
  const pool = todayPool();

  it("asks only questions that exist and touch no sensitive event", () => {
    expect(pool.length).toBeGreaterThan(0);
    for (const p of pool) {
      expect(db.questions.has(p.question)).toBe(true);
      expect(touchesSensitive(p.question), p.question).toBe(false);
    }
  });

  it("leaves out sensitive paths, and exactly the other path questions that touch a sensitive event", () => {
    expect(PATHS.some((p) => p.sensitive)).toBe(true);
    for (const p of pool) expect(p.path.sensitive, p.question).toBeFalsy();
    const all = PATHS.filter((p) => !p.sensitive).flatMap(pathQuestions);
    expect(pool.map((p) => p.question).sort()).toEqual(all.filter((q) => !touchesSensitive(q)).sort());
  });

  it("asks every question once before any repeats, and the same one all day", () => {
    const start = new Date(2026, 0, 1, 9);
    const seen = new Set<string>();
    for (let i = 0; i < pool.length; i++) seen.add(todayPick(new Date(2026, 0, 1 + i, 12), pool)!.question);
    expect(seen.size).toBe(pool.length);
    expect(todayPick(start, pool)!.question).toBe(todayPick(new Date(2026, 0, 1, 23, 59), pool)!.question);
  });

  it("flags every question about the raids on the end path as touching the sensitive event", () => {
    const end = PATHS.find((p) => p.id === "path:end")!;
    const raid = pathQuestions(end).filter((q) => !["question:end.cell-charcoal", "question:end.levels"].includes(q));
    for (const q of raid) expect(touchesSensitive(q), q).toBe(true);
  });

  it("alternates between paths on consecutive days", () => {
    expect(pool[0].path.id).not.toBe(pool[1].path.id);
  });

  it("dates: local day keys, day of year, and a week ending today", () => {
    expect(dayKey(new Date(2026, 11, 7, 23))).toBe("2026-12-07");
    expect(dayOfYear(new Date(2026, 0, 1))).toBe(1);
    expect(dayOfYear(new Date(2026, 11, 31))).toBe(365);
    const w = week(["2026-12-07", "2026-12-05", "2025-01-01"], new Date(2026, 11, 7));
    expect(w).toHaveLength(7);
    expect(w[6].key).toBe("2026-12-07");
    expect(w.filter((d) => d.came).map((d) => d.key)).toEqual(["2026-12-05", "2026-12-07"]);
  });
});
