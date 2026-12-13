import { useLayoutEffect, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import {
  disposeSlot,
  makeSlot,
  MODEL_H,
  usePeopleModel,
  wear,
  type Slot,
} from "../scene/Crowd";
import { readerSeat, shelfReaders, stations, type Work } from "./roomPlan";

// Composite people in an interpretive room, with independent study and copying actions.
const readers = [
  ["Write", 0, "#a54020", "#ad795c"],
  ["SitTalk", 2, "#bd7432", "#94654c"],
  ["SitCross", 1, "#843b2d", "#bd8463"],
  ["Write", 3, "#a55220", "#99684c"],
  ["SitCross", 5, "#9a6e36", "#b49779"],
  ["Write", 1, "#8e3925", "#af805f"],
  ["SitTalk", 2, "#b46431", "#996d57"],
  ["Interact", 3, "#b66a2c", "#b88964"],
  ["IdleElder", 2, "#93442b", "#967351"],
] as const;
const places = [
  ...stations.map((station) => ({
    ...readerSeat(station),
    y: 0.124,
    work: station.work,
  })),
  ...shelfReaders.map((p) => ({ ...p, y: 0 })),
];

/** Different outfits and seated poses have different support points in the animated mesh. */
function restOnSurface(slot: Slot, body: number, surfaceY: number) {
  slot.root.updateMatrixWorld(true);
  const vertex = new THREE.Vector3();
  let bottom = Infinity;
  for (const part of slot.bodies[body]) {
    const mesh = part as THREE.SkinnedMesh;
    if (!mesh.isSkinnedMesh || !mesh.visible || !/^(Body|Robe)/.test(mesh.name))
      continue;
    mesh.skeleton.update();
    const count = mesh.geometry.getAttribute("position").count;
    for (let i = 0; i < count; i++) {
      mesh.getVertexPosition(i, vertex).applyMatrix4(mesh.matrixWorld);
      bottom = Math.min(bottom, vertex.y);
    }
  }
  if (Number.isFinite(bottom)) slot.root.position.y += surfaceY - bottom;
}

export function Readers({ inspect }: { inspect: (work: Work) => void }) {
  const model = usePeopleModel(),
    scene = useThree((s) => s.scene);
  const slots = useRef<Slot[]>([]),
    reduced = useRef(false);
  useLayoutEffect(() => {
    const preference = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => {
      reduced.current = preference.matches;
    };
    update();
    preference.addEventListener("change", update);
    const created = places.map((station, i) => {
      const s = makeSlot(model);
      const [pose, body, robe, complexion] = readers[i];
      wear(s, body, new THREE.Color(complexion), false, true);
      s.mats.Robe?.color.set(robe);
      s.mats.Sash?.color.set(robe).multiplyScalar(0.78);
      Object.entries(s.props).forEach(([name, prop]) => {
        prop.visible =
          pose === "Write"
            ? name === "Leaf" || name === "Stylus"
            : pose === "SitCross" && name === "LapBook";
      });
      s.root.position.set(station.x, station.y, station.z);
      s.root.rotation.y = station.heading;
      s.root.scale.setScalar((1.58 + (i % 3) * 0.055) / MODEL_H);
      s.root.visible = true;
      const action = s.actions.get(pose)!;
      action.play();
      action.time = (i * 0.49 + 0.26) % action.getClip().duration;
      s.current=pose;
      s.mixer.update(0);
      s.outfit.update(0,action);
      restOnSurface(s, body, station.y || 0.003);
      s.root.name = "library-reader-" + station.work;
      s.root.userData.work = station.work;
      scene.add(s.root);
      return s;
    });
    slots.current = created;
    return () => {
      preference.removeEventListener("change", update);
      created.forEach(s=>disposeSlot(s));
      slots.current = [];
    };
  }, [model, scene]);
  useFrame((_, dt) => {
    if (!reduced.current)
      for (const slot of slots.current) {
        slot.mixer.update(Math.min(dt, 0.075));
        slot.outfit.update(dt,slot.actions.get(slot.current)!);
      }
  });
  // The same action is available from the catalogue and from the desk using E.
  return (
    <group>
      {places.map((s, i) => {
        return (
          <mesh
            key={i}
            position={[s.x, 0.76, s.z]}
            onClick={(event) => {
              if (event.distance < 3.9 && event.delta < 6) {
                event.stopPropagation();
                inspect(s.work);
              }
            }}
          >
            <boxGeometry args={[0.62, 1.16, 0.48]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        );
      })}
    </group>
  );
}
