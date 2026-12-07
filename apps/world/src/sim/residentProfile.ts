import type { Agent } from "./routine";

/**
 * What the model itself knows about one resident, read off the generated population: nothing here is a fact about a
 * historical person. The card labels all of it as the reconstruction's assignment.
 */
export interface Profile {
  /** Cell number within the home monastery, counted from the first door. */
  cell: number | null;
  /** The other resident who sleeps in the same cell. */
  cellmate: number | null;
  /** The cellmate is an ordained senior and this resident a pupil, so the model treats the cellmate as the teacher. */
  pupilOfCellmate: boolean;
  /** Pupils who share this resident's cell. */
  pupils: number[];
  standing: "newly arrived" | "junior" | "established" | "senior";
  companion: number | null;
}

const PUPILS = new Set(["novice", "manava"]);
const SENIORS = new Set(["bhiksu", "sthavira", "upadhyaya"]);

export function profileOf(agent: Agent, agents: readonly Agent[]): Profile {
  const mates = agent.cell === undefined ? [] : agents.filter((o) => o.id !== agent.id && o.home === agent.home && o.cell === agent.cell);
  const cellmate = mates[0]?.id ?? null;
  const pupilOfCellmate = PUPILS.has(agent.role) && !!mates[0] && SENIORS.has(mates[0].role);
  const pupils = SENIORS.has(agent.role) ? mates.filter((o) => PUPILS.has(o.role)).map((o) => o.id) : [];
  const standing = agent.age < 0.15 ? "newly arrived" : agent.age < 0.4 ? "junior" : agent.age < 0.7 ? "established" : "senior";
  return { cell: agent.cell === undefined ? null : agent.cell + 1, cellmate, pupilOfCellmate, pupils, standing, companion: agent.companion ?? null };
}
