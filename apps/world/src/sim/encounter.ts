import { create } from "zustand";
import type { Vector3 } from "three";
import type { Agent, Role, World } from "./routine";
import { ACTIVITIES, type ActivityId } from "./activities";

export const residentNames: Record<Role, string> = {
  upadhyaya: "Teacher", bhiksu: "Monk", sthavira: "Elder", novice: "Novice", manava: "Lay pupil",
  pureMan: "Monastery attendant", precentor: "Precentor", gatekeeper: "Gatekeeper",
  pilgrim: "Pilgrim", villager: "Visitor from Baragaon",
};

// Transient perception. An identity is meaningful only in the population that generated it.
interface Encounter {
  nearby: number | null;
  canSpeak: boolean;
  tracking: number | null;
  bearing: number;
  metres: number;
}
export const quiet: Encounter = { nearby: null, canSpeak: false, tracking: null, bearing: 0, metres: 0 };
export const useEncounter = create<Encounter>(() => ({ ...quiet }));

function destination(point: Vector3 | undefined, world: World) {
  if (!point) return "";
  let nearest = "", distance = Infinity;
  for (const {s, front} of world.places.values()) {
    const d = Math.min(Math.hypot(s.x - point.x,s.z - point.z), Math.hypot(front.x - point.x,front.y - point.z));
    if (d < distance) { nearest = s.name.split(" (")[0]; distance = d; }
  }
  return distance < 38 ? " near " + nearest : "";
}

export function nextActivity(agent: Agent, hour: number, activity: ActivityId, world: World) {
  const segment = agent.segs.filter(s => s.from <= hour).at(-1);
  const round = segment?.round;
  if (segment && round?.duration) {
    const walk = segment.route.reduce((d,p,i) => d + (i ? p.distanceTo(segment.route[i-1]) : 0),0) / agent.speed;
    const phase = Math.max(0,(hour - segment.from) * 3600 - walk) % round.duration;
    const arrivals = round.legs.filter(leg => leg.stop.seconds > 0);
    const next = arrivals.find(leg => leg.arrive > phase) ?? arrivals[0];
    if (next) {
      const wait = (next.arrive - phase + round.duration) % round.duration;
      if (hour + wait / 3600 < segment.to)
        return { activity:next.stop.activity, label:ACTIVITIES[next.stop.activity].label, place:destination(next.stop.point,world), time:null, tomorrow:false };
    }
  }
  const later = agent.segs.find(s => s.from > hour && s.act !== activity && s.pose !== "hidden");
  const next = later ?? agent.segs.find(s => s.act !== activity && s.pose !== "hidden");
  if (!next) return null;
  const minutes = Math.round(next.from * 60) % 1440;
  const time = [Math.floor(minutes / 60), minutes % 60].map(n => String(n).padStart(2,"0")).join(":");
  return { activity:next.act, label:ACTIVITIES[next.act].label, place:destination(next.route.at(-1),world), time, tomorrow:!later };
}

const intentions: Record<ActivityId,string> = {
  sleep:"turn in", lastWatch:"sit in meditation", bathing:"bathe", forenoonLecture:"join the morning lesson",
  imageBathing:"help bathe the image", vinayaExam:"recite the rules", circumambulation:"make a circuit of the shrine",
  meal:"join the meal", rest:"rest for a while", afternoonLecture:"join the afternoon lesson", debate:"join a discussion",
  chanting:"join the chant", firstWatch:"sit for the first watch", serveMeal:"help serve the meal", carryWater:"fetch water",
  drum:"sound the drum", procession:"join the chanting round", gate:"receive newcomers", pilgrimage:"visit the shrine",
  attendTeacher:"meet my teacher", toothwood:"clean my teeth", sweeping:"sweep the ground", walkingExercise:"walk for a while",
  cooking:"tend the hearth", drawWater:"draw water", copying:"work on a manuscript", washRobes:"wash the robes",
  fieldWork:"help in the fields", lighting:"tend the lamps", porter:"deliver provisions", worship:"pay my respects",
};
export function describeNext(next: ReturnType<typeof nextActivity>) {
  if (!next) return "I expect to stay with this task for the rest of my round.";
  return `I’m going to ${intentions[next.activity]}${next.place}.${next.time ? ` I expect to begin ${next.tomorrow ? "tomorrow " : ""}at ${next.time}.` : ""}`;
}

// Dialogue written for the reconstruction. The historical basis for each practice is shown separately.
const replies: Partial<Record<ActivityId, string>> = {
  circumambulation: "Come round with me. I keep the shrine on my right as I walk.",
  pilgrimage: "I have come to pay my respects at the shrine. Walk a little way with me.",
  worship: "I’m pausing here to pay my respects. There is room beside me.",
  copying: "I’m keeping my place on the leaf. A missed line changes what the next reader receives.",
  debate: "Listen for the reason. Does it establish the claim in every case, or only in this example?",
  bathing: "I’m making my way through the morning bath. We heard the signal before we set out.",
  walkingExercise: "I’ve come out to walk for a while. You can keep pace with me.",
  meal: "It’s our turn to eat. We’ll return to our other duties afterwards.",
  serveMeal: "I’m helping with the meal. There are more people waiting.",
  carryWater: "I’m carrying water. Leave me a little space to pass.",
  attendTeacher: "I’m attending to my teacher. There will be time for questions in the lesson.",
  forenoonLecture: "We are gathered for the morning lesson. Listen to the question before you offer an answer.",
  afternoonLecture: "This is the afternoon lesson. We will return to the reasons we heard earlier.",
  rest: "There is time between our duties to rest and go over what we heard.",
  // the rest describe only the visible action; what the sources say is a separate question on the card
  sleep: "It is late. I am going to sleep.",
  firstWatch: "I am sitting for the night watch. Speak softly.",
  lastWatch: "I am sitting for the night watch. Speak softly.",
  imageBathing: "We are bathing the image. Stand back a little from the water.",
  vinayaExam: "We are reciting the rules of discipline. Listen; you will hear each one in turn.",
  chanting: "We have gathered for the evening chant.",
  procession: "I am leading the chant from hall to hall. Follow behind if you like.",
  drum: "I am about to sound the drum. Everyone here listens for it.",
  gate: "I put a few questions to those who ask to enter.",
  toothwood: "I am cleaning my teeth with tooth-wood before the day begins.",
  sweeping: "I am sweeping the court before others need it.",
  cooking: "I am keeping the fire steady under the pots.",
  drawWater: "I am drawing water. The ground is wet here; mind your step.",
  washRobes: "I am washing robes while there is sun to dry them.",
  fieldWork: "I am going to work in the fields.",
  lighting: "I am seeing that the lamps have oil for the evening.",
  porter: "I am bringing provisions in for the kitchens.",
};

export function residentReply(activity: ActivityId) {
  return replies[activity] ?? `My task just now is ${ACTIVITIES[activity].label.toLowerCase()}. You can see what I do from here.`;
}
