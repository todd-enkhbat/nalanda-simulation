import * as THREE from "three";

/** Four corners around a rectangle in x/z, followed by their four upper corners. */
export function hexa(corners: [number, number, number][]) {
  // Viewed from +Y, the supplied lower ring (-x,-z) → (+x,-z) → (+x,+z) is clockwise.
  // The front faces must point out of the solid for both the renderer and the walking BVH.
  const faces = [[0,1,2,3], [7,6,5,4], [4,5,1,0], [5,6,2,1], [6,7,3,2], [7,4,0,3]];
  const vertices: number[] = [];
  for (const [a,b,c,d] of faces) for (const i of [a,b,c,a,c,d]) vertices.push(...corners[i]);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function frustum(w: number, d: number, h: number, batter: number, x = 0, y = 0, z = 0) {
  const a = w / 2, b = d / 2, ta = a - batter, tb = b - batter;
  return hexa([
    [x-a,y,z-b], [x+a,y,z-b], [x+a,y,z+b], [x-a,y,z+b],
    [x-ta,y+h,z-tb], [x+ta,y+h,z-tb], [x+ta,y+h,z+tb], [x-ta,y+h,z+tb],
  ]);
}

/** Reconstructed masonry shell. Its two feet span the complete thickness of each supporting wall. */
export function barrelVault(radius: number, wall: number, depth: number) {
  const ring = new THREE.Shape();
  ring.absarc(0, 0, radius, 0, Math.PI, false);
  ring.lineTo(-radius + wall, 0);
  ring.absarc(0, 0, radius - wall, Math.PI, 0, true);
  ring.closePath();
  return new THREE.ExtrudeGeometry(ring, {depth, bevelEnabled:false, curveSegments:16});
}

/** Rear infill over the chamber's back wall. The arch remains open to the court. */
export function vaultBack(radius: number, depth: number) {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, radius, 0, Math.PI, false);
  shape.closePath();
  return new THREE.ExtrudeGeometry(shape, {depth, bevelEnabled: false, curveSegments: 16});
}

export const chamberCentres = [-6, -1];
export const chamberRadius = 2.2;
export const chaitya = { x: 2, z: 0, width: 10, depth: 10, height: 1.6 };
export const hearthSize = { width: 4, depth: 0.9, height: 0.45 };
export const potOffsets = [-1.3, 0, 1.3];
const collarHeight = 0.05;

/** Interpretive long flue and pot rests, modeled by analogy with the excavated court hearths. */
export function hearthLid() {
  const a = hearthSize.width / 2, b = hearthSize.depth / 2;
  const shape = new THREE.Shape();
  shape.moveTo(-a, -b); shape.lineTo(a, -b); shape.lineTo(a, b); shape.lineTo(-a, b); shape.closePath();
  for (const dx of potOffsets) {
    const hole = new THREE.Path();
    hole.absarc(dx, 0, 0.075, 0, Math.PI * 2, true);
    shape.holes.push(hole);
  }
  return new THREE.ExtrudeGeometry(shape, {depth:0.12, bevelEnabled:false, curveSegments:12}).rotateX(-Math.PI / 2);
}

export function potRest() {
  const profile = [[0.075,0],[0.245,0],[0.22,collarHeight],[0.075,collarHeight],[0.075,0]];
  return new THREE.LatheGeometry(profile.map(([r,y]) => new THREE.Vector2(r,y)), 20);
}

export function hearthAnchors(court: { x: number; z: number }, count: number, courtFloor: number, southOfChaitya: boolean) {
  return Array.from({length: Math.min(count, 4)}, (_, i) => ({
    x: southOfChaitya ? chaitya.x : court.x * 0.35,
    // ASI 1925–26, p. 26 places the row south of the central chaitya. Clearances are modeled.
    z: southOfChaitya ? chaitya.z + chaitya.depth / 2 + 1.8 + i * 2.2 : -3 + i * 2.2,
    top: courtFloor + hearthSize.height + (southOfChaitya ? collarHeight : 0),
  }));
}

/** A flat firing surface and an open, thick rim. Local y=0 is the pot's bearing face. */
export function cookingPot() {
  const profile = [[0,0], [0.105,0], [0.12,0.02], [0.22,0.075], [0.28,0.16], [0.295,0.25],
    [0.28,0.32], [0.27,0.34], [0.28,0.352], [0.25,0.352], [0.245,0.326], [0.262,0.25],
    [0.25,0.17], [0.19,0.098], [0.105,0.045], [0,0.045]];
  return new THREE.LatheGeometry(profile.map(([radius,y]) => new THREE.Vector2(radius,y)), 22);
}

/** Working timber section. From above: floor slab, transverse joists, longitudinal beam, post capital. */
export function galleryBearing(level: number, isRoof: boolean) {
  const slab = 0.3, joist = 0.24, beam = 0.22;
  const slabBottom = isRoof ? level : level - slab;
  return { slabBottom, slabTop: slabBottom + slab, slab, joist, beam,
    joistBottom: slabBottom - joist, beamBottom: slabBottom - joist - beam };
}
