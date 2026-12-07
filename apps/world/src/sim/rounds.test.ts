import { Vector3 } from "three";
import { expect, it } from "vitest";
import type { Sample } from "./routine";
import { atRound, conversationBeat, keepCompany, pausedCircuit, walkingRound } from "./rounds";

const make = (length: number) => walkingRound([
  {point:new Vector3(length,0,0),seconds:6,activity:"worship",face:1.5},
  {point:new Vector3(0,0,0),seconds:4,activity:"rest",seated:true},
],1,"pilgrimage");
function read(round: ReturnType<typeof make>, t: number) {
  const out:Sample={pos:new Vector3(),heading:0,pose:"hidden",act:"sleep",walkPhase:0};
  atRound(round,t,1,out);
  return out;
}

it("walks to a stop at physical speed, pauses in place, and completes the return without a jump", () => {
  const trip=make(8);
  expect(read(trip,2).pos.x).toBe(2);
  expect(read(trip,8).act).toBe("worship");
  expect(read(trip,13).pos.x).toBe(8);
  expect(read(trip,15).pos.x).toBe(7);
  expect(read(trip,24).pose).toBe("sit");
  expect(read(trip,trip.duration).pos.x).toBe(0);
});

it("keeps companions together through different path lengths across a day", () => {
  const first=make(8),second=make(10);
  keepCompany([first,second]);
  expect(first.duration).toBe(second.duration);
  for (let lap=0;lap<120;lap++) {
    const t=lap*first.duration+12;
    expect(read(first,t).act).toBe("worship");
    expect(read(second,t).act).toBe("worship");
  }
});

it("alternates a pair’s speaking turns, including a silent nod before a reply", () => {
  let a=0,b=0,listening=0;
  for (let t=0;t<13;t+=0.1) {
    const first=conversationBeat(2,9,t),second=conversationBeat(9,2,t);
    expect(first.speaks && second.speaks).toBe(false);
    if(first.speaks)a++; if(second.speaks)b++; if(first.nod>0 || second.nod>0)listening++;
  }
  expect(Math.min(a,b)).toBeGreaterThan(35);
  expect(listening).toBeGreaterThan(8);
});

it("holds a chanting or lighting worker at the same ground point throughout a pause", () => {
  expect(pausedCircuit(65,42,1,40,14)).toEqual({distance:40,paused:true});
  expect(pausedCircuit(65,49,1,40,14)).toEqual({distance:40,paused:true});
  expect(pausedCircuit(65,55,1,40,14)).toEqual({distance:41,paused:false});
  expect(pausedCircuit(65,79,1,40,14)).toEqual({distance:0,paused:false});
});
