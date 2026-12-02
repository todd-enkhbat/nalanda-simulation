import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { PointerLockControls, OrbitControls } from "@react-three/drei";
import { computeBoundsTree, acceleratedRaycast } from "three-mesh-bvh";
import { useStore } from "../store";
import { ME } from "./me";
import { terrain } from "./terrain";
import { buildStructures } from "../generate/structures";

// BVH-accelerated raycasts: the merged building meshes are large, and we cast several rays per frame.
(THREE.BufferGeometry.prototype as any).computeBoundsTree = computeBoundsTree;
THREE.Mesh.prototype.raycast = acceleratedRaycast;

const EYE = 1.6; // eye height above the feet
const STEP = 0.45; // highest ledge you can step onto without jumping
const RADIUS = 0.35; // body radius for wall collision
const GRAVITY = 22;
const JUMP = 5.5;

/** Ground-level start: west of Monastery 1, facing its entrance stair. */
export const START = { pos: new THREE.Vector3(-8, EYE, -41.5), look: new THREE.Vector3(18.1, 2.4, -44.9) };

/** First-person walk (pointer lock + WASD, gravity, solid walls) or top-down plan view. */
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

/** A standing point ~12 m in front of the entrance of the structure nearest (x, z). */
function approach(x: number, z: number) {
  const s = buildStructures().reduce((a, b) => (Math.hypot(a.x - x, a.z - z) < Math.hypot(b.x - x, b.z - z) ? a : b));
  const bb = new THREE.Box3();
  for (const m of s.states.standing) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox!); }
  // entrance side in the structure's own frame: monasteries west (-x), Temples 12–14 east (+x), Temple 3 north (-z)
  let lx = bb.min.x - 12, lz = 0;
  if (/temple-1[234]$/.test(s.id)) lx = bb.max.x + 12;
  if (/temple-3$/.test(s.id)) { lx = 0; lz = bb.min.z - 12; }
  const r = (s.rot * Math.PI) / 180;
  return { x: s.x + lx * Math.cos(r) + lz * Math.sin(r), z: s.z - lx * Math.sin(r) + lz * Math.cos(r) };
}

/** Every building mesh currently in the scene (they swap with the year), with a BVH built on first use. */
function colliders(scene: THREE.Scene) {
  const out: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.userData.entityId || !m.visible) return;
    const g = m.geometry as any;
    if (!g.boundsTree) g.computeBoundsTree();
    out.push(m);
  });
  return out;
}

