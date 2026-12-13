import {Journey} from "./scene/Journey";
import {JourneyControls} from "./ui/JourneyControls";
import {useJourney,beginJourney} from "./sim/journey";
import { Adaptive } from "./perf/Adaptive";
import { StudyBoundary } from "./study/StudyBoundary";
import { useStudy,closeStudy,openStudy } from "./study/state";
import {Arrival,OpeningControls} from "./scene/Arrival";
import {firstArrival,arrive,useArrival} from "./sim/arrival";
import { StrictMode, Suspense, lazy, useEffect, useMemo, useState } from "react";
import { PerformanceMonitor } from "@react-three/drei";
import { useStore } from "./store";
import { createRoot } from "react-dom/client";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { EffectComposer, N8AO, Bloom, Vignette, ToneMapping, SMAA, HueSaturation, BrightnessContrast } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import { visitEvening } from "./ui/EveningWalk";
import { World } from "./scene/World";
import { AtmosPass } from "./scene/Atmos";
import { Player } from "./scene/Player";
import { CourtDrain } from "./scene/CourtDrain";
import { FieldVisit } from "./scene/FieldVisit";
import { Hud } from "./ui/Hud";
import { Card } from "./ui/Card";
import { PersonCard } from "./ui/PersonCard";
import { Guide } from "./ui/Guide";
import { SignalCaption } from "./ui/SignalCaption";
import { Subtitle } from "./ui/Subtitle";
import { MapView } from "./ui/MapView";
import { RoomInfo, ArtifactCard } from "./ui/RoomInfo";
import { FolioCard } from "./ui/FolioCard";
import { ArgumentWalk } from "./ui/ArgumentWalk";
import { exploreClaim } from "./ui/ClaimExplorer";
import { claimFromSearch } from "./sim/claimQuery";
import { methodFromSearch } from "./sim/method";
import { useMethod } from "./ui/MethodPage";
import { Welcome } from "./ui/Welcome";
import { Safe } from "./scene/Safe";
import { useEscapeCloses } from "./ui/overlays";
import { usePalette, usePaletteKeys } from "./ui/paletteState";
import { buildStructures } from "./generate/structures";
import "./styles.css";
import "./field.css";
import "./ui.css";
import "./study.css";
import { enterArchive, useArchive } from "./library/roomPlan";
import { useVisit, decodeView } from "./sim/visit";
import { useViewInAddress } from "./ui/addressBar";
import { goStop } from "./ui/StudentDay";
import { visitTempleCourt } from "./sim/templeArrival";
import { PerfProbe, perfEnabled } from "./perf/probe";
performance.mark("nalanda-main");
const Study = lazy(() => import("./study/Study"));
const Archive = lazy(() => import("./library/Archive"));
const Palette = lazy(() => import("./ui/Palette"));

