import { describe, expect, it } from "vitest";
import { decodeView, encodeView, type Viewpoint } from "./visit";

const stair: Viewpoint = {
  eye: [-74.55, 1.6, -49.05], angles: [0.077, 3.085], year: 650, hour: 12 + 37 / 60, day: 46,
  place: "place:temple-3", claim: "claim:temple-3.height.asi-ar-1925-26",
};

describe("readable view links", () => {
  it("writes short, readable keys", () => {
    const hash = encodeView(stair);
    expect(hash).toContain("y=650");
    expect(hash).toContain("t=12:37");
    expect(hash).toContain("at=-74.5,1.6,-49");
    expect(hash).toContain("place=temple-3");
    expect(hash).toContain("claim=temple-3.height.asi-ar-1925-26");
    expect(hash).not.toContain("%");
  });

  it("round-trips a view to within link precision", () => {
    const back = decodeView("#" + encodeView(stair))!;
    expect(back.year).toBe(650);
    expect(back.day).toBe(46);
    expect(back.hour).toBeCloseTo(stair.hour, 5);
    back.eye.forEach((x, i) => expect(x).toBeCloseTo(stair.eye[i], 0));
    back.angles.forEach((a, i) => expect(a).toBeCloseTo(stair.angles[i], 2));
    expect(back.place).toBe("place:temple-3");
    expect(back.claim).toBe(stair.claim);
  });

  it("keeps a third-person camera and the dating choice only when they matter", () => {
    expect(encodeView(stair)).not.toContain("cam=");
    const third = { ...stair, cameraEye: [-70, 4, -45] as Viewpoint["eye"], dating: "latest" as const, seated: true };
    const back = decodeView(encodeView(third))!;
    expect(back.cameraEye).toEqual([-70, 4, -45]);
    expect(back.dating).toBe("latest");
    expect(back.seated).toBe(true);
  });

  it("still opens the older JSON links", () => {
    const legacy = "#" + new URLSearchParams({ view: JSON.stringify(stair) }).toString();
    expect(decodeView(legacy)).toEqual(stair);
  });

  it("rejects links that are not views or are out of range", () => {
    expect(decodeView("")).toBeNull();
    expect(decodeView("#y=650")).toBeNull();
    expect(decodeView("#y=3000&t=12:00&d=46&at=0,1.6,0&look=0,0")).toBeNull();
    expect(decodeView("#y=650&t=25:00&d=46&at=0,1.6,0&look=0,0")).toBeNull();
    expect(decodeView("#y=650&t=12:00&d=46&at=0,1.6&look=0,0")).toBeNull();
    expect(decodeView("#y=650&t=12:00&d=46&at=0,1.6,0&look=0,0&place=../x")).toBeNull();
  });
});