function Walker() {
  const { camera, scene } = useThree();
  const keys = useRef<Record<string, boolean>>({});
  const setLocked = useStore((s) => s.setLocked);
  const select = useStore((s) => s.select);
  const flying = useStore((s) => s.flying);
  const setFlying = useStore((s) => s.setFlying);
  const ray = useRef(Object.assign(new THREE.Raycaster(), { firstHitOnly: true }));
  const vy = useRef(0);
  const grounded = useRef(false);
  const solids = useRef<THREE.Mesh[]>([]);
  const frame = useRef(0);

  const glr = useThree((st) => st.gl);
  if (import.meta.env.DEV) { (window as any).__camera = camera; (window as any).__gl = glr; } // for scripted checks in development

  const flyTo = useStore((s) => s.flyTo);
  const started = useRef(false);
  useEffect(() => {
    if (flyTo) {
      // stand on the ground in front of the structure's entrance, looking at it
      const a = approach(flyTo.x, flyTo.z);
      setFlying(false);
      vy.current = 0;
      camera.position.set(a.x, terrain(a.x, a.z) + EYE + 1.5, a.z);
      camera.lookAt(flyTo.x, 5, flyTo.z);
    } else if (!started.current || camera.position.y > 50) {
      started.current = true;
      camera.position.copy(START.pos);
      camera.lookAt(START.look);
    }
  }, [camera, flyTo, setFlying]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      keys.current[e.code] = true;
      if (e.code === "KeyE") inspect();
      if (e.code === "KeyF") {
        setFlying(!useStore.getState().flying);
        vy.current = 0;
      }
      if (e.code === "Space" && !useStore.getState().flying && grounded.current) vy.current = JUMP;
      if (e.code === "KeyV") { const v = useStore.getState().view; useStore.setState({ view: v === "first" ? "third" : "first" }); }
      if (e.code === "KeyM") useStore.setState({ map: !useStore.getState().map });
    };
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false);
    const click = () => {
      if (document.pointerLockElement) inspect();
    };
    const inspect = () => {
      const r = ray.current;
      r.firstHitOnly = false;
      r.far = Infinity;
      r.setFromCamera(new THREE.Vector2(0, 0), camera);
      if (useStore.getState().view === "third") r.ray.origin.copy(ME.eye); // aim from the avatar's eyes, not the trailing camera
      const hits = r.intersectObjects(scene.children, true);
      const fol = hits.find((h) => h.object.userData.folio && h.distance < 12);
      if (fol && (!hits[0] || fol.distance <= hits[0].distance + 0.01)) {
        r.firstHitOnly = true;
        const id = fol.object.userData.folio as string, st = useStore.getState();
        const found = st.found.includes(id) ? st.found : [...st.found, id];
        localStorage.setItem("nalanda.found", JSON.stringify(found));
        useStore.setState({ folio: id, found, artifact: null, person: null });
        select(null);
        return;
      }
      const art = hits.find((h) => h.object.userData.artifact && h.distance < 12);
      if (art && (!hits[0] || art.distance <= hits[0].distance + 0.01)) {
        r.firstHitOnly = true;
        useStore.setState({ artifact: art.object.userData.artifact, person: null });
        select(null);
        return;
      }
      const ph = hits.find((h) => h.object.userData.people && (h.instanceId !== undefined || h.object.userData.agent !== undefined) && h.distance < 60);
      const hit = hits.find((h) => {
        let o: THREE.Object3D | null = h.object;
        while (o && !o.userData.entityId) o = o.parent;
        return !!o;
      });
      if (ph && (!hit || ph.distance < hit.distance)) {
        r.firstHitOnly = true;
        useStore.getState().setPerson(ph.object.userData.agent ?? ph.instanceId!);
        select(null);
        return;
      }
      r.firstHitOnly = true;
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
  }, [camera, scene, select, setFlying]);

  const tmp = useRef({ fwd: new THREE.Vector3(), right: new THREE.Vector3(), move: new THREE.Vector3(), o: new THREE.Vector3(), d: new THREE.Vector3() });

  /** Highest surface under (x, z) that is no higher than `maxY`; 0 if none (the open ground). */
  const groundAt = (x: number, z: number, maxY: number) => {
    const r = ray.current;
    r.set(tmp.current.o.set(x, maxY, z), tmp.current.d.set(0, -1, 0));
    r.far = maxY + 3;
    const h = r.intersectObjects(solids.current, false)[0];
    return Math.max(terrain(x, z), h ? h.point.y : -Infinity);
  };

  /** Slide the horizontal move along any wall it would push into (rays at knee, waist and eye height). */
  const collide = (feet: THREE.Vector3, move: THREE.Vector3) => {
    const r = ray.current;
    for (let pass = 0; pass < 2; pass++) {
      const len = move.length();
      if (len < 1e-6) return;
      const dir = tmp.current.d.copy(move).divideScalar(len);
      let blocked: THREE.Intersection | undefined;
      for (const hgt of [STEP + 0.1, 1.2, EYE]) {
        r.set(tmp.current.o.set(feet.x, feet.y + hgt, feet.z), dir);
        r.far = len + RADIUS;
        const h = r.intersectObjects(solids.current, false)[0];
        if (h && h.face && (!blocked || h.distance < blocked.distance)) blocked = h;
      }
      if (!blocked) return;
      const n = blocked.face!.normal.clone().transformDirection(blocked.object.matrixWorld);
      n.y = 0;
      if (n.lengthSq() < 1e-6) return;
      n.normalize();
      const into = move.dot(n);
      if (into < 0) move.addScaledVector(n, -into); // keep only the sliding component
      const gap = blocked.distance - RADIUS;
      if (gap < 0) move.addScaledVector(n, -gap * 0.5); // push back out if already too close
    }
  };

  if (import.meta.env.DEV) (window as any).__walk = { groundAt, solids, scene };

  // the body: in first person the camera is the eye; in third person the camera trails behind and above it
  const eye = useRef(camera.position.clone());
  const lastCam = useRef(camera.position.clone());
  const camDist = useRef(3.6);
  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const third = useStore.getState().view === "third" && !flying;
    // anything that moved the camera from outside (Go there, scripts) moves the body too
    if (camera.position.distanceToSquared(lastCam.current) > 1e-6) eye.current.copy(camera.position);
    camera.position.copy(eye.current);
    if (frame.current++ % 20 === 0) solids.current = colliders(scene);
    const k = keys.current;
    const { fwd, right, move } = tmp.current;
    const speed = (k.ShiftLeft || k.ShiftRight ? (flying ? 30 : 9) : flying ? 8 : 4.2) * dt;
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    right.crossVectors(fwd, camera.up).normalize();
    move.set(0, 0, 0);
    if (k.KeyW || k.ArrowUp) move.add(fwd);
    if (k.KeyS || k.ArrowDown) move.sub(fwd);
    if (k.KeyD || k.ArrowRight) move.add(right);
    if (k.KeyA || k.ArrowLeft) move.sub(right);
    if (move.lengthSq()) move.normalize().multiplyScalar(speed);

    if (flying) {
      // fly where you look (W/S follow the view's pitch), Space up, C / Q / Ctrl down; never below the ground
      const look = camera.getWorldDirection(tmp.current.d);
      move.set(0, 0, 0);
      if (k.KeyW || k.ArrowUp) move.add(look);
      if (k.KeyS || k.ArrowDown) move.sub(look);
      if (k.KeyD || k.ArrowRight) move.add(right);
      if (k.KeyA || k.ArrowLeft) move.sub(right);
      if (move.lengthSq()) move.normalize().multiplyScalar(speed);
      camera.position.add(move);
      if (k.Space) camera.position.y += speed;
      if (k.KeyC || k.KeyQ || k.ControlLeft || k.ControlRight) camera.position.y -= speed;
      camera.position.y = Math.max(groundAt(camera.position.x, camera.position.z, camera.position.y + 0.5) + EYE * 0.6, camera.position.y);
      eye.current.copy(camera.position); lastCam.current.copy(camera.position);
      ME.eye.copy(camera.position);
      return;
    }

    const feet = camera.position.clone();
    feet.y -= EYE;
    collide(feet, move);
    feet.add(move);
    // gravity, landing, and stepping onto stairs/ledges up to STEP high
    const ground = groundAt(feet.x, feet.z, feet.y + STEP);
    vy.current -= GRAVITY * dt;
    feet.y += vy.current * dt;
    if (feet.y <= ground) {
      feet.y = ground;
      vy.current = 0;
      grounded.current = true;
    } else grounded.current = feet.y - ground < 0.05;
    eye.current.set(feet.x, feet.y + EYE, feet.z);
    ME.eye.copy(eye.current);
    ME.speed = move.length() / Math.max(dt, 1e-3);
    if (move.lengthSq() > 1e-8) ME.heading = Math.atan2(move.x, move.z);
    camera.position.copy(eye.current);
    if (third) {
      // over the shoulder: back along the view and a little up, pulled in if a wall is in the way
      const back = tmp.current.d.copy(camera.getWorldDirection(tmp.current.fwd)).multiplyScalar(-1);
      const from = tmp.current.o.copy(eye.current).add(right.clone().multiplyScalar(0.45)).add(new THREE.Vector3(0, 0.35, 0));
      const r = ray.current;
      r.set(from, back);
      r.far = 4;
      const h = r.intersectObjects(solids.current, false)[0];
      const want = h ? Math.max(0.6, h.distance - 0.3) : 3.6;
      camDist.current += (want - camDist.current) * Math.min(1, dt * (want < camDist.current ? 20 : 4));
      camera.position.copy(from).addScaledVector(back, camDist.current);
    }
    lastCam.current.copy(camera.position);
  });

  return <PointerLockControls selector="#walk" onLock={() => setLocked(true)} onUnlock={() => setLocked(false)} />;
}