/** Rendering budget by quality: resolution, anti-aliasing, ambient occlusion. Auto-lowered if frames drop. */
const DPR = { low: 0.85, medium: 1.15, high: 1.6 };
function App() {
  const study=useStudy(s=>s.open);
  const journey=useJourney(s=>s.active);
  const opening=useArrival(s=>s.playing);
  const archive = useArchive(s => s.open);
  useEscapeCloses();
  usePaletteKeys();
  useViewInAddress();
  const palette = usePalette(s => s.open);
  const quality = useStore((s) => s.quality);
  const adaptive=useStore(s=>s.adaptive);
  const maxDpr = Math.min(DPR[quality], window.devicePixelRatio);
  const minDpr = Math.min(0.55, maxDpr);
  const [dpr, setDpr] = useState(maxDpr);
  useEffect(() => setDpr(maxDpr), [maxDpr]);
  // Claims used by the generator, per structure (for the "in model" badges)
  const used = useMemo(() => new Map(buildStructures().map((s) => [s.id, s.usedClaims])), []);
  return (
    <>
      <Canvas
        frameloop={archive || study ? "never" : "always"}
        shadows
        camera={{ fov: 70, near: 0.15, far: 40000, position: [-8, 1.6, -41.5] }}
        // The composer renders into its own targets and SMAA smooths edges, so canvas MSAA would only cost memory.
        gl={{ antialias: false, powerPreference: "high-performance", toneMapping: THREE.NoToneMapping }}
        dpr={dpr}
        onCreated={() => requestAnimationFrame(() => performance.mark("nalanda-first-frame"))}
      >
        {perfEnabled && <PerfProbe />}
        {adaptive && !perfEnabled && <Adaptive/>}
        <PerformanceMonitor
          onDecline={() => setDpr(d => Math.max(minDpr, d - 0.15))}
          onIncline={() => setDpr(d => Math.min(maxDpr, d + 0.05))}
        />
        <World />
        <Player />
        <FieldVisit />
        <CourtDrain />
        {journey && <Journey/>}
        {opening && <Arrival/>}
        <EffectComposer multisampling={0}>
          {quality !== "low" ? <N8AO aoRadius={0.85} intensity={1.05} distanceFalloff={1} quality={quality === "high" ? "medium" : "performance"} halfRes={quality !== "high"} /> : <></>}
          <AtmosPass />
          <Bloom intensity={0.3} luminanceThreshold={1.3} luminanceSmoothing={0.5} mipmapBlur />
          {/* Khronos PBR Neutral keeps brick, skin and robes at their own colour (ACES pushes them toward yellow) */}
          <ToneMapping mode={ToneMappingMode.NEUTRAL} />
          <HueSaturation saturation={0.06} />
          <BrightnessContrast brightness={-0.02} contrast={0.1} />
          <Vignette offset={0.3} darkness={0.22} />
          <SMAA />
        </EffectComposer>
      </Canvas>
      {opening && <OpeningControls/>}
      {journey && !study && <JourneyControls/>}
      <div inert={journey || opening} hidden={journey || opening} className="campus-ui">
      <Hud />
      <Card usedClaims={used} />
      <PersonCard />
      <Guide />
      <Subtitle />
      <SignalCaption />
      <MapView />
      <RoomInfo />
      <ArtifactCard />
      <FolioCard />
      <ArgumentWalk />
      <Welcome />
      {palette && <Safe name="palette"><Suspense fallback={null}><Palette /></Suspense></Safe>}
      </div>
      {study && <StudyBoundary onClose={closeStudy}>
        <Suspense fallback={<button type="button" className="study-pending" onClick={closeStudy}>Opening study rooms…　Cancel</button>}><Study/></Suspense>
      </StudyBoundary>}
      {archive && <Suspense fallback={<div role="status" className="field-flight">Opening the manuscript room…</div>}><Archive/></Suspense>}
    </>
  );
}

// A shared camera takes precedence over an entry destination on the same link.
if (firstArrival()) arrive();
else if (!decodeView(location.hash)) {
  const destination = new URLSearchParams(location.search).get("visit");
  if(destination==="journey"){
    const q=new URLSearchParams(location.search);
    beginJourney(Number(q.get("at")),q.has("pause"));
  }
  if (destination === "temple" || !destination) visitTempleCourt();
  if (destination === "opening") {
    if(matchMedia("(prefers-reduced-motion: reduce)").matches)visitTempleCourt();
    else arrive();
  }
  if (destination === "evening") visitEvening();
  if (destination === "study" || destination === "film") {
    visitTempleCourt();
    openStudy("robe",destination === "film" && import.meta.env.VITE_STUDY_FILM?"film":"rooms");
  }
  if (destination === "library") enterArchive();
  if (destination === "morning") {
    goStop("cell");
    useVisit.setState({ panel: "day" });
  }
  if (destination === "timeline") useVisit.setState({ panel: "research" });
}
// A claim link (?claim=…) opens the Research panel's Claim Explorer on that claim.
const linkedClaim = claimFromSearch(location.search);
if (linkedClaim) {
  exploreClaim(linkedClaim);
  useVisit.setState({ panel: "research" });
}
// ?page=method or ?correction=… opens the corrections and method page.
const linkedMethod = methodFromSearch(location.search);
if (linkedMethod) {
  useMethod.setState({ open: true, focus: linkedMethod.correction });
  useVisit.setState({ panel: "research" });
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
