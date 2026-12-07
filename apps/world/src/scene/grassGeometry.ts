import * as THREE from "three";

/** A small instanced fan of leaf ribbons. The centre line bends outwards and
 * the outer leaves fold over earlier. Heights are scaled by the instance. */
export function grassFan(count: number, seed: number, spread: number) {
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  let state = seed;
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < count; i++) {
    const angle = i * 2.4 + random() * 0.8;
    const dx = Math.cos(angle), dz = Math.sin(angle);
    const outer = i % 3 === 0;
    const reach = spread * (outer ? 0.85 + 0.45 * random() : 0.25 + 0.65 * random());
    const height = outer ? 0.16 + random() * 0.27 : 0.62 + random() * 0.65;
    const width = outer ? 0.009 + random() * 0.005 : 0.006 + random() * 0.008;
    const root = spread * random() * 0.18;
    const faded = random(), start = positions.length / 3;
    const levels = outer ? [0, 0.55, 1] : [0, 0.4, 0.75, 1];
    for (const t of levels) {
      const distance = root + reach * t * t;
      const y = height * (t - (outer ? 0.62 : 0.32) * reach / spread * t ** 3);
      const half = width * (1 - t * t);
      const light = 0.33 + 0.67 * t;
      for (const side of (t === 1 ? [0] : [-1, 1])) {
        positions.push(dx * distance - dz * half * side, y, dz * distance + dx * half * side);
        colors.push(light * (outer ? 1.18 : 0.86 + faded * 0.26), light * (0.86 + faded * 0.08), light * (0.77 + 0.13 * t));
      }
    }
    let row = start;
    for (let j = 0; j < levels.length - 2; j++, row += 2) {
      indices.push(row, row+1, row+2, row+2, row+1, row+3);
    }
    indices.push(row, row+1, row+2);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}
