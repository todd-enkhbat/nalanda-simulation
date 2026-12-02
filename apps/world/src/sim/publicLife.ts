import { Vector2, Vector3, Color } from "three";
import type { Structure } from "../generate/structures";
import { between, frontOf, project, toWorld, type PathLine } from "./paths";
import type { Agent, Role } from "./routine";
import type { ActivityId } from "./activities";
import { keepCompany, walkingRound, type Station } from "./rounds";

type Path = (a: Vector2, b: Vector2) => Vector2[];
const point = (p: Vector2) => new Vector3(p.x,0,p.y);
const toward = (p: Vector3, q: Vector3) => Math.atan2(q.x-p.x,q.z-p.z);
const station = (p: Vector3, seconds: number, activity: ActivityId, face?: number, seated = false): Station =>
  ({ point:p, seconds, activity, face, seated });

export function templeApproach(from: Vector2, temple: Structure, tank: PathLine, street: Path) {
  const gate = toWorld(temple,0,(temple.templeAccess?.northZ ?? -40)-3.4);
  const branch = project(tank.pts,gate.x,gate.y);
  return [...street(from,new Vector2(...tank.pts[0])),
    ...between(tank.pts,0,branch.s).slice(1).map(([x,z])=>new Vector2(x,z)),gate];
}

/** Each staged visit enters from an occupied gate and returns there after complete rounds.
 * Counts and meeting locations are interpretive. Activity records supply the historical evidence. */
