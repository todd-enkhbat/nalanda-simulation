export type Waypoint = [number, number];
export interface WalkingSurface {
  positions: Float32Array;
  indices: Uint32Array;
  start: [number, number, number];
  end: [number, number, number];
}

/** Sample the shoulders and centre of the active bathing track on the rendered terrain. */
export function routeSurface(points: Waypoint[], width: number, height: (x: number, z: number) => number): WalkingSurface {
  const samples: Waypoint[] = [];
  for (let i = 1; i < points.length; i++) {
    const [x, z] = points[i - 1];
    const dx = points[i][0] - x, dz = points[i][1] - z;
    const n = Math.ceil(Math.hypot(dx, dz) / 1.5);
    for (let k = 0; k < n; k++) samples.push([x + dx * k / n, z + dz * k / n]);
  }
  samples.push(points[points.length - 1]);
  const positions: number[] = [], indices: number[] = [];
  for (let i = 0; i < samples.length; i++) {
    const prev = samples[Math.max(0, i - 1)], next = samples[Math.min(samples.length - 1, i + 1)];
    const dx = next[0] - prev[0], dz = next[1] - prev[1], length = Math.hypot(dx, dz) || 1;
    for (const offset of [-width / 2, 0, width / 2]) {
      const x = samples[i][0] - dz / length * offset;
      const z = samples[i][1] + dx / length * offset;
      positions.push(x, height(x, z), z);
    }
    if (i === 0) continue;
    for (let lane = 0; lane < 2; lane++) {
      const a = (i - 1) * 3 + lane;
      indices.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
    }
  }
  const endpoint = ([x, z]: Waypoint): [number, number, number] => [x, height(x, z), z];
  return {
    positions: new Float32Array(positions), indices: new Uint32Array(indices),
    start: endpoint(points[0]), end: endpoint(points[points.length - 1]),
  };
}
