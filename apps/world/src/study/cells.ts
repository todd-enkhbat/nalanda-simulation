import { cellId } from "../sim/rooms";

/** An editorial plan, never an archaeological room assignment. Two lines per
 * building follow the generated door order on each floor. Capital letters move
 * the focal object to the opposite wall. Spaces are only reading guides. */
export const layouts: Record<string, string[]> = {
  "monastery-1": ["mDprSwAC dRhkmPwF RlmAkscW PwbQMrDs", "KqladHmr SpcQfLwa bwSmFkrA dCprmQlF"],
  "monastery-4": ["aCSwmbrD pQlfMRaW LhsCqFm wARkdpS", "rPwQmsFd AhlDqRpW sfCaKql mBDsArm"],
  "monastery-5": ["pBwmlcFa rhDmpCqF wAaLbds cPqHsfR", "hAdRlsQf mCpAbwLk dpRaWfs bcmQlKh"],
  "monastery-6": ["wKmCrsQ hlDsmWa dRlbaQp SckFmWr", "amHbrFw CdlQwrK BahpsDf wSkLmcr"],
  "monastery-7": ["rAmdHlFc skAmwDpL CwbQsRh maPrFDs", "qCaSmlKb mHrDwFpl sBcKqRa psWDlAm"],
  "monastery-8": ["wCcAbrDf mfSdQkWr PlraWcm hFdbAkq", "DrkpWQml hrfCsLdp wmKarFq bpSalMd"],
  "monastery-9": ["dkRaWQhp mcFlbSwa mArlWDpf swKqCbrM", "prQmHKwl wdFrCsDa mLpKcqWr BhMfDask"],
  "monastery-10": ["hRmCdkSp WbcFalmQ dSWrPfHK mlAcBdWs", "lKdsRmWA cfDpQbha MRkWqsfC pkbhALDr"],
  "monastery-11": ["mdWaSKlb rQkfCdpR asMkcbH wPDlAFm", "KpAlqDsm wHfcFmbW CdmPLra bwQskSr"],
  "monastery-12": ["WfmAKdcP lsRbhSFk wpaDcmQ srdAMlH", "hsRlKmQa FrmDcBWp lfsAbmd kSWqcPr"],
  "monastery-1a": ["swQFmPca qHbsKlAr sMwdCFp abRmlDk", "mBlKraqF pQcdRhkw bmFdAcs dLwmWrQ"],
  "monastery-1b": ["kFpdwCa swQkRlm DhafsPr mbqSLcd", "sAlPwhB cDkFbmr whLspQr RkaDmfC"],
};
const arrangements = {
  a: "A single leaf",
  b: "Two bowls",
  c: "A copying desk",
  d: "Stacked bindings",
  f: "Fresh flowers",
  h: "A hanging robe",
  k: "A clay jar",
  l: "A low table",
  m: "An empty mat",
  p: "Two water vessels",
  q: "A quiet corner",
  r: "A rolled mat",
  s: "An open bundle",
  w: "The water bowl",
};
const ranges = Object.keys(layouts);
export function cellDesign(place: string, level: number, index: number) {
  const range = place.replace("place:", "");
  const id = cellId(place, level, index);
  const letter = layouts[range]?.[level]?.replaceAll(" ", "")[index] ?? "m";
  const kind = letter.toLowerCase() as keyof typeof arrangements;
  const palette = ranges.indexOf(range);
  const sequence = level * 37 + index + 1;
  // Moving a wall or changing the date must not re-roll the rest of the campus.
  const angle = 0.16 * Math.sin(sequence * 2.17 + palette * 0.58);
  const inset = 0.1 + 0.12 * (0.5 + 0.5 * Math.cos(sequence * 1.63 + palette));
  return {
    id,
    kind,
    title: arrangements[kind],
    side: letter === kind ? -1 : 1,
    angle,
    inset,
    finish: (palette * 3 + index + level * 5) % 10,
    depth: 1.87 + 0.315 * (1 + Math.sin(sequence * 5 + palette)),
  };
}
