import { Mesh, Raycaster, Scene, Vector3 } from "three";

// Shared for sight, foreground sound and stepping around one another.
// Use the walker's accelerated architectural meshes. Rebuild on a change
// of date and periodically as streamed geometry finishes mounting.
const ray = Object.assign(new Raycaster(), { firstHitOnly: true });
let previous: Scene | undefined,
  phase = "",
  checked = -1e9;
const walls: Mesh[] = [];
const from = new Vector3(),
  direction = new Vector3();
export function refreshWalls(scene: Scene, key: string, seconds: number) {
  if (scene === previous && key === phase && seconds - checked < 3) return;
  previous = scene;
  phase = key;
  checked = seconds;
  walls.length = 0;
  scene.traverseVisible((o) => {
    if (o instanceof Mesh && (o.geometry as any).boundsTree && o.userData.entityId && !o.userData.people)
      walls.push(o);
  });
}
type Point = { x: number; y: number; z: number };
export function masonryBetween(a: Point, b: Point, h = 0) {
  from.set(a.x, a.y + h, a.z);
  direction.set(b.x, b.y, b.z).sub(from);
  ray.far = direction.length() - 0.045;
  if (ray.far < 0.09) return false;
  ray.near = 0.04;
  ray.set(from, direction.normalize());
  for (const wall of walls) if (wall.visible && ray.intersectObject(wall, false).length) return true;
  return false;
}
