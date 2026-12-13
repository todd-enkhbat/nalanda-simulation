/** Direction of travel in the walker's own horizontal frame. Keep the
 * decision symmetric during a head-on pass. For crossing flow the person
 * already inside the junction has priority, with stable IDs as a tie break. */
export function giveWay(
  a: number,
  b: number,
  forward: number,
  side: number,
  alignment: number,
  moving: boolean,
) {
  if (forward <= 0 || forward > 2.1 || Math.abs(side) > 0.65) return 0;
  if (!moving) return forward < 1.48 && Math.abs(side) < 0.53 ? (side > 0 ? -2 : 2) : 0;
  if (alignment < -0.35) return 1;
  if (alignment > 0.72) return forward < 1.05 && Math.abs(side) < 0.38 ? 3 : 0;
  return forward < 1.45 &&
    (forward > Math.abs(side) + 0.1 || (Math.abs(forward - Math.abs(side)) <= 0.1 && a > b))
    ? 3
    : 0;
}
