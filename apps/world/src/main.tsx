import { StrictMode, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer, N8AO, Bloom, Vignette, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { World } from "./scene/World";
import { Player } from "./scene/Player";
import { Hud } from "./ui/Hud";
import { Card } from "./ui/Card";
import { PersonCard } from "./ui/PersonCard";
import { Guide } from "./ui/Guide";
import { buildStructures } from "./generate/structures";
import "./styles.css";

function App() {
  // Claims used by the generator, per structure (for the "in model" badges)
  const used = useMemo(() => new Map(buildStructures().map((s) => [s.id, s.usedClaims])), []);
  return (
    <>
      <Canvas
        shadows
        camera={{ fov: 70, near: 0.15, far: 40000, position: [-8, 1.6, -41.5] }}
        gl={{ antialias: true, toneMapping: THREE.NoToneMapping }}
        dpr={[1, 2]}
      >
        <World />
        <Player />
        <EffectComposer multisampling={4}>
          <N8AO aoRadius={3} intensity={3} distanceFalloff={1} halfRes />
          <Bloom intensity={0.25} luminanceThreshold={0.9} mipmapBlur />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
          <Vignette offset={0.3} darkness={0.55} />
        </EffectComposer>
      </Canvas>
      <Hud />
      <Card usedClaims={used} />
      <PersonCard />
      <Guide />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
