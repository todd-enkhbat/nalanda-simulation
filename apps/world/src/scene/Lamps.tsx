import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { buildStructures, stateAt } from "../generate/structures";
import { useStore } from "../store";

/**
 * Small earthenware oil lamps beside the cell doors and before the shrine images, lit through the first and last
 * night watches (meditation, chanting before the image: Yijing). Lamp type by analogy with excavated terracotta lamps.
 */
export function Lamps() {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const hour = useStore((s) => s.hour);
  const lit = (hour > 18.2 && hour < 21.6) || (hour > 4.1 && hour < 6.2);
  const pts = useMemo(() => {
    const out: THREE.Vector3[] = [];
    for (const s of buildStructures()) {
      const st = stateAt(s, year, dating).state;
      if (!s.plan || st !== "standing") continue;
      const r = (s.rot * Math.PI) / 180, c = Math.cos(r), sn = Math.sin(r);
      const w = (lx: number, lz: number, y: number) => new THREE.Vector3(s.x + lx * c + lz * sn, y, s.z - lx * sn + lz * c);
      for (const d of s.plan.doors) {
        // in the jamb niche beside the door (L-shaped jamb niches are attested in 1A)
        out.push(w(d.x - d.nx * 0.15 + d.nz * 0.85, d.z - d.nz * 0.15 - d.nx * 0.85, s.plan.L0 + 0.025)); // on the floor beside the door
      }
      out.push(w(s.plan.shrineX + 1.0, -0.9, s.plan.L0 + 0.925), w(s.plan.shrineX + 1.0, 0.9, s.plan.L0 + 0.925)); // on the pedestal
    }
    return out;
  }, [year, dating]);
  const flame = useRef<THREE.InstancedMesh>(null!), bowl = useRef<THREE.InstancedMesh>(null!), halo = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    pts.forEach((p, i) => {
      bowl.current.setMatrixAt(i, m.makeTranslation(p.x, p.y, p.z));
      flame.current.setMatrixAt(i, m.makeTranslation(p.x, p.y + 0.07, p.z));
      halo.current.setMatrixAt(i, m.makeTranslation(p.x, p.y + 0.1, p.z));
    });
    bowl.current.instanceMatrix.needsUpdate = flame.current.instanceMatrix.needsUpdate = halo.current.instanceMatrix.needsUpdate = true;
  }, [pts]);
  // real light from the lamps nearest the viewer (a handful of point lights that follow the camera)
  const camera = useThree((st) => st.camera);
  const lights = useRef<THREE.PointLight[]>([]);
  const last = useRef(0);
  const flameMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(16, 8, 2.2), toneMapped: false }), []);
  useFrame(({ clock }) => {
    const f = 0.85 + 0.15 * Math.sin(clock.elapsedTime * 13) * Math.sin(clock.elapsedTime * 7.3);
    flameMat.color.setRGB(16 * f, 8 * f, 2.2 * f);
    haloMat.uniforms.uF.value = f;
    if (clock.elapsedTime - last.current > 0.5) {
      last.current = clock.elapsedTime;
      const near = [...pts].sort((a, b) => a.distanceToSquared(camera.position) - b.distanceToSquared(camera.position)).slice(0, lights.current.length);
      near.forEach((p, i) => lights.current[i]?.position.set(p.x, p.y + 0.25, p.z));
    }
    for (const l of lights.current) if (l) l.intensity = lit ? 3.4 * f : 0;
  });
  return (
    <>
      <instancedMesh ref={bowl} args={[BOWL, BOWL_MAT, Math.max(1, pts.length)]} />
      <instancedMesh ref={flame} args={[FLAME, flameMat, Math.max(1, pts.length)]} visible={lit} />
      {Array.from({ length: 12 }, (_, i) => (
        <pointLight key={i} ref={(l) => { if (l) lights.current[i] = l; }} color="#ffa04a" distance={11} decay={1.5} intensity={0} />
      ))}
      <instancedMesh ref={halo} args={[HALO, haloMat, Math.max(1, pts.length)]} visible={lit} renderOrder={8} />
    </>
  );
}
const BOWL = new THREE.CylinderGeometry(0.07, 0.04, 0.05, 8);
const BOWL_MAT = new THREE.MeshStandardMaterial({ color: "#7a4a2c", roughness: 0.9 });
const FLAME = new THREE.ConeGeometry(0.025, 0.09, 6).translate(0, 0.02, 0);
/** A soft camera-facing glow round each flame (a quad billboarded in the vertex shader, radial falloff). */
const HALO = new THREE.PlaneGeometry(1.1, 1.1);
const haloMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  uniforms: { uF: { value: 1 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main(){
      vUv = uv;
      vec4 c = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      c.xy += position.xy;
      gl_Position = projectionMatrix * c;
    }`,
  fragmentShader: /* glsl */ `
    uniform float uF; varying vec2 vUv;
    void main(){
      float d = length(vUv - 0.5) * 2.0;
      float g = exp(-d * d * 7.0) * 0.9 + exp(-d * 3.5) * 0.25;
      gl_FragColor = vec4(vec3(1.6, 0.85, 0.32) * g * uF, g);
    }`,
});
