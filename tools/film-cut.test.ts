import { describe, expect, it } from "vitest";
import { cut, frameName, renderQueue } from "./film-cut";

describe("offline edit", () => {
  it("places each publicity still inside its shot and fills the 30-second score", () => {
    const { expected, sequence } = cut(false);
    expect(expected).toHaveLength(24 * 30);
    expect(expected).toEqual([...new Set(expected)].sort());
    for (const shot of sequence) expect(shot.files).toContain(frameName(shot.number, shot.still));
  });

  it("uses the same cuts in the sparse preview", () => {
    const preview = cut(true);
    expect(preview.folder).not.toEqual(cut(false).folder);
    expect(preview.expected).toEqual(cut(false).expected.filter((_, index) => index % preview.step === 0));
  });

  it("resumes an interrupted image in just the affected shot", () => {
    const { expected, sequence } = cut(false);
    const files = new Set([...expected, "inputs.sha256", "film.json"]);
    expect(renderQueue(false, files, "a", "a")).toEqual([]);
    files.delete("3-0004.png");
    files.add("3-0004.working.png");
    expect(renderQueue(false, files, "a", "a")).toEqual([sequence[2]]);
  });

  it("rejects untracked frames, changed inputs and a mix of preview and master", () => {
    const files = new Set(["1-0001.png", "1-0002.png"]);
    expect(() => renderQueue(false, files, undefined, "a")).toThrow(/Scene changed/);
    expect(() => renderQueue(false, files, "a", "b")).toThrow(/Scene changed/);
    expect(() => renderQueue(true, files, "a", "a")).toThrow(/Scene changed/);
    expect(renderQueue(false, new Set(), undefined, "a")).toEqual(cut(false).sequence);
  });
});
