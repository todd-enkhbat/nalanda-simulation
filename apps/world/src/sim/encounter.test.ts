import { Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { nextActivity } from "./encounter";
import type { Agent, Seg, World } from "./routine";
import { walkingRound } from "./rounds";

const world = { places:new Map() } as World;
const pause = (from: number, act: Seg["act"], pose: Seg["pose"] = "stand"): Seg =>
  ({ from, to:24, act, pose, route:[new Vector3()] });
const resident = (...segs: Seg[]) => ({ speed:1, segs } as Agent);
describe("a resident's answer about their destination", () => {
  it("identifies the next actual pause on a repeating route, including its wrap", () => {
    const round = walkingRound([
      { point:new Vector3(), seconds:18, activity:"worship" },
      { point:new Vector3(2,0,0), seconds:10, activity:"debate" },
    ], 1, "pilgrimage");
    const a = resident({...pause(8,"pilgrimage"), route:[], round});
    expect(nextActivity(a,8+4/3600,"worship",world)?.label).toBe("Debating");
    expect(nextActivity(a,8+25/3600,"debate",world)?.label).toBe("Worship at a shrine");
  });
  it("skips hidden intervals and dates the first public activity of the next day", () => {
    const a = resident(pause(0,"sleep","hidden"),pause(7,"bathing"),pause(16,"chanting"));
    expect(nextActivity(a,17,"chanting",world)).toMatchObject({time:"07:00",tomorrow:true});
    expect(nextActivity(a,8,"bathing",world)).toMatchObject({time:"16:00",tomorrow:false});
  });
});
