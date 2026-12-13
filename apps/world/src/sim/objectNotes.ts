// Each entry describes a modelling choice. The linked claim supplies its own
// geographical scope, certainty, sources and review state in the research card.
export const objectNotes = {
  well: ["Court well","The lining, water level, rope and suspended vessel are conjectural. Compare the excavation record for the central well.","monastery-4.well-count.asi-ar-1923-24"],
  robe: ["Hanging robe","The weave, rail and fold are artistic choices. Compare the two ways of carrying cloth in the study photographs.","bhiksu.dress-in-monastery.takakusu-1896-yijing"],
  mat: ["Sleeping mat","The woven surface and roll are interpretive furnishings for a raised bed recess.","monastery-1.cell-fittings-upper-level.asi-ar-1923-24"],
  pot: ["Water vessel","The pot profile, its size and the spot where it has been set down are modeled choices.","monastery-1.well-count.asi-ec-1919-20"],
  bowl: ["Serving bowl","The meal provides a setting for this vessel. The vessel itself is a comparative form.","daily-routine-c690.meal-time.takakusu-1896-yijing"],
  leaves: ["Manuscript bundle","Thin leaves lie flat between boards. The ties, colours and placement on this stand are illustrative.","nalanda-site.manuscript-cover-comparison.met-37791"],
  flower: ["Flower offering","The arrangement on this dish and the appearance of each blossom are interpretive.","daily-routine-c690.chanting-time.takakusu-1896-yijing"],
  burner: ["Incense vessel","The modeled smoke rises from the charcoal. The source describes incense in use at Nālandā.","daily-routine-c690.chanting-time.takakusu-1896-yijing"],
  cookpot: ["Cooking pot","The court hearth guides the placement. The form of the pot is illustrative.","monastery-1.oven-count-south-of-chaitya.asi-ar-1925-26"],
  lamp: ["Oil lamp","The dish, wick, oil and placement are modeled separately. A terracotta find supplies a local comparison.","monastery-9.finds-terracotta-lamp.asi-ar-1930-34"],
  standing: ["Standing image","The standing figure is a separate Cleveland Museum of Art comparison. Its placement here is interpretive. The linked record explains the seated comparison.","nalanda-site.shrine-image-comparison.cma-1935-146"],
  seated: ["Seated image","The carved form comes from the Cleveland Museum of Art scan. The surface finish and placement in this shrine are interpretive.","nalanda-site.shrine-image-comparison.cma-1935-146"],
  frieze: ["Carved register","The panel divisions follow the report. The repeated reliefs illustrate their scale and spacing.","temple-2.sculpted-panels.asi-ec-1915-16"],
} as const;
export type ObjectNote=keyof typeof objectNotes;
