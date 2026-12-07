import * as THREE from "three";

/** An interpretive earth cover for a buried footprint. The contours are unsurveyed. */
export function burialRelief(id: string, radiusX: number, height: number, radiusZ: number) {
  // Keep the same relief when a visitor scrubs away from a year and returns.
  let seed = Array.from(id).reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0), 17);
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const phases = Array.from({ length: 5 }, () => random() * Math.PI * 2);
  const crownX = (random() - 0.5) * 0.45, crownZ = (random() - 0.5) * 0.4;
  const outline = 2.5 + random() * 1.4;
  const tiers = 12, sectors = 40;
  const positions: number[] = [], faces: number[] = [];
  let highest = 0;
  function vertex(r: number, angle: number) {
    const c = Math.cos(angle), s = Math.sin(angle);
    const rim = 1 + 0.075 * Math.sin(3 * angle + phases[0]) + 0.045 * Math.cos(5 * angle + phases[1]);
    const span = rim / (Math.abs(c) ** outline + Math.abs(s) ** outline) ** (1 / outline);
    const x = r * c * span + (1 - r * r) * crownX;
    const z = r * s * span + (1 - r * r) * crownZ;
    // Broad shoulders and uneven lobes in the fill run down to a shallow foot.
    const shoulder = r + r * (1 - r) * 0.4 * Math.sin(2 * angle + phases[2]);
    const crest = 0.87 + 0.16 * Math.sin(4.4 * x + phases[2]) * Math.cos(3.7 * z + phases[3])
      + 0.065 * Math.cos(7 * x - 4 * z + phases[4]) + 0.025 * Math.sin(10 * z + 2 * x + phases[1]);
    const y = (1 - THREE.MathUtils.smoothstep(shoulder, 0.05, 1)) * crest;
    highest = Math.max(highest, y);
    positions.push(x * radiusX, y, z * radiusZ);
  }
  vertex(0, 0);
  for (let ring = 1; ring <= tiers; ring++) {
    const first = 1 + (ring - 1) * sectors;
    for (let i = 0; i < sectors; i++) {
      vertex(ring / tiers, i * Math.PI * 2 / sectors);
      const next = (i + 1) % sectors;
      if (ring === 1) faces.push(0, first + next, first + i);
      else faces.push(first - sectors + i, first - sectors + next, first + i, first - sectors + next, first + next, first + i);
    }
  }
  const skirt = 0.42;
  for (let i = 1; i < positions.length; i += 3) positions[i] = positions[i] / highest * (height + skirt) - skirt;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setIndex(faces);
  geometry.computeVertexNormals();
  return geometry;
}
