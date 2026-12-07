import { Vector3 } from "three";
import type { ActivityId } from "./activities";
import type { Sample } from "./routine";

/** One stop on an illustrative daily errand. Pause and motion have separate clocks. */
export interface Station {
  point: Vector3; seconds: number; activity: ActivityId; face?: number; seated?: boolean;
}
export interface Round {
  legs: { start: Vector3; stop: Station; begin: number; arrive: number; leave: number }[];
  duration: number;
  travel: ActivityId;
}

export function walkingRound(stops: Station[], speed: number, travel: ActivityId): Round {
  let duration = 0;
  const legs = stops.map((stop, i) => {
    const start = stops[(i + stops.length - 1) % stops.length].point;
    const begin = duration, arrive = begin + start.distanceTo(stop.point) / speed;
    duration = arrive + stop.seconds;
    return { start, stop, begin, arrive, leave: duration };
  });
  return { legs, duration, travel };
}

/** A companion on the shorter side of a bend waits at the next stop instead of drawing ahead each lap. */
export function keepCompany(rounds: Round[]) {
  if (!rounds.length) return;
  let elapsed = 0;
  for (let i=0;i<rounds[0].legs.length;i++) {
    const legs=rounds.map(r=>r.legs[i]);
    const longest=Math.max(...legs.map(l=>l.leave-l.begin));
    for (const leg of legs) {
      leg.arrive=elapsed+(leg.arrive-leg.begin); leg.begin=elapsed; leg.leave=elapsed+longest;
    }
    elapsed+=longest;
  }
  rounds.forEach(r=>{r.duration=elapsed;});
}

export function atRound(round: Round, seconds: number, speed: number, out: Sample) {
  const t = Math.max(0,seconds) % round.duration;
  const leg = round.legs.find(l => t < l.leave) ?? round.legs[0];
  const { start, stop, begin, arrive } = leg;
  const heading = Math.atan2(stop.point.x-start.x, stop.point.z-start.z);
  if (t < arrive) {
    out.pos.lerpVectors(start, stop.point, (t-begin)/(arrive-begin));
    out.pose = "walk"; out.act = round.travel; out.heading = heading;
    out.walkPhase = (t-begin) * speed * 1.6;
  } else {
    out.pos.copy(stop.point);
    out.pose = stop.seated ? "sit" : "stand"; out.act = stop.activity;
    out.heading = stop.face ?? heading; out.walkPhase = 0;
  }
}

/** Paired partners take turns. A listener briefly nods in the gap before replying. */
export function conversationBeat(id: number, partner: number, seconds: number) {
  const a = Math.min(id,partner), b = Math.max(id,partner);
  const t = (seconds + (a*7+b*11) % 13) % 13;
  const speaks = id === a ? t < 4.4 : t > 5.5 && t < 11.7;
  const listens = id === a ? t-10.7 : t-3.5;
  return { speaks, nod: listens >= 0 && listens < 0.9 ? Math.sin(Math.PI*listens/0.9) : 0 };
}

/** Distance freezes during a lamp or chant stop, then resumes from the same place. */
export function pausedCircuit(length: number, elapsed: number, speed: number, interval: number, wait: number) {
  const stops=Math.floor(Math.max(0,length-0.001)/interval), block=interval/speed+wait;
  const t=elapsed%(length/speed+stops*wait);
  const n=Math.min(stops,Math.floor(t/block)), moving=(t-n*block)*speed;
  const paused=n<stops && moving>=interval;
  return { distance:n*interval+(paused?interval:moving), paused };
}
