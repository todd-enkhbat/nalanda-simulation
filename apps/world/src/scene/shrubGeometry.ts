import * as THREE from "three";

type Colour = [number, number, number];
const up = new THREE.Vector3(0, 1, 0);

/** A rooted clump of branching shoots. Each leaf attaches to a node; flower sprays grow at shoot tips. */
export function shrubGeometry(seed: number, leaf: Colour, blossom: Colour | null, budCount = 15) {
  let state = seed;
  const random = () => ((state = (state * 1664525 + 1013904223) >>> 0) / 4294967296);
  const positions: number[] = [], colours: number[] = [], indices: number[] = [];
  const bark: Colour = [0.085, 0.068, 0.035];
  function vertex(p: THREE.Vector3, tint: Colour, light = 1) {
    positions.push(p.x, p.y, p.z);
    colours.push(tint[0] * light, tint[1] * light, tint[2] * light);
    return positions.length / 3 - 1;
  }
  function stem(a: THREE.Vector3, b: THREE.Vector3, thickness: number) {
    const axis = b.clone().sub(a).normalize();
    const side = new THREE.Vector3(0, 0, 1).cross(axis).normalize();
    const tangent = axis.clone().cross(side);
    const base = positions.length / 3;
    for (let end = 0; end < 2; end++) for (let k = 0; k < 4; k++) {
      const angle = Math.PI * k / 2, radius = thickness * (end ? 0.54 : 1);
      vertex((end ? b : a).clone().addScaledVector(side, Math.cos(angle) * radius)
        .addScaledVector(tangent, Math.sin(angle) * radius), bark, 0.7 + end * 0.3);
    }
    for (let k = 0; k < 4; k++) {
      const next = (k + 1) % 4;
      indices.push(base+k, base+next, base+4+next, base+k, base+4+next, base+4+k);
    }
  }
  function blade(at: THREE.Vector3, azimuth: number, length: number, relativeWidth: number) {
    const dir = new THREE.Vector3(Math.cos(azimuth), 0.02 + random() * 0.5, Math.sin(azimuth)).normalize();
    const across = dir.clone().cross(up).normalize();
    const mid = at.clone().addScaledVector(dir, length * 0.46);
    const tip = at.clone().addScaledVector(dir, length); tip.y -= length * 0.14;
    const width = length * relativeWidth;
    const tone = (0.58 + random() * 0.36) * (0.75 + at.y * 0.3);
    const start = vertex(at,leaf,tone * 0.83);
    const left = vertex(mid.clone().addScaledVector(across,width),leaf,tone);
    const rib = vertex(mid.clone().addScaledVector(up,width * 0.4),leaf,tone * 1.08);
    const right = vertex(mid.clone().addScaledVector(across,-width),leaf,tone * 0.9);
    const end = vertex(tip,leaf,tone * 1.04);
    indices.push(start,rib,left, left,rib,end, start,right,rib, rib,right,end);
  }
  function spray(at: THREE.Vector3, tint: Colour, count: number) {
    for (let i = 0; i < count; i++) {
      const az = i * 2.4 + random(), spread = 0.012 + random() * 0.027;
      const centre = at.clone().add(new THREE.Vector3(Math.cos(az)*spread, 0.012 + random()*0.024, Math.sin(az)*spread));
      stem(at, centre, 0.0023);
      const c = vertex(centre, [0.36, 0.25, 0.09]);
      const radius = 0.010 + random()*0.012;
      for (let petal = 0; petal < 5; petal++) {
        const angle = az + petal * Math.PI * 2 / 5;
        const dir = new THREE.Vector3(Math.cos(angle), 0.26, Math.sin(angle));
        const middle = centre.clone().addScaledVector(dir, radius*0.63);
        const side = new THREE.Vector3(-dir.z, 0, dir.x).multiplyScalar(radius * 0.34);
        const a = vertex(middle.clone().add(side),tint,0.91), b = vertex(centre.clone().addScaledVector(dir,radius),tint);
        const d = vertex(middle.clone().sub(side),tint,0.83);
        indices.push(c,a,b, c,b,d);
      }
    }
  }
  const broad = seed === 7 || seed === 31;
  const shoots = broad ? 5 : 6;
  for (let i = 0; i < shoots; i++) {
    const az = i * 2.39996 + random() * 0.5;
    const direction = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
    const root = direction.clone().multiplyScalar(0.035 + random() * 0.035);
    root.y = -0.02;
    const height = 0.38 + random()*0.4, reach = 0.18 + random()*0.22;
    const knee = root.clone().addScaledVector(direction, reach*0.45); knee.y = height*0.4;
    const top = root.clone().addScaledVector(direction,reach); top.y = height;
    stem(root,knee,0.015); stem(knee,top,0.010);
    for (let node = 0; node < 4; node++) {
      const at = knee.clone().lerp(top,(node+0.3)/4.2), azimuth = az + node*2.13;
      for (const side of [-1,1]) blade(at,azimuth + side*1.15, 0.087 + random()*0.058, broad ? 0.29 : 0.17);
    }
    for (const side of [-1,1]) {
      const origin = knee.clone().lerp(top,0.18 + random()*0.25);
      const angle = az + side*(0.78 + random()*0.54);
      const tip = origin.clone().add(new THREE.Vector3(Math.cos(angle)*0.19, 0.12 + random()*0.09, Math.sin(angle)*0.19));
      stem(origin,tip,0.007);
      for (let j = 0; j < 2; j++) {
        const node = origin.clone().lerp(tip,(j+0.4)/2.2);
        for (const d of [-1,1]) blade(node,angle+d*0.96+j*0.52,0.074+random()*0.065,broad ? 0.27 : 0.16);
      }
    }
    if (blossom && i % 2 === 0) spray(top, blossom, Math.max(1,Math.round(budCount/5)));
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute("color", new THREE.Float32BufferAttribute(colours,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  geometry.computeBoundingSphere();
  let radius = 0;
  for (let i = 0; i < positions.length; i+=3) radius = Math.max(radius, Math.hypot(positions[i],positions[i+2]));
  // The wind shader bends upper shoots by at most 0.11 m at unit height.
  geometry.userData.reach = radius + 0.11;
  return geometry;
}
