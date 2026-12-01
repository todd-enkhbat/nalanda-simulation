import { StrictMode, useMemo } from "react";
import { createRoot } from "react-dom/client";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { World } from "./scene/World";
import { Player } from "./scene/Player";
import { Hud } from "./ui/Hud";
import { Card } from "./ui/Card";
import { buildStructures } from "./generate/structures";
import "./styles.css";

function App() {
  // Claims used by the generator, per structure (for the "in model" badges)
  const used = useMemo(() => new Map(buildStructures().map((s) => [s.id, s.usedClaims])), []);
  return (
    <>
      <Canvas
        shadows
        camera={{ fov: 70, near: 0.1, far: 5000, position: [-5, 1.6, 70] }}
        gl={{ antialias: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.9 }}
      >
        <World />
        <Player />
      </Canvas>
      <Hud />
      <Card usedClaims={used} />
    </>
  );
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
