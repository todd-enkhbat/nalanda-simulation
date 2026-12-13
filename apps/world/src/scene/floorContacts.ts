import * as THREE from "three";

/** One soft patch under the body plus two contacts which follow the soles.
 * Use the simulated floor and fade each contact as that foot leaves it. */
export function floorContacts(capacity: number) {
  const material = new THREE.MeshBasicMaterial({
    color: 0x1c100a, depthWrite: false, transparent: true, opacity: 0.58,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  material.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 patchUV;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\npatchUV=vec3(uv*2.-1.,instanceMatrix[1].y);");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 patchUV;")
      .replace("#include <color_fragment>", "#include <color_fragment>\ndiffuseColor.a*=patchUV.z*pow(max(0.,1.-dot(patchUV.xy,patchUV.xy)),3.);");
  };
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const mesh = new THREE.InstancedMesh(plane, material, capacity * 3);
  mesh.raycast = () => {};
  mesh.count = 0;
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const matrix = new THREE.Matrix4(), scale = new THREE.Vector3();
  const point = new THREE.Vector3(), ankle = new THREE.Vector3();
  function add(x: number, y: number, z: number, yaw: number, width: number, length: number, strength: number) {
    // The plane is flat on Y, so that column can carry the opacity.
    matrix.makeRotationY(yaw).scale(scale.set(width, strength, length)).setPosition(x, y + 0.009, z);
    mesh.setMatrixAt(mesh.count++, matrix);
  }
  return {
    mesh,
    dispose() { mesh.dispose(); plane.dispose(); material.dispose(); },
    shade(root: THREE.Object3D, feet: [THREE.Bone, THREE.Bone][], floor: number, sitting: boolean) {
      const { x, z } = root.position;
      const size = root.scale.y;
      add(x, floor, z, root.rotation.y, (sitting ? 1.39 : 1.02)*size, 1.36*size, sitting ? 0.98 : 0.52);
      if (sitting) return;
      for (const [heel, ball] of feet) {
        heel.getWorldPosition(ankle);
        ball.getWorldPosition(point);
        const gap = Math.min(ankle.y - 0.073 * size, point.y) - floor;
        if (gap > 0.14) continue;
        const yaw = Math.atan2(point.x - ankle.x, point.z - ankle.z);
        point.lerp(ankle, 0.46);
        add(point.x, floor, point.z, yaw, 0.32*size, 0.59*size, 1 - THREE.MathUtils.smoothstep(gap, 0, 0.14));
      }
    },
  };
}
