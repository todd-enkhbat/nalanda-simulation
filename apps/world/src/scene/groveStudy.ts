import * as THREE from "three";

type XYZ = [number, number, number];
export const views: { name: string; eye: XYZ; look: XYZ }[] = [
  { name: "Across the field", eye: [-40, 2, 32], look: [0, 4, -4] },
  { name: "Grove boundary", eye: [-15, 1.65, 7], look: [0, 4, -6] },
  { name: "Reverse view", eye: [31, 2.4, -25], look: [0, 4, -4] },
];

export function studyCamera(i: number, aspect: number) {
  const view = views[i];
  const camera = new THREE.PerspectiveCamera(55, aspect, 0.1, 110);
  camera.position.fromArray(view.eye);
  camera.lookAt(...view.look);
  camera.updateMatrixWorld();
  return camera;
}

/** An isolated, original grove envelope in metres, with an editable path and outside field. */
export function studyBlockout() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color("#c9c3b2");
  const land = new THREE.Group(), trees = new THREE.Group();
  land.name = "Editable ground and path"; trees.name = "Authored grove";
  scene.add(land, trees);
  const add = (group: THREE.Group, name: string, geometry: THREE.BufferGeometry, material: THREE.Material, position: XYZ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name; mesh.position.fromArray(position);
    group.add(mesh);
    return mesh;
  };
  const material = (color: string) => new THREE.MeshStandardMaterial({ color, roughness: 1 });
  add(land,"Field",new THREE.BoxGeometry(104,0.3,78),material("#8c876a"),[0,-0.15,0]);
  add(land,"Path · 2.4 m",new THREE.BoxGeometry(86,0.05,2.4),material("#b19b73"),[0,0.013,6]);
  const bark = material("#685240"), leaves = [material("#596443"),material("#687449"),material("#71794c")];
  const trunk = new THREE.CylinderGeometry(0.23,0.36,1,9);
  const crown = new THREE.IcosahedronGeometry(1,1);
  const stems = [[-14,-3,6],[-10,-12,7],[-7,1,5],[0,-6,8],[6,-14,6],[12,-4,7],[15,1,5],[2,1,5],[-2,-18,6],[17,-15,8]];
  stems.forEach(([x,z,h], i) => {
    add(trees,`Trunk ${i + 1}`,trunk,bark,[x,h * 0.37,z]).scale.y = h * 0.74;
    for(let k = 0; k < 4; k++) {
      const a = i + k * Math.PI / 2;
      const canopy = add(trees,`Crown ${i + 1}.${k + 1}`,crown,leaves[(i+k)%3],[x + 1.2*Math.cos(a),h*(0.74 + k*0.037),z + 1.2*Math.sin(a)]);
      canopy.scale.set(h*.38,h*.26,h*.34); canopy.rotation.y = a;
    }
  });
  const ambient = new THREE.HemisphereLight(0xfff2ce,0x78765a,1.9);
  const sun = new THREE.DirectionalLight(0xffe5b4,2.1); sun.position.set(-16,24,8);
  scene.add(ambient,sun);
  return { scene, land, trees };
}
