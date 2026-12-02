import { StrictMode, useEffect, useMemo, useState } from "react";
import { PerformanceMonitor } from "@react-three/drei";
import { useStore } from "./store";
import { createRoot } from "react-dom/client";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer, N8AO, Bloom, Vignette, ToneMapping, SMAA, HueSaturation, BrightnessContrast } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { World } from "./scene/World";
import { AtmosPass } from "./scene/Atmos";
import { Player } from "./scene/Player";
import { Hud } from "./ui/Hud";
import { Card } from "./ui/Card";
import { PersonCard } from "./ui/PersonCard";
import { Guide } from "./ui/Guide";
import { Subtitle } from "./ui/Subtitle";
import { MapView } from "./ui/MapView";
import { RoomInfo, ArtifactCard } from "./ui/RoomInfo";
import { FolioCard } from "./ui/FolioCard";
import { buildStructures } from "./generate/structures";
import "./styles.css";

/** Rendering budget by quality: resolution, anti-aliasing, ambient occlusion. Auto-lowered if frames drop. */
const DPR = { low: 0.85, medium: 1.15, high: 1.6 };
function App() {
  const quality = useStore((s) => s.quality);
  const [dpr, setDpr] = useState(DPR[quality]);
  useEffect(() => setDpr(Math.min(DPR[quality], window.devicePixelRatio)), [quality]);
  // Claims used by the generator, per structure (for the "in model" badges)
  const used = useMemo(() => new Map(buildStructures().map((s) => [s.id, s.usedClaims])), []);
  return (
    <>
      <Canvas
        shadows
        camera={{ fov: 70, near: 0.15, far: 40000, position: [-8, 1.6, -41.5] }}
        gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}
        dpr={dpr}
      >
        <PerformanceMonitor onDecline={() => setDpr((d) => Math.max(0.7, d - 0.15))} onIncline={() => setDpr((d) => Math.min(DPR[quality], d + 0.1))} flipflops={4} />
        <World />
        <Player />
        <EffectComposer multisampling={0}>
          {quality !== "low" ? <N8AO aoRadius={2.2} intensity={2.2} distanceFalloff={1} quality={quality === "high" ? "medium" : "performance"} halfRes={quality !== "high"} /> : <></>}
          <AtmosPass />
          <Bloom intensity={0.4} luminanceThreshold={1.6} luminanceSmoothing={0.4} mipmapBlur />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <HueSaturation saturation={0.08} />
          <BrightnessContrast contrast={0.06} />
          <Vignette offset={0.3} darkness={0.45} />
          <SMAA />
        </EffectComposer>
      </Canvas>
      <Hud />
      <Card usedClaims={used} />
      <PersonCard />
      <Guide />
      <Subtitle />
      <MapView />
      <RoomInfo />
      <ArtifactCard />
      <FolioCard />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
