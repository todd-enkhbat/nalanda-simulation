/** What each kind of place was for — from the claims; shown in labels and the guide. */
export function placeRole(id: string): { title: string; role: string; certainty: "attested" | "inferred" | "conjecture" } {
  if (/monastery-1[ab]$/.test(id)) return { title: "Monastery (vihāra)", role: "Residential college facing north; closes the south end of the campus.", certainty: "attested" };
  if (/monastery-/.test(id)) return { title: "Monastery (vihāra)", role: "Residential college: cells round a court, lectures and the meal on the verandahs, a shrine on the east, entrance on the west.", certainty: "attested" };
  if (/temple-3$/.test(id)) return { title: "Main Stūpa (Temple 3)", role: "Seven stūpas built one over another; votive stūpas, circumambulation, worship. Identified by some with Xuanzang's stūpa of the Buddha's hair and nails (surmise).", certainty: "attested" };
  if (/temple-1[234]$/.test(id)) return { title: "Caitya temple", role: "Image shrine on a high platform, stair on the east facing the monasteries.", certainty: "attested" };
  if (/temple-2$/.test(id)) return { title: "Temple 2", role: "Temple outside the row, its plinth carved with ~211 sculptured panels.", certainty: "attested" };
  return { title: "Structure", role: "", certainty: "conjecture" };
}
