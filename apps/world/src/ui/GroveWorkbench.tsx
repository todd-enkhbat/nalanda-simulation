import { Component, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { studyBlockout, studyCamera, views } from "../scene/groveStudy";

type Alignment = { east: number; up: number; south: number; yaw: number; scale: number };
type Result = "empty" | "loading" | "ready" | "error";
const origin: Alignment = {east:0,up:0,south:0,yaw:0,scale:1};

function Generated({ file, align, visible, onState }: {
  file: File; align: Alignment; visible: boolean; onState: (s: Result) => void;
}) {
  const gl = useThree(s => s.gl);
  const group = useMemo(() => new THREE.Group(), []);
  useEffect(() => {
    let cancelled = false;
    let release: (() => void) | undefined;
    async function open() {
      const [{ SparkRenderer, SplatMesh }, bytes] = await Promise.all([import("@sparkjsdev/spark"),file.arrayBuffer()]);
      if (cancelled) return;
      const splat = new SplatMesh({fileBytes: new Uint8Array(bytes), fileName: file.name, raycastable:false});
      try {
        await splat.initialized;
        if (cancelled) { splat.dispose(); return; }
        const compositor = new SparkRenderer({renderer:gl});
        group.add(splat);
        // The compositor reads transforms on its generators. Keep it in the root frame.
        group.parent!.add(compositor);
        release = () => { group.remove(splat); compositor.removeFromParent(); splat.dispose(); compositor.dispose(); };
        onState("ready");
      } catch (err) { splat.dispose(); throw err; }
    }
    onState("loading");
    open().catch(() => { if (!cancelled) onState("error"); });
    return () => { cancelled = true; release?.(); };
  }, [file,gl,group,onState]);
  return <primitive object={group} visible={visible} position={[align.east,align.up,align.south]} rotation-y={align.yaw*Math.PI/180} scale={align.scale}/>;
}

function CameraView({ index, moving }: {index:number; moving:boolean}) {
  const { camera, size, invalidate } = useThree();
  const seconds = useRef(0);
  useEffect(() => { seconds.current = 0; }, [index,moving]);
  const reference = useMemo(() => studyCamera(index,size.width/Math.max(1,size.height)), [index,size]);
  const look = useMemo(() => new THREE.Vector3(...views[index].look),[index]);
  useEffect(() => {
    const walk = camera as THREE.PerspectiveCamera;
    walk.fov = reference.fov;
    walk.near = reference.near;
    walk.far = reference.far;
    walk.updateProjectionMatrix();
    invalidate();
  }, [camera, reference, moving, invalidate]);
  useFrame((_,dt) => {
    const walk = camera as THREE.PerspectiveCamera;
    walk.position.copy(reference.position);
    if (moving) {
      seconds.current += Math.min(dt,0.1);
      // Traverse the outside field and approach the grove edge, then return.
      const f = (1 - Math.cos(seconds.current*0.34))*0.5;
      walk.position.lerp(look, f * .82); walk.position.y = reference.position.y;
    }
    walk.lookAt(look);
  });
  return null;
}

class PreviewBoundary extends Component<{children:ReactNode},{error:boolean}> {
  state = {error:false};
  static getDerivedStateFromError() { return {error:true}; }
  render() { return this.state.error ? <p role="alert">The grove preview needs an available WebGL context. Close the study and open it to retry.</p> : this.props.children; }
}

export default function GroveWorkbench() {
  const [file, setFile] = useState<File|null>(null), [result, setResult] = useState<Result>("empty");
  const [variant,setVariant] = useState<"authored"|"generated">("authored");
  const [view,setView] = useState(0), [motion,setMotion] = useState(false);
  const [height,setHeight] = useState(1), [align,setAlign] = useState(origin);
  const [status,setStatus] = useState(""), [busy,setBusy] = useState(false);
  const renderer = useRef<THREE.WebGLRenderer|null>(null);
  const redraw = useRef<(() => void) | null>(null);
  const [ready,setReady] = useState(false);
  const [blockout] = useState(studyBlockout);
  const generated = variant === "generated" && result === "ready";
  useEffect(() => {
    blockout.trees.visible = !generated;
    blockout.trees.scale.y = height;
    redraw.current?.();
  }, [generated,height,blockout]);
  useEffect(() => () => {
    blockout.scene.traverse(o => {
      const mesh = o as THREE.Mesh;
      mesh.geometry?.dispose();
      if (mesh.material instanceof THREE.Material) mesh.material.dispose();
    });
  }, [blockout]);
  async function download() {
    const gl = renderer.current;
    if (!gl || busy) return;
    setBusy(true); setStatus("Preparing three matched views…");
    try {
      const { exportGrove } = await import("../scene/exportGrove");
      const blob = await exportGrove(gl,height), url = URL.createObjectURL(blob);
      const a = document.createElement("a"); a.href = url; a.download = "nalanda-grove-inputs.zip"; a.click();
      window.setTimeout(() => URL.revokeObjectURL(url),30000);
      setStatus("The ZIP contains the editable model, three colour views, depth maps and cameras.");
    } catch { setStatus("Export failed. Reopen the preview and try again."); }
    finally {setBusy(false);}
  }
  function choose(f: File|undefined) {
    setStatus(""); setFile(null); setResult("empty"); setVariant("authored"); setAlign(origin);
    if (!f) return;
    if (!/\.spz$/i.test(f.name) || f.size > 64*1024*1024) {setStatus("Choose a local .spz file up to 64 MB."); return;}
    setResult("loading"); setFile(f);
  }
  return <div>
    <p>Compare a generated grove with an editable planting study in a 104 × 78 m field. Its trees and path are atmospheric design choices.</p>
    <div style={{height:220,width:"100%",background:"#c9c3b2"}} aria-label="Three-dimensional grove comparison">
      <PreviewBoundary><Canvas frameloop={motion || generated ? "always" : "demand"} dpr={[1,1.5]} camera={{fov:55,near:.1,far:110}}
        onCreated={({gl,scene,invalidate}) => {renderer.current = gl; redraw.current = invalidate; scene.background = blockout.scene.background; setReady(true);}}>
        <primitive object={blockout.scene}/>
        <CameraView index={view} moving={motion}/>
        {file && <Generated file={file} visible={generated} align={align} onState={setResult}/>}
      </Canvas></PreviewBoundary>
    </div>
    <label>Viewpoint <select value={view} onChange={e=>setView(+e.target.value)}>{views.map((v,i)=><option value={i} key={v.name}>{v.name}</option>)}</select></label>
    <div className="field-actions"><button aria-pressed={motion} onClick={()=>setMotion(m=>!m)}>{motion ? "Pause approach" : "Walk to the edge"}</button>
      <button aria-pressed={!generated} onClick={()=>setVariant("authored")}>Authored grove</button>
      <button disabled={result!=="ready"} aria-pressed={generated} onClick={()=>setVariant("generated")}>Generated variant</button>
    </div>
    <label>Authored tree height · {height.toFixed(1)}× <input type="range" min=".6" max="1.4" step=".1" value={height} onChange={e=>setHeight(+e.target.value)}/></label>
    <div className="field-actions"><button disabled={!ready || busy} onClick={download}>Export depth-guided input</button></div>
    <label>Register a generated grove <input type="file" accept=".spz" onChange={e=>choose(e.target.files?.[0])}/></label>
    {result==="ready" && <details><summary>Register position and scale</summary>
      {([["east","East (m)"],["up","Height (m)"],["south","South (m)"],["yaw","Yaw (°)"],["scale","Scale"]] as const).map(([k,label]) =>
        <label key={k}>{label} <input type="number" step={k==="yaw"?1:0.1} min={k==="scale"?0.01:undefined} value={align[k]}
          onChange={e=>{const n=e.target.valueAsNumber; if (Number.isFinite(n)&&(k!=="scale"||n>0)) setAlign(a=>({...a,[k]:n}));}}/></label>)}
    </details>}
    <output aria-live="polite">{result==="loading" ? "Reading the local splat…" : result==="error" ? "This splat could not be decoded. The authored grove is available." : result==="ready" ? file?.name+" registered. " : ""}{status}</output>
  </div>;
}
