import { groveCourse, Tank, MorningLight } from "./GroveBank";
import { useEffect, useMemo, useRef, Suspense } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { useStore } from "../store";
import { useVisit } from "../sim/visit";
import { finishArrival, useArrival } from "../sim/arrival";
import { visitTempleCourt } from "../sim/templeArrival";
import { ME } from "./me";
import { makeSlot, disposeSlot, usePeopleModel, wear, MODEL_H } from "./Crowd";
import { Safe } from "./Safe";

const duration = 14;
const { smoothstep, lerp } = THREE.MathUtils;
const skipKeys = new Set([
  "Escape",
  "Enter",
  "Space",
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowUp",
  "ArrowLeft",
  "ArrowRight",
  "ArrowDown",
]);

export function OpeningControls() {
  const ready = useArrival((s) => s.ready);
  useEffect(() => {
    const skip = (e: KeyboardEvent) => {
      if (!skipKeys.has(e.code) || e.altKey || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      leave();
    };
    const change = () => leave();
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    window.addEventListener("keydown", skip, true);
    motion.addEventListener("change", change);
    const timeout = window.setTimeout(change, ready ? 25000 : 18000);
    return () => {
      window.removeEventListener("keydown", skip, true);
      motion.removeEventListener("change", change);
      window.clearTimeout(timeout);
    };
  }, [ready]);
  return (
    <div className="arrival">
      <div className={ready ? "dawn-title" : "dawn-title waiting"} role="status">
        <h1>Walk Nālandā</h1>
        <p>{ready ? "An imagined morning" : "Opening the grove…"}</p>
      </div>
      <button onClick={leave}>
        Skip opening{" "}
        <svg
          aria-hidden="true"
          viewBox="0 0 20 20"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="m6 4 7 6-7 6m10-12v12" />
        </svg>
      </button>
    </div>
  );
}

let handoff: (() => void) | undefined;
function leave() {
  if (!useArrival.getState().playing) return;
  if (handoff) handoff();
  else {
    finishArrival();
    visitTempleCourt();
  }
}

export function Arrival() {
  return (
    <Safe name="arrival">
      <Suspense fallback={null}>
        <Grove />
      </Suspense>
    </Safe>
  );
}

function Grove() {
  const model = usePeopleModel();
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const aspect = useThree((s) => s.size.width / s.size.height);
  const elapsed = useRef(0);
  const course = useMemo(groveCourse, []);
  const pupil = useMemo(() => {
    const s = makeSlot(model, true);
    s.mats.Robe.color.set("#ac4f1e");
    s.mats.Sash.color.set("#cf651f");
    wear(s, 1, new THREE.Color("#855a42"), false, true);
    s.root.scale.setScalar(1.63 / MODEL_H);
    s.root.rotation.y = Math.atan2(course.dir.x, course.dir.z);
    s.root.visible = true;
    return s;
  }, [model, course]);
  const leaf = useMemo(() => {
    const g = new THREE.PlaneGeometry(1, 1, 240, 32);
    const p = g.attributes.position,
      colors = [];
    for (let i = 0; i < p.count; i++) {
      const u = (i % 241) / 240,
        v = Math.floor(i / 241) / 32;
      const angle = u * Math.PI * 2;
      const vein = Math.cos(angle * 15 + v * 0.31);
      const radius = v * (0.237 + 0.006 * Math.sin(angle * 5) + 0.005 * Math.sin(angle * 9));
      const ruffle = 0.008 * Math.cos(6 * angle) + 0.005 * Math.sin(11 * angle) + 0.002 * vein;
      p.setXYZ(i, radius * Math.cos(angle), radius * Math.sin(angle), 0.028 * v + ruffle * v * v);
      const cells = Math.sin(71 * v + 2 * Math.cos(angle * 42) + vein * 6);
      const rib = Math.pow((1 + vein) * 0.5, 17) * 0.115 + 0.007 * cells + 0.009 * Math.cos(angle * 93) * v;
      colors.push(0.043 + rib + 0.096 * v * v, 0.141 + rib + 0.126 * v, 0.052 + rib * 0.58 + 0.021 * v);
    }
    g.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    return g;
  }, []);
  useEffect(() => {
    const old = camera.fov;
    const action = pupil.actions.get("Walk_Formal_Loop")!;
    action.reset().play();
    handoff = () => {
      const eye = course.place(14.8, 0.62, 1.6);
      const target = course.place(23, 0.62, 1.43);
      camera.position.copy(eye);
      camera.lookAt(target);
      ME.eye.copy(eye);
      ME.heading = pupil.root.rotation.y;
      const angles = new THREE.Euler().setFromQuaternion(camera.quaternion, "YXZ");
      const { year, dayOfYear, hour } = useStore.getState();
      useVisit.setState({
        restore: { eye: eye.toArray(), angles: [angles.x, angles.y], year, hour, day: dayOfYear, place: null },
      });
      finishArrival();
    };
    useArrival.setState({ ready: true });
    return () => {
      handoff = undefined;
      camera.fov = old;
      camera.updateProjectionMatrix();
      disposeSlot(pupil, false);
    };
  }, [camera, course, pupil]);
  useFrame((_, dt) => {
    if (!useArrival.getState().playing) return;
    if (!document.hidden) elapsed.current += Math.min(0.16, dt);
    const t = elapsed.current;
    if (t >= duration) {
      leave();
      return;
    }
    const { place, origin, dir } = course;
    const rise = smoothstep(t, 0.3, 4),
      track = smoothstep(t, 1.8, 5.9),
      pass = smoothstep(t, 9.6, 14);
    const distance = t * 1.01;
    const action = pupil.actions.get("Walk_Formal_Loop")!;
    pupil.root.position.copy(place(distance, 0, 0.014));
    pupil.mixer.setTime(distance / 1.25);
    pupil.outfit.update(dt, action);
    const eye = origin.clone().addScaledVector(dir, -0.42 - 1.1 * rise);
    eye.y += 0.16 + 1.96 * rise;
    eye.lerp(place(distance - 4.5, 1.3 - 0.97 * track, 1.25 + 0.22 * track), track);
    eye.y += Math.sin(Math.PI * track) * 0.58 + 0.46 * track * (1 - pass);
    const target = origin.clone().lerp(place(4, 0, 1.22), rise);
    target.lerp(place(distance, 0, 1.07), track);
    eye.lerp(place(distance + 0.66, 0.62 + Math.sin(pass * Math.PI) * 0.74, 1.6), pass);
    target.lerp(place(distance + 8.86, 0.62, 1.43), pass);
    camera.position.copy(eye);
    camera.lookAt(target);
    camera.fov = lerp(lerp(aspect < 1 ? 53 : 35, aspect < 1 ? 54 : 33, track), 70, pass);
    camera.updateProjectionMatrix();
    ME.eye.copy(eye);
  });
  return (
    <>
      <primitive object={pupil.root} />
      <directionalLight color="#ffdec0" intensity={0.48} position={[-5, 4, 1]} />
      <MorningLight course={course} actor={pupil.root} />
      <Tank course={course} leaf={leaf} />
      <group position={course.origin}>
        <mesh geometry={leaf} rotation-x={-Math.PI / 2} receiveShadow>
          <meshStandardMaterial side={THREE.DoubleSide} vertexColors roughness={0.52} />
        </mesh>
        <mesh position-y={-0.119}>
          <cylinderGeometry args={[0.007, 0.009, 0.24, 9]} />
          <meshStandardMaterial color="#62733c" />
        </mesh>
        {[
          [0, 0, 0.024],
          [0.037, 0.019, 0.009],
          [-0.076, 0.031, 0.006],
          [0.034, -0.083, 0.004],
          [0.08, -0.019, 0.003],
          [-0.012, 0.093, 0.004],
          [0.09, 0.032, 0.002],
        ].map(([x, z, r], i) => (
          <mesh key={i} position={[x, r * 0.8 + Math.hypot(x, z) * 0.13, z]} scale={[1, 0.88, 1]}>
            <sphereGeometry args={[r, 28, 16]} />
            <meshPhysicalMaterial
              color="#d2ece4"
              roughness={0.05}
              transmission={0.91}
              thickness={0.035}
              ior={1.33}
              clearcoat={1}
            />
          </mesh>
        ))}
      </group>
    </>
  );
}