export function publicVisits(agents: Agent[], temple: Structure | undefined, monasteries: Structure[], paths: PathLine[],
  street: Path, robes: Color[], skins: Color[]) {
  const home = monasteries.find(m => m.id === "place:monastery-1") ?? monasteries[0];
  if (!home) return;
  const tank = paths.find(p => p.kind === "tank");
  function person(role: Role, group: number, member: number, speed: number, gate: string, from: number, until: number,
    approach: Vector3[], stations: Station[], travel: ActivityId, companion?: number) {
    const id = agents.length, lay = role === "pilgrim" ? member !== 0 && group%3 !== 1 : role === "manava" || role === "pureMan";
    const round = walkingRound(stations,speed,travel);
    const distance = approach.reduce((sum,p,i) => sum + (i ? p.distanceTo(approach[i-1]) : 0),0);
    const enter = from + distance / speed / 3600;
    const count = Math.max(1, Math.floor((until-enter-distance/speed/3600)*3600 / round.duration));
    const leave = enter + count*round.duration/3600;
    agents.push({
      id, role, home:gate, lay, age:role === "manava" ? 0.08 : role === "novice" ? 0.16 : 0.26 + (group%4)*0.10,
      height:role === "manava" ? 0.83 : 0.91+(id%8)*0.015, speed, companion,
      robe:lay ? new Color(["#b69765","#c5b095","#a87e56","#e0cfaf"][(group+member)%4]) : robes[id%robes.length],
      skin:skins[(id+group)%skins.length],
      segs:[
        {from:0,to:from,act:"sleep",pose:"hidden",route:[approach[0]]},
        {from,to:enter,act:travel,pose:"stand",route:approach},
        {from:enter,to:leave,act:travel,pose:"walk",route:[],round},
        {from:leave,to:24,act:travel,pose:"hidden",route:[...approach].reverse()},
      ],
    });
  }
  function departTogether(first: number) {
    const group=agents.slice(first);
    const rounds=group.map(a=>a.segs[2].round!);
    const start=Math.max(...group.map(a=>a.segs[2].from)), limit=Math.max(...group.map(a=>a.segs[2].to));
    keepCompany(rounds);
    const lap=rounds[0].duration/3600;
    const leave=start+Math.max(1,Math.floor((limit-start)/lap))*lap;
    for (const a of group) {
      a.segs[1].to=start; a.segs[2].from=start; a.segs[2].to=leave; a.segs[3].from=leave;
    }
  }
  if (temple && tank) {
    const local = (x: number, z: number) => point(toWorld(temple,x,z));
    const gate = frontOf(home);
    // Approach on the real bathing track to the north of the temple. Side walls constrain entrance to the open axis.
    const route = templeApproach(gate,temple,tank,street).map(point);
    for (let group=0;group<8;group++) {
      const worship = group < 4, work = group >= 7, members = work ? 1 : group < 4 ? 2 : 3;
      const base = agents.length, side = group%2 ? 1 : -1;
      for (let member=0;member<members;member++) {
        const spread = (member-(members-1)/2)*0.92;
        const x = side*(1.25+(group%2)*0.32)+spread;
        const welcome = local(side*(4.2+(group%3)*1.9)+spread, -45.3+(member===1?0.55:0));
        const threshold = local(x,-40.55), court = local(x,-29.4-(group%3)*2.15);
        const centre = local(side*(4.2+(group%3)*1.9),-44.2);
        const gather = local(side*(4.2+(group%3)*1.9)+(member===0?-0.9:member===1?0.8:0.3),
          -43.2-(group%3)*0.72+(member===2?1.15:0));
        const target = local(0,-20);
        const travel: ActivityId = work ? "sweeping" : worship ? "pilgrimage" : "attendTeacher";
        const stops: Station[] = [
          station(threshold,0,travel), station(court,work?13:worship?28+group*5:15,worship?"worship":travel,toward(court,target)),
        ];
        if ((worship && group < 3 || group === 5) && temple.templeAccess) {
          const stair = temple.templeAccess, foot = local(x,stair.footZ), landing = local(x,stair.topZ);
          const terraceSide = group===5 ? -1 : side;
          const devotion = local(terraceSide*(2.0+member*1.25),stair.topZ+2.8);
          landing.y = devotion.y = stair.rise;
          stops.push(station(foot,0,travel),station(landing,0,travel),station(devotion,54+group*9,worship?"worship":"debate",toward(devotion,target)),
            station(landing,0,travel),station(foot,0,travel));
        }
        stops.push(station(threshold,0,travel),station(gather,work?22:worship?19:54+group*2,work?"sweeping":worship?"rest":"debate",toward(gather,centre)),
          station(welcome,8,travel,toward(welcome,centre)));
        const role: Role = work ? "pureMan" : worship ? "pilgrim" : member===0 ? "bhiksu" : member===1 ? "novice" : "manava";
        const from = (work?5.8:worship?6.55:7.45)+group*0.17, until = (worship?18.65:18.05)-group*0.05;
        person(role,group,member,0.87+(group%4)*0.075,home.id,from,until,[...route,welcome],stops,travel,
          members>1 ? base+(member===0?1:0) : undefined);
      }
      departTogether(base);
    }
    // Successive companions take a short section of the day on the north terrace.
    // Each pair climbs from its own monastery and leaves down the same flight.
    const stair=temple.templeAccess;
    if (stair) for (let shift=0;shift<3;shift++) {
      const monastery=monasteries[(1+shift)%monasteries.length], base=agents.length;
      const approach=templeApproach(frontOf(monastery),temple,tank,street).map(point);
      for (let member=0;member<2;member++) {
        const x=0.55+member*1.1, foot=local(x,stair.footZ), top=local(x,stair.topZ);
        const near=local(5.80+member*1.25,stair.topZ+4.00), far=local(4.55+member*1.20,stair.topZ+4.65);
        const peer=local(6.42,stair.topZ+4.01), east=local(6.4,stair.topZ+6.55);
        top.y=near.y=far.y=stair.rise;
        const stops=[station(far,member?26:25,"worship",toward(far,east)),
          station(near,member?37:39,"attendTeacher",toward(near,peer))];
        const from=[6.55,10.05,13.85][shift], until=[10.25,14.1,17.92][shift];
        person(member?"novice":"bhiksu",12+shift,member,0.78+shift*.045,monastery.id,from,until,
          [...approach,local(x,-34),foot,top,near],stops,"attendTeacher",base+(1-member));
      }
      departTogether(base);
    }
  }
  // Passing pairs use the occupied avenue and gate spurs. They trade places between gates, stopping to work or listen.
  for (let group=0;group<monasteries.length-1;group++) {
    const a=monasteries[group], b=monasteries[group+1];
    const fa=frontOf(a), fb=frontOf(b), base=agents.length;
    const road=street(fa,fb);
    for (let member=0;member<2;member++) {
      const lane=(member-.5)*1.15;
      const route=road.map(p=>new Vector3(p.x+lane,0,p.y+lane*.2));
      const carry=group%3===0, travel: ActivityId=carry?"porter":"attendTeacher";
      const last=route.at(-1)!, first=route[0];
      const facing=member ? -Math.PI/2 : Math.PI/2;
      const stops=[...route.slice(1,-1).map(p=>station(p,0,travel)),
        station(last,carry?38:62,carry?"porter":"debate",facing),
        ...route.slice(1,-1).reverse().map(p=>station(p,0,travel)),
        station(first,carry?31:54,carry?"carryWater":"copying",facing,!carry)];
      person(carry?"pureMan":member?"novice":"bhiksu",group,member,1.02+group%3*.06,a.id,
        6.15+group*.21,18.15+group*.05,[first],stops,travel,base+(1-member));
    }
    departTogether(base);
  }
}
