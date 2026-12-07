import {
  Suspense,
  useLayoutEffect,
  useRef,
  type MutableRefObject,
} from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildArchive, disposeArchive } from "./buildRoom";
import { canWalk, desks, stations, type Work } from "./roomPlan";
import { Readers } from "./Readers";
import { Safe } from "../scene/Safe";

export interface RoomControls {
  keys: Set<string>;
  step: string | null;
  go: Work | null;
  blocked: boolean;
}
export function LibraryScene({
  input,
  onInspect,
  onNear,
  onReady,
}: {
  input: MutableRefObject<RoomControls>;
  onInspect: (w: Work) => void;
  onNear: (w: Work | null) => void;
  onReady: (state: "ready" | "partial") => void;
}) {
  const { camera, scene, gl } = useThree();
  const current = useRef<Work | null>(null),
    hooks = useRef({ onInspect, onNear });
  hooks.current = { onInspect, onNear };
  useLayoutEffect(() => {
    let alive = true,
      missing = false;
    const loader = new THREE.LoadingManager(() => {
      if (alive) onReady(missing ? "partial" : "ready");
    });
    loader.onError = () => {
      missing = true;
    };
    const { room, pickable } = buildArchive(loader);
    scene.add(room);
    camera.rotation.order = "YXZ";
    const narrow = gl.domElement.clientWidth < 560;
    camera.position.set(narrow ? 0.05 : 1.29, 1.54, 5.38);
    camera.lookAt(narrow ? -1.45 : -0.22, narrow ? 1.17 : 1.29, -4.15);
    const canvas = gl.domElement,
      ray = new THREE.Raycaster();
    let drag: { id: number; x: number; y: number; total: number } | null = null;
    const down = (e: PointerEvent) => {
      if (input.current.blocked || e.button !== 0) return;
      canvas.focus({ preventScroll: true });
      canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, total: 0 };
    };
    const move = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x,
        dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.total += Math.abs(dx) + Math.abs(dy);
      camera.rotation.y -= dx * 0.0038;
      camera.rotation.x = THREE.MathUtils.clamp(
        camera.rotation.x - dy * 0.0038,
        -1.15,
        1.2,
      );
    };
    const up = (e: PointerEvent) => {
      if (!drag || drag.id !== e.pointerId) return;
      const tap = drag.total < 6;
      drag = null;
      if (!tap || input.current.blocked) return;
      const rect = canvas.getBoundingClientRect();
      ray.setFromCamera(
        new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          1 - ((e.clientY - rect.top) / rect.height) * 2,
        ),
        camera,
      );
      const hit = ray.intersectObjects(pickable, false)[0];
      if (hit && hit.distance < 3.9)
        hooks.current.onInspect(hit.object.userData.work);
    };
    const cancel = () => {
      drag = null;
      input.current.keys.clear();
    };
    canvas.tabIndex = 0;
    canvas.setAttribute(
      "aria-label",
      "Walk through the manuscript room. W and S move, A and D sidestep, and arrows turn or look up and down.",
    );
    canvas.addEventListener("pointerdown", down);
    canvas.addEventListener("pointermove", move);
    canvas.addEventListener("pointerup", up);
    canvas.addEventListener("pointercancel", cancel);
    window.addEventListener("blur", cancel);
    return () => {
      alive = false;
      canvas.removeEventListener("pointerdown", down);
      canvas.removeEventListener("pointermove", move);
      canvas.removeEventListener("pointerup", up);
      canvas.removeEventListener("pointercancel", cancel);
      window.removeEventListener("blur", cancel);
      scene.remove(room);
      disposeArchive(room);
    };
  }, [camera, scene, gl, input, onReady]);
  useFrame((_, elapsed) => {
    const controls = input.current,
      dt = Math.min(0.065, elapsed);
    if (controls.go) {
      const t = desks[controls.go];
      camera.position.set(t.x + 0.08, 1.54, t.z + 1.67);
      camera.lookAt(t.x, 0.65, t.z);
      controls.go = null;
    }
    if (controls.blocked) return;
    const keys = controls.keys,
      step = controls.step;
    controls.step = null;
    const active = (k: string) => keys.has(k) || step === k;
    const forward = Number(active("KeyW")) - Number(active("KeyS")),
      side = Number(active("KeyD")) - Number(active("KeyA"));
    camera.rotation.y +=
      (Number(keys.has("ArrowLeft")) - Number(keys.has("ArrowRight"))) *
      1.65 *
      dt;
    camera.rotation.x = THREE.MathUtils.clamp(
      camera.rotation.x +
        (Number(keys.has("ArrowUp")) - Number(keys.has("ArrowDown"))) * dt,
      -1.15,
      1.2,
    );
    const a = camera.rotation.y,
      s =
        (step?.length ? 0.19 : 2.2 * dt) /
        Math.max(1, Math.hypot(forward, side));
    const x =
      camera.position.x + s * (side * Math.cos(a) - forward * Math.sin(a));
    if (canWalk(x, camera.position.z)) camera.position.x = x;
    const z =
      camera.position.z + s * (-forward * Math.cos(a) - side * Math.sin(a));
    if (canWalk(camera.position.x, z)) camera.position.z = z;
    const near =
      stations.find(
        (t) =>
          Math.hypot(camera.position.x - t.x, camera.position.z - t.z) < 2.5,
      )?.work ?? null;
    if (near !== current.current) {
      current.current = near;
      hooks.current.onNear(near);
    }
  });
  return (
    <>
      <color attach="background" args={["#d4dcc0"]} />
      <Safe name="library-readers">
        <Suspense fallback={null}>
          <Readers inspect={onInspect} />
        </Suspense>
      </Safe>
      <hemisphereLight args={["#fff0cf", "#d5aa86", 1.85]} />
      <directionalLight
        color="#ffe4b3"
        intensity={4.15}
        position={[13, 7, -3.8]}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-left={-22}
        shadow-camera-right={22}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
        shadow-camera-far={44}
        shadow-normalBias={0.019}
        shadow-bias={-0.0002}
      />
      <pointLight
        position={[2.6, 2.6, -1.5]}
        color="#fff0cf"
        intensity={18}
        distance={13}
      />
      <pointLight
        position={[2.8, 2.9, -13.5]}
        color="#ffdda1"
        intensity={25}
        distance={13}
      />
      <pointLight
        position={[-2.1, 2.4, 4]}
        color="#ffe1bb"
        intensity={13}
        distance={11}
      />
    </>
  );
}
