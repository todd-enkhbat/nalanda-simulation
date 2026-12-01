import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { PointerLockControls, OrbitControls } from "@react-three/drei";
import { useStore } from "../store";

const EYE = 1.6;

/** First-person walk (pointer lock + WASD) or top-down plan view. */
export function Player() {
  const mode = useStore((s) => s.mode);
  return mode === "plan" ? <PlanCamera /> : <Walker />;
}

function PlanCamera() {
  const camera = useThree((s) => s.camera);
  useEffect(() => {
    camera.position.set(40, 700, -250);
    camera.lookAt(40, 0, -260);
  }, [camera]);
  return <OrbitControls target={[40, 0, -260]} maxPolarAngle={Math.PI / 2.2} />;
}

function Walker() {
  const { camera, scene } = useThree();
  const keys = useRef<Record<string, boolean>>({});
  const setLocked = useStore((s) => s.setLocked);
  const select = useStore((s) => s.select);
  const ray = useRef(new THREE.Raycaster());

  const flyTo = useStore((s) => s.flyTo);
  const started = useRef(false);
  useEffect(() => {
    if (flyTo) {
      // stand on the passage side, slightly raised, looking at the structure
      camera.position.set(flyTo.x - 70, 22, flyTo.z + 45);
      camera.lookAt(flyTo.x, 4, flyTo.z);
    } else if (!started.current || camera.position.y > 50) {
      started.current = true;
      // establishing view from above the south-west corner, looking up the monastery row (press C to descend)
      camera.position.set(-70, 28, 30);
      camera.lookAt(40, 0, -220);
    }
  }, [camera, flyTo]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
      if (e.code === "KeyE") inspect();
    };
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false);
    const click = () => {
      if (document.pointerLockElement) inspect();
    };
    const inspect = () => {
      ray.current.setFromCamera(new THREE.Vector2(0, 0), camera);
      const hit = ray.current.intersectObjects(scene.children, true).find((h) => {
        let o: THREE.Object3D | null = h.object;
        while (o && !o.userData.entityId) o = o.parent;
        return !!o;
      });
      let o: THREE.Object3D | null = hit?.object ?? null;
      while (o && !o.userData.entityId) o = o.parent;
      select(o ? o.userData.entityId : null);
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("mousedown", click);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("mousedown", click);
    };
  }, [camera, scene, select]);

  useFrame((_, dt) => {
    const k = keys.current;
    const speed = (k.ShiftLeft || k.ShiftRight ? 18 : 5) * Math.min(dt, 0.1);
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
    const move = new THREE.Vector3();
    if (k.KeyW || k.ArrowUp) move.add(fwd);
    if (k.KeyS || k.ArrowDown) move.sub(fwd);
    if (k.KeyD || k.ArrowRight) move.add(right);
    if (k.KeyA || k.ArrowLeft) move.sub(right);
    if (move.lengthSq()) camera.position.addScaledVector(move.normalize(), speed);
    if (k.Space) camera.position.y += speed;
    if (k.KeyC) camera.position.y = Math.max(EYE, camera.position.y - speed);
  });

  return (
    <PointerLockControls
      selector="#walk"
      onLock={() => setLocked(true)}
      onUnlock={() => setLocked(false)}
    />
  );
}
