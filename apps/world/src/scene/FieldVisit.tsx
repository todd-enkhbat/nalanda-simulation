import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildStructures } from "../generate/structures";
import { studentWalk, walkingDirection } from "../sim/studentWalk";
import { toWorld } from "../sim/paths";
import { PONDS, meshHeight } from "./terrain";
import { ME } from "./me";
import { lessonBay } from "../sim/rooms";
import { strikeTeachingPot } from "../sim/audio";
import {
  decodeView,
  stops,
  useVisit,
  type Stop,
  type Viewpoint,
} from "../sim/visit";
import { useStore, WALKING_CLOCK } from "../store";

export const hours: Record<Stop, number> = {
  cell: 5.75,
  water: 5.84,
  lesson: 9.3,
  meal: 11.3,
  reading: 14,
  evening: 17.6,
};
let cameraRef: THREE.Camera | null = null;
export function captureView(): Viewpoint | null {
  if (!cameraRef || useStore.getState().mode === "plan") return null;
  const {
    year,
    hour,
    dayOfYear: day,
    selected: place,
    dating,
  } = useStore.getState();
  const { x, y } = new THREE.Euler().setFromQuaternion(
    cameraRef.quaternion,
    "YXZ",
  );
  return {
    eye: ME.eye.toArray(),
    cameraEye: cameraRef.position.toArray(),
    seated: useVisit.getState().seated,
    angles: [x, y],
    year,
    hour,
    day,
    place,
    dating,
  };
}
export function recall(v: Viewpoint) {
  useStore.setState({
    mode: "reconstruction",
    view: "first",
    flying: false,
    year: v.year,
    hour: v.hour,
    dayOfYear: v.day,
    selected: v.place,
    dating: v.dating ?? "earliest",
    playing: false,
  });
  useVisit.setState({
    restore: v,
    seated: v.seated ?? false,
    heldView: v,
    surveyReturn: null,
    following: null,
    travel: null,
    sectionDepth: null,
    templeSelection: null,
    beforeTemple: null,
  });
}
export function FieldVisit() {
  const camera = useThree((s) => s.camera);
  const heading = useMemo(() => new THREE.Vector3(), []);
  const lastBearing = useRef(-1);
  const section = useVisit((s) => s.sectionDepth);
  const buildings = useMemo(buildStructures, []);
  const court = buildings.find((s) => s.id === "place:monastery-4")!;
  const dating = useStore(s => s.dating);
  const course = useMemo(() => studentWalk(buildings, dating), [buildings, dating]);
  const locations = useMemo(() => {
    const locate = (stop: Stop) => {
      const home = buildings.find((s) => s.id === "place:monastery-1")!;
      const s = stop === "lesson" || stop === "reading" ? court : home;
      const p = s.plan!;
      const d = p.doors[Math.floor(p.doors.length / 3)];
      let eye = toWorld(s, -p.ring.x, p.ring.z * 0.45);
      let target = toWorld(s, 0, 0);
      let floor = p.L0;
      if (stop === "lesson") {
        const bay = lessonBay(s);
        eye = bay.visitor;
        target = bay.teacher;
      } else if (stop === "cell") {
        eye = toWorld(s, d.x - d.nx * 2.1, d.z - d.nz * 2.1);
        target = toWorld(s, d.x + d.nx * 2, d.z + d.nz * 2);
      } else if (stop === "water") {
        const pond = PONDS[0];
        eye.copy(course.pool);
        target.set(pond.x, pond.z);
        floor = meshHeight(eye.x, eye.y);
      } else if (stop === "meal" || stop === "evening") {
        eye = toWorld(s, -p.court.x * 0.55, p.court.z * 0.55);
        floor = p.COURT;
      } else if (stop === "reading") {
        eye = toWorld(s, p.ring.x*.4+1.3,-p.ring.z);
        target = toWorld(s,p.ring.x*.4,-p.ring.z-.2);
      }
      return { eye, floor, target };
    };
    return {
      cell: locate("cell"),
      water: locate("water"),
      lesson: locate("lesson"),
      meal: locate("meal"),
      reading: locate("reading"),
      evening: locate("evening"),
    };
  }, [buildings, court, course]);
  useEffect(() => {
    cameraRef = camera;
    const shared = decodeView(location.hash);
    if (shared) {
      recall(shared);
      if (new URLSearchParams(location.search).get("live") === "1")
        useStore.setState({ playing: true, speed: WALKING_CLOCK });
    }
    const onHash = () => {
      const v = decodeView(location.hash);
      if (v) recall(v);
    };
    window.addEventListener("hashchange", onHash);
    return () => {
      cameraRef = null;
      window.removeEventListener("hashchange", onHash);
    };
  }, [camera]);
  useFrame(({ clock }) => {
    const { restore, travel } = useVisit.getState();
    if (restore) {
      camera.position.fromArray(restore.eye);
      camera.quaternion.setFromEuler(
        new THREE.Euler(...restore.angles, 0, "YXZ"),
      );
      useVisit.setState({ restore: null });
      return;
    }
    if (!travel) {
      const v = useVisit.getState(),
        loc = locations[v.stop],
        date = useStore.getState().year;
      const within = (location: typeof loc, stop: Stop) =>
        Math.hypot(ME.eye.x - location.eye.x, ME.eye.z - location.eye.y) < (stop === "cell" || stop === "lesson" ? 1.75 : 3) &&
        Math.abs(ME.eye.y - location.floor - 1.6) < 2;
      const nearby =
        date !== 680
          ? null
          : within(loc, v.stop)
            ? v.stop
            : (stops.find((id) => within(locations[id], id)) ?? null);
      if (v.nearby !== nearby) useVisit.setState({ nearby });
      if (v.following && clock.elapsedTime - lastBearing.current > 0.24) {
        lastBearing.current = clock.elapsedTime;
        const route = v.following === "water" || v.following === "lesson" ? course[v.following] : null;
        const turn = route && walkingDirection(route, ME.eye.x, ME.eye.z);
        const dest = turn ? turn.target : locations[v.following].eye;
        camera.getWorldDirection(heading);
        const dx = dest.x - ME.eye.x,
          dz = dest.y - ME.eye.z;
        const angle = Math.atan2(dx, -dz) - Math.atan2(heading.x, -heading.z);
        window.dispatchEvent(
          new CustomEvent("nalanda:bearing", {
            detail: { angle, distance: Math.round(turn ? turn.distance : Math.hypot(dx, dz)), cue: turn?.cue },
          }),
        );
        if (nearby === v.following || date !== 680)
          useVisit.setState({ following: null });
      }
      return;
    }
    const stop = travel.stop;
    const { eye, floor, target } = locations[stop];
    camera.position.set(eye.x, floor + 1.6, eye.y);
    camera.lookAt(target.x, floor + 1.35, target.y);
    if (stop === "lesson") camera.lookAt(target.x, floor + 1.63, target.y);
    useVisit.setState({ travel: null });
  }, -0.5);
  const cloth = useVisit((s) => s.cloth);
  const year = useStore((s) => s.year);
  const vessel = useMemo(() => {
    const profile = [
      [0.0, 0.0],
      [0.07, 0.0],
      [0.13, 0.06],
      [0.15, 0.15],
      [0.12, 0.2],
      [0.085, 0.22],
      [0.09, 0.235],
      [0.073, 0.235],
      [0.07, 0.21],
      [0.1, 0.17],
      [0.09, 0.07],
      [0, 0.035],
    ];
    return {
      at: lessonBay(court).vessel,
      lathe: profile.map(([r, y]) => new THREE.Vector2(r, y)),
    };
  }, [court]);
  const clothPoint = locations.cell.eye
    .clone()
    .lerp(locations.cell.target, 0.18);
  const pickCloth = () => {
    if (useVisit.getState().nearby !== "cell") return;
    useStore.setState({
      selected: null,
      person: null,
      artifact: null,
      folio: null,
    });
    useVisit.setState({
      cloth: true,
      stop: "cell",
      panel: "day",
      saved: captureView(),
    });
    useVisit.getState().remember("cell");
  };
  if (section === null)
    return year === 680 ? (
      <>
        <mesh
          position={[vessel.at.x, court.plan!.L0, vessel.at.y]}
          castShadow
          receiveShadow
          onClick={(event) => {
            if (useVisit.getState().nearby !== "lesson") return;
            event.stopPropagation();
            if (useStore.getState().sound) strikeTeachingPot();
            useVisit.setState({ panel: "day", stop: "lesson" });
          }}
        >
          <latheGeometry args={[vessel.lathe, 28]} />
          <meshStandardMaterial
            color="#9f573b"
            roughness={0.86}
            side={THREE.DoubleSide}
          />
        </mesh>
        {!cloth && (
          <group
            position={[clothPoint.x, locations.cell.floor, clothPoint.y]}
            onClick={(event) => {
              event.stopPropagation();
              pickCloth();
            }}
          >
            {[0, 1, 2].map((i) => (
              <mesh
                key={i}
                position={[0, i * 0.014 + 0.007, 0]}
                rotation={[0, i * 0.03, 0]}
                castShadow
              >
                <boxGeometry args={[0.42 - i * 0.012, 0.014, 0.27]} />
                <meshStandardMaterial color="#d5c3a4" roughness={1} />
              </mesh>
            ))}
          </group>
        )}
      </>
    ) : null;
  // Measured vertical interval. Horizontal extent is a diagram of the court.
  return (
    <group
      position={[court.x, court.plan!.COURT, court.z]}
      rotation={[0, (court.rot * Math.PI) / 180, 0]}
    >
      <mesh
        position={[0, -section + 0.04, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        renderOrder={20}
      >
        <planeGeometry
          args={[court.plan!.court.x * 2, court.plan!.court.z * 2]}
        />
        <meshBasicMaterial
          color="#f2ba4b"
          transparent
          opacity={0.42}
          depthTest={false}
          depthWrite={false}
          side={THREE.DoubleSide}
        />
      </mesh>
    </group>
  );
}
