export const mangoGroveClaim = "claim:nalanda-site.landscape.beal-1911-life";
export const mangoFormClaim = "claim:nalanda-site.mango-form.kew-powo-mangifera-indica";
export interface TreePosition { x: number; z: number }

export function inspectedMango(
  metadata: { plantClaim?: string; plantSpots?: TreePosition[] },
  instanceId: number | undefined,
  distance: number,
): TreePosition | undefined {
  if (metadata.plantClaim !== mangoGroveClaim || instanceId === undefined || distance > 25) return;
  return metadata.plantSpots?.[instanceId];
}
