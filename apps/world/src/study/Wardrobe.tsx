import * as T from "three";
import { Suspense, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { disposeSlot, makeSlot, wear, usePeopleModel } from "../scene/Crowd";

type Pose = "walk" | "seat";
function Figure({
  pose,
  angle,
  playing,
  step,
  onReady,
}: {
  pose: Pose;
  angle: number;
  playing: boolean;
  step: number;
  onReady: () => void;
}) {
  const people = usePeopleModel();
  const invalidate = useThree((s) => s.invalidate);
  const { slot, action } = useMemo(() => {
    const s = makeSlot(people, true);
    s.mats.Robe.color.set("#ac4f1e");
    s.mats.Sash.color.set("#cf651f");
    wear(s, 1, new T.Color("#855a42"), false, true);
    s.root.visible = true;
    s.root.position.y = pose === "walk" ? -0.835 : -0.495;
    return { slot: s, action: s.actions.get(pose === "walk" ? "Walk_Formal_Loop" : "SitCross")! };
  }, [people, pose]);
  useLayoutEffect(() => {
    action.reset().play();
    onReady();
    return () => disposeSlot(slot, false);
  }, [slot, action]);
  const previous = useRef({ slot, step });
  useLayoutEffect(() => {
    const duration = action.getClip().duration;
    const initial = previous.current.slot !== slot || previous.current.step === step;
    const next = initial ? 4 : Math.floor((action.time * 16) / duration + 0.0001) + 1;
    previous.current = { slot, step };
    slot.mixer.setTime(((next % 16) * duration) / 16);
    slot.outfit.update(0, action);
    invalidate();
  }, [slot, step, action, invalidate]);
  useFrame((_, dt) => {
    if (playing) slot.mixer.update(Math.min(dt, 0.08));
    slot.outfit.update(playing ? Math.min(dt, 0.08) : 0, action);
  });
  return (
    <group rotation-y={angle} scale={pose === "walk" ? 1 : 1.4}>
      <primitive object={slot.root} />
    </group>
  );
}

export function Wardrobe() {
  const [pose, setPose] = useState<Pose>("walk"),
    [playing, play] = useState(false);
  const [angle, turn] = useState(Math.PI - 0.26),
    [step, setStep] = useState(4),
    [ready, set] = useState(false);
  return (
    <>
      <div className="museum-view studio" role="img" aria-label="Reconstructed monk and draped robe">
        <Canvas
          frameloop={playing ? "always" : "demand"}
          dpr={[1, 1.6]}
          camera={{ fov: 35, position: [0, 0.07, 3.3], near: 0.05, far: 15 }}
          gl={{ alpha: true, antialias: true, toneMapping: T.NeutralToneMapping }}
        >
          <hemisphereLight args={["#ffeed8", "#7a5046", 1.15]} />
          <directionalLight position={[-3, 3, 2]} intensity={2.1} color="#ffdfbb" />
          <directionalLight position={[2.6, 1, -2]} intensity={3.1} color="#ffc785" />
          <directionalLight position={[4, 1, 2]} intensity={0.77} color="#cce3ff" />
          <Suspense fallback={null}>
            <Figure pose={pose} step={step} angle={angle} playing={playing} onReady={() => set(true)} />
          </Suspense>
          <OrbitControls enablePan={false} enableDamping={false} minDistance={1.2} maxDistance={5} />
        </Canvas>
      </div>
      {!ready && <p role="status">Preparing the figure…</p>}
      <div className="study-tools">
        <button aria-pressed={playing} onClick={() => play(!playing)}>
          {playing ? "Pause" : pose === "seat" ? "Play pose" : "Play walk"}
        </button>
        <button
          onClick={() => {
            play(false);
            setStep(step + 1);
          }}
        >
          Step
        </button>
        <button
          onClick={() => {
            play(false);
            turn(pose === "walk" ? -0.23 : Math.PI - 0.26);
            setPose(pose === "walk" ? "seat" : "walk");
          }}
        >
          {pose === "walk" ? "Sit" : "Stand"}
        </button>
        <button aria-label="Turn the figure" onClick={() => turn(angle + Math.PI / 3)}>
          Rotate
        </button>
      </div>
    </>
  );
}
