import {useJourney} from "../sim/journey";
import { useStudy } from "../study/state";
import { toLocal } from "../generate/placement";
import { useArrival } from "../sim/arrival";
import {objectNotes,type ObjectNote} from "../sim/objectNotes";
import {useEvening} from "../sim/evening";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { PointerLockControls, OrbitControls } from "@react-three/drei";
import { computeBoundsTree, acceleratedRaycast } from "three-mesh-bvh";
import { useVisit } from "../sim/visit";
import { inspectedMango } from "../sim/plants";
import { useStore } from "../store";
import { ME } from "./me";
import { meshHeight } from "./terrain";
import { standingBounds, buildStructures } from "../generate/structures";
import { getResidentWorld, LIVE, nearbyResidents } from "./People";
import { quiet, useEncounter } from "../sim/encounter";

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

/** First-person walk (drag or pointer lock to look, WASD to move, arrows to turn, gravity, solid walls) or the
 *  top-down plan view. */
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
  const bb = standingBounds(s);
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
  const walkingSpeed = useRef(0);
  const grounded = useRef(false);
  const solids = useRef<THREE.Mesh[]>([]);
  const colliderPhase = useRef("");
  const touchMove = useRef({ forward: 0, side: 0 });
  const contactRay = useRef(Object.assign(new THREE.Raycaster(), { firstHitOnly: true }));
  const contactAt = useRef(-Infinity);
  const contactPoint = useRef(new THREE.Vector3());
  const cameraDirection = useRef(new THREE.Vector3());

  useEffect(() => {
    const clear = () => useEncounter.setState(quiet);
    const stop = useStore.subscribe((s, prev) => {
      if (s.year !== prev.year || s.dating !== prev.dating || s.flyTo !== prev.flyTo || s.mode !== prev.mode) {
        clear();
        if (s.person !== null) s.setPerson(null);
      }
    });
    const leave = useVisit.subscribe((s, prev) => {
      if (s.travel !== prev.travel && s.travel || s.restore !== prev.restore && s.restore || s.following && s.following !== prev.following) clear();
    });
    return () => { stop(); leave(); clear(); };
  }, []);

  const glr = useThree((st) => st.gl);
  const gl = glr;
  const zoom = useRef(1);
  if (import.meta.env.DEV) { (window as any).__camera = camera; (window as any).__gl = glr; } // for scripted checks in development

  const flyTo = useStore((s) => s.flyTo);
  const started = useRef(false);
  useEffect(() => {
    if (flyTo) {
      // stand on the ground in front of the structure's entrance, looking at it
      useVisit.setState({ heldView: null, seated: false });
      const a = approach(flyTo.x, flyTo.z);
      setFlying(false);
      vy.current = 0;
      camera.position.set(a.x, meshHeight(a.x, a.z) + EYE, a.z);
      camera.lookAt(flyTo.x, 5, flyTo.z);
    } else if (!started.current || camera.position.y > 50) {
      started.current = true;
      camera.position.copy(START.pos);
      camera.lookAt(START.look);
    }
  }, [camera, flyTo, setFlying]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const target = e.target;
      if (useJourney.getState().active && !useJourney.getState().free) return;
      if (useStudy.getState().open || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || useVisit.getState().surveyReturn) return;
      if (!document.pointerLockElement && target instanceof Element &&
          (target.closest("input, textarea, select, [contenteditable=true], #field-workspace, [role=dialog], dialog") || document.querySelector("dialog[open], [role=dialog][aria-modal=true]") ||
            (target.closest("button, a[href]") && ["Space","Enter","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code)))) return;
      keys.current[e.code] = true;
      if (e.repeat) return;
      if (e.code === "KeyT" && !useVisit.getState().panel && useStore.getState().person === null) {
        const id = useEncounter.getState().nearby;
        if (id !== null) {
          if (document.pointerLockElement) document.exitPointerLock();
          useStore.setState({ person: id, selected: null, artifact: null, folio: null, map: false, guide: false, journal: false });
        }
      }
      if (e.code === "KeyE") inspect();
      if (e.code === "KeyF") {
        setFlying(!useStore.getState().flying);
        vy.current = 0;
      }
      if (e.code === "Space" && !useStore.getState().flying && grounded.current) vy.current = JUMP;
      if (e.code === "KeyV") { const v = useStore.getState().view; useStore.setState({ view: v === "first" ? "third" : "first" }); }
      if (e.code === "KeyM") useStore.setState({ map: !useStore.getState().map });
    };
    const stop = () => { keys.current = {}; touchMove.current = { forward: 0, side: 0 }; };
    const walk = (event: Event) => {
      const input = (event as CustomEvent<{ forward: number; side: number }>).detail;
      if (Number.isFinite(input?.forward) && Number.isFinite(input?.side)) {
        touchMove.current = { forward: THREE.MathUtils.clamp(input.forward, -1, 1), side: THREE.MathUtils.clamp(input.side, -1, 1) };
      }
    };
    const up = (e: KeyboardEvent) => (keys.current[e.code] = false);
    const click = () => {
      if (document.pointerLockElement) inspect();
    };
    // look around by dragging with the mouse anywhere on the view (no pointer lock needed); a click without a drag
    // inspects what is under the cursor; the wheel brings the third-person camera nearer or further
    const canvas = gl.domElement;
    const drag = { on: false, x: 0, y: 0, moved: 0, button: 0 };
    const euler = new THREE.Euler(0, 0, 0, "YXZ");
    const pdown = (e: PointerEvent) => {
      if (useJourney.getState().active && !useJourney.getState().free) return;
      if (useStudy.getState().open || document.pointerLockElement || useStore.getState().mode === "plan" || useVisit.getState().surveyReturn) return;
      Object.assign(drag, { on: true, x: e.clientX, y: e.clientY, moved: 0, button: e.button });
      canvas.setPointerCapture(e.pointerId);
      canvas.style.cursor = "grabbing";
    };
    const pmove = (e: PointerEvent) => {
      if (!drag.on) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX; drag.y = e.clientY;
      drag.moved += Math.abs(dx) + Math.abs(dy);
      if (drag.moved < 4) return;
      if (useVisit.getState().heldView) useVisit.setState({ heldView: null });
      euler.setFromQuaternion(camera.quaternion);
      euler.y -= dx * 0.0042;
      euler.x = THREE.MathUtils.clamp(euler.x - dy * 0.0042, -1.48, 1.48);
      euler.z = 0;
      camera.quaternion.setFromEuler(euler);
    };
    const pup = (e: PointerEvent) => {
      if (!drag.on) return;
      drag.on = false;
      canvas.style.cursor = "grab";
      if (drag.moved < 5 && drag.button === 0) {
        const rect = canvas.getBoundingClientRect();
        inspect(new THREE.Vector2(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1));
      }
    };
    const wheel = (e: WheelEvent) => {
      if (useStore.getState().view !== "third") return;
      zoom.current = THREE.MathUtils.clamp(zoom.current * Math.exp(e.deltaY * 0.0012), 0.35, 3);
    };
    const nomenu = (e: Event) => e.preventDefault();
    canvas.style.cursor = "grab";
    canvas.addEventListener("pointerdown", pdown);
    window.addEventListener("pointermove", pmove);
    window.addEventListener("pointerup", pup);
    canvas.addEventListener("wheel", wheel, { passive: true });
    canvas.addEventListener("contextmenu", nomenu);
    const inspect = (at?: THREE.Vector2) => {
      const r = ray.current;
      r.firstHitOnly = false;
      r.far = Infinity;
      r.setFromCamera(at ?? new THREE.Vector2(0, 0), camera);
      if (!at && useStore.getState().view === "third") r.ray.origin.copy(ME.eye); // aim from the avatar's eyes, not the trailing camera
      const hits = r.intersectObjects(scene.children, true);
      const item=hits.find(h=>h.distance<7 && h.object.userData.feature in objectNotes);
      const barrier=hits.find(h=>h.object.userData.entityId || h.object.userData.folio || h.object.userData.artifact || h.object.userData.person);
      const building=barrier && barrier.distance<7 ? buildStructures().find(b=>b.id===barrier.object.userData.entityId) : null;
      const well=building?.plan?.well;
      const atWell=barrier && building && well && (()=>{
        const p=toLocal(building,barrier.point.x,barrier.point.z);
        return Math.hypot(p.x-well.x,p.y-well.z)<1.32 && barrier.point.y < building.plan!.COURT+.88;
      })();
      const examined=item && (!barrier || item.distance<=barrier.distance+.015)
        ? item.object.userData.feature as ObjectNote : atWell ? "well" : null;
      if(examined){
        r.firstHitOnly=true;
        if(document.pointerLockElement) document.exitPointerLock();
        useEvening.setState({feature:examined});
        useStore.setState({selected:null,person:null,artifact:null,folio:null,guide:false,map:false,journal:false});
        useVisit.setState({panel:"research"});
        return;
      }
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
      const mango = hits.find(h => inspectedMango(h.object.userData, h.instanceId, h.distance));
      if (mango && (!hit || mango.distance < hit.distance) && (!ph || mango.distance < ph.distance)) {
        r.firstHitOnly = true;
        const tree = inspectedMango(mango.object.userData, mango.instanceId, mango.distance)!;
        if (document.pointerLockElement) document.exitPointerLock();
        useStore.setState({ selected: null, artifact: null, person: null, folio: null, guide: false, map: false, journal: false });
        useVisit.setState({ panel: "research", treeInspection: { x: tree.x, z: tree.z, year: useStore.getState().year } });
        return;
      }
      if (ph && (!hit || ph.distance < hit.distance)) {
        r.firstHitOnly = true;
        if (document.pointerLockElement) document.exitPointerLock();
        useStore.setState({ person: ph.object.userData.agent ?? ph.object.userData.residentIds?.[ph.instanceId!] ?? ph.instanceId!, selected: null, artifact: null, folio: null, map: false, guide: false, journal: false });
        useVisit.setState({ panel: null });
        return;
      }
      r.firstHitOnly = true;
      let o: THREE.Object3D | null = hit?.object ?? null;
      while (o && !o.userData.entityId) o = o.parent;
      select(o ? o.userData.entityId : null);
    };
    window.addEventListener("blur", stop);
    window.addEventListener("nalanda:walk", walk);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    window.addEventListener("mousedown", click);
    return () => {
      window.removeEventListener("blur", stop);
      window.removeEventListener("nalanda:walk", walk);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("mousedown", click);
      canvas.removeEventListener("pointerdown", pdown);
      window.removeEventListener("pointermove", pmove);
      window.removeEventListener("pointerup", pup);
      canvas.removeEventListener("wheel", wheel);
      canvas.removeEventListener("contextmenu", nomenu);
    };
  }, [camera, scene, select, setFlying, gl]);

  const tmp = useRef({ fwd: new THREE.Vector3(), right: new THREE.Vector3(), move: new THREE.Vector3(), o: new THREE.Vector3(), d: new THREE.Vector3() });

  /** Highest surface under (x, z) that is no higher than `maxY`; 0 if none (the open ground). */
  const groundAt = (x: number, z: number, maxY: number) => {
    const r = ray.current;
    r.set(tmp.current.o.set(x, maxY, z), tmp.current.d.set(0, -1, 0));
    r.far = maxY + 3;
    const h = r.intersectObjects(solids.current, false)[0];
    return Math.max(meshHeight(x, z), h ? h.point.y : -Infinity);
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

  if (import.meta.env.DEV) (window as any).__walk = {
    groundAt, solids, scene,
    contacts() {
      const readings: { name: string; delta: number }[] = [];
      const pos = new THREE.Vector3();
      scene.traverse((obj) => {
        if (!obj.name.startsWith("folio:") && !obj.name.startsWith("artifact:")) return;
        obj.getWorldPosition(pos);
        readings.push({ name: obj.name, delta: pos.y - groundAt(pos.x, pos.z, pos.y + 0.12) });
      });
      return readings;
    },
  };

  // the body: in first person the camera is the eye; in third person the camera trails behind and above it
  const eye = useRef(camera.position.clone());
  const lastCam = useRef(camera.position.clone());
  const camDist = useRef(3.6);
  // Resolve approach and line of sight against the same masonry used for movement.
  // Quantise the compass and distance so an idle visitor does not trigger UI renders.
  useFrame(({ clock }) => {
    if (clock.elapsedTime - contactAt.current < 0.32) return;
    contactAt.current = clock.elapsedTime;
    const state = useStore.getState(), visit = useVisit.getState();
    const current = useEncounter.getState();
    const disabled = state.flying || !!visit.surveyReturn || visit.templeSelection !== null || !getResidentWorld();
    const candidates = disabled ? [] : nearbyResidents(ME.eye.x, ME.eye.z, 9, ME.eye.y - EYE);
    const fwd = camera.getWorldDirection(cameraDirection.current);
    let nearby: number | null = null, canSpeak = false;
    const r = contactRay.current;
    for (const { id, pose } of candidates) {
      if (nearby !== null && id !== state.person) continue;
      const delta = contactPoint.current.set(LIVE.x[id], LIVE.y[id] + (pose === "sit" ? .9 : 1.42), LIVE.z[id]).sub(ME.eye);
      const distance = delta.length();
      r.set(ME.eye, delta.normalize());
      r.far = Math.max(0, distance - .12);
      if (r.intersectObjects(solids.current, false).length) continue;
      if (id === state.person) canSpeak = true;
      if (nearby === null && (distance < 1.7 || delta.dot(fwd) > .28)) nearby = id;
    }
    let { tracking, bearing, metres } = current;
    if (disabled || tracking !== null && (!LIVE.pose[tracking] || LIVE.pose[tracking] === "hidden")) tracking = null;
    if (tracking !== null) {
      const dx = LIVE.x[tracking] - ME.eye.x, dz = LIVE.z[tracking] - ME.eye.z;
      metres = Math.round(Math.hypot(dx,dz));
      const angle = Math.atan2(dx,-dz) - Math.atan2(fwd.x,-fwd.z);
      bearing = (Math.round(angle / (Math.PI / 4)) + 8) % 8;
    }
    if (nearby !== current.nearby || canSpeak !== current.canSpeak || tracking !== current.tracking ||
        bearing !== current.bearing || metres !== current.metres)
      useEncounter.setState({ nearby, canSpeak, tracking, bearing, metres });
  });
  useFrame((_, dtRaw) => {
    if(useArrival.getState().playing || (useJourney.getState().active && !useJourney.getState().free)) return;
    const dt = Math.min(dtRaw, 0.05);
    const third = useStore.getState().view === "third" && !flying;
    const visit = useVisit.getState();
    const k = keys.current;
    const walking = k.KeyW || k.KeyS || k.KeyA || k.KeyD || k.ArrowUp || k.ArrowDown || k.Space || touchMove.current.forward || touchMove.current.side;
    const now=useStore.getState();
    const samePhase=visit.heldView?.year===now.year && (visit.heldView.dating ?? "earliest")===now.dating;
    const observing=visit.surveyReturn || visit.sectionDepth!==null || visit.templeSelection!==null;
    if (visit.heldView && (visit.surveyReturn || ((samePhase || observing) && !walking && !k.ArrowLeft && !k.ArrowRight && !flying && !third))) {
      // A registered comparison can retain the survey camera above another period's floor.
      eye.current.fromArray(visit.heldView.eye);
      ME.eye.copy(eye.current);
      ME.speed = 0;
      camera.position.fromArray(visit.heldView.cameraEye ?? visit.heldView.eye);
      lastCam.current.copy(camera.position);
      vy.current = 0;
      return;
    }
    if (visit.heldView || (walking && visit.seated)) useVisit.setState({ heldView: null, seated: walking ? false : visit.seated });
    // anything that moved the camera from outside (Go there, scripts) moves the body too
    if (camera.position.distanceToSquared(lastCam.current) > 1e-6) eye.current.copy(camera.position);
    camera.position.copy(eye.current);
    const { year, dating } = useStore.getState();
    const phase = year + ":" + dating + ":" + (visit.templeSelection ?? "campus");
    if (colliderPhase.current !== phase) {
      solids.current = colliders(scene);
      scene.updateMatrixWorld();
      colliderPhase.current = phase;
    }
    const { fwd, right, move } = tmp.current;
    // In third person the distance must match the visible planted stride.
    // Keep free navigation and flight at their existing traversal speeds.
    const fast = k.ShiftLeft || k.ShiftRight;
    const goal = fast ? 2.4 : 1.38;
    walkingSpeed.current = third && walking
      ? THREE.MathUtils.damp(walkingSpeed.current, goal, 15, dt) : 0;
    const speed = (third ? walkingSpeed.current : fast ? (flying ? 30 : 9) : flying ? 8 : 4.2) * dt;
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    right.crossVectors(fwd, camera.up).normalize();
    move.set(0, 0, 0);
    if (k.KeyW || k.ArrowUp) move.add(fwd);
    if (k.KeyS || k.ArrowDown) move.sub(fwd);
    if (k.KeyD) move.add(right);
    if (k.KeyA) move.sub(right);
    move.addScaledVector(fwd, touchMove.current.forward).addScaledVector(right, touchMove.current.side);
    move.clampLength(0, 1).multiplyScalar(speed);
    // the arrow keys turn the head (left/right) and tilt it (up/down while holding Alt)
    const turn = (k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0);
    if (turn) camera.rotateOnWorldAxis(camera.up, turn * 1.9 * dt);

    if (flying) {
      // fly where you look (W/S follow the view's pitch), Space up, C / Q / Ctrl down; never below the ground
      const look = camera.getWorldDirection(tmp.current.d);
      move.set(0, 0, 0);
      if (k.KeyW || k.ArrowUp) move.add(look);
      if (k.KeyS || k.ArrowDown) move.sub(look);
      if (k.KeyD) move.add(right);
      if (k.KeyA) move.sub(right);
      move.addScaledVector(look, touchMove.current.forward).addScaledVector(right, touchMove.current.side);
      move.clampLength(0, 1).multiplyScalar(speed);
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
      r.far = 3.6 * zoom.current + 0.4;
      const h = r.intersectObjects(solids.current, false)[0];
      const want = Math.min(h ? Math.max(0.6, h.distance - 0.3) : 99, 3.6 * zoom.current);
      camDist.current += (want - camDist.current) * Math.min(1, dt * (want < camDist.current ? 20 : 4));
      camera.position.copy(from).addScaledVector(back, camDist.current);
    }
    if (!third && !flying && useVisit.getState().seated) {
      camera.position.y -= 0.55; // visitor seated on the verandah; feet stay on the authored floor
    }
    lastCam.current.copy(camera.position);
  });

  return <PointerLockControls selector="#walk" onLock={() => setLocked(true)} onUnlock={() => setLocked(false)} />;
}
