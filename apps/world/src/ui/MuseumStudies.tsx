import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { db, cite } from "../content";

function Scan({ accession, title }: {accession:string;title:string}) {
  const panel=useRef<HTMLDivElement>(null);
  const turn=useRef<(angle:number)=>void>(()=>{});
  const [state,setState]=useState<"loading"|"ready"|"error">("loading");
  useEffect(()=>{
    const host=panel.current!;
    let live=true;
    let renderer: THREE.WebGLRenderer;
    try {renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});}
    catch {setState("error");return;}
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
    host.appendChild(renderer.domElement);
    const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(34,1,0.05,12);
    camera.position.set(0.7,0.24,1.95);
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.enablePan=false; controls.minDistance=0.95; controls.maxDistance=3.4;
    scene.add(new THREE.HemisphereLight(0xfff7e7,0x928575,1.8));
    const light=new THREE.DirectionalLight(0xffecd4,2.3);
    light.position.set(-2,3,3); scene.add(light);
    const draw=()=>renderer.render(scene,camera);
    controls.addEventListener("change",draw);
    const observer=new ResizeObserver(()=>{
      const w=host.clientWidth,h=host.clientHeight;
      if (!w||!h) return;
      renderer.setSize(w,h);camera.aspect=w/h;camera.updateProjectionMatrix();draw();
    });
    observer.observe(host);
    function release(model:THREE.Object3D) {
      model.traverse(node=>{
        if (!(node instanceof THREE.Mesh)) return;
        node.geometry.dispose();
        for(const m of Array.isArray(node.material)?node.material:[node.material]) {
          for(const t of Object.values(m)) if(t instanceof THREE.Texture) t.dispose();
          m.dispose();
        }
      });
    }
    let model:THREE.Object3D|undefined;
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(import.meta.env.BASE_URL+"sculpture/"+accession+".glb",g=>{
      if(!live){release(g.scene);return;}
      model=g.scene;scene.add(model);
      turn.current=angle=>{model!.rotation.y+=angle;draw();};
      controls.update();draw();setState("ready");
    },undefined,()=>{if(live)setState("error");});
    return ()=>{live=false;observer.disconnect();controls.dispose();if(model)release(model);
      renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
  },[accession]);
  return <>
    <div className="museum-view" role="img" aria-label={title+" in three dimensions"} ref={panel}/>
    <div aria-live="polite">{state==="loading"?"Loading the museum scan…":state==="error"?"The scan could not open. The catalogue and photograph are available below.":""}</div>
    {state==="ready" && <div className="field-actions">
      <button onClick={()=>turn.current(-Math.PI/6)}>Rotate left</button>
      <button onClick={()=>turn.current(Math.PI/6)}>Rotate right</button>
    </div>}
  </>;
}

export function MuseumStudies(){
  const [open,setOpen]=useState("");
  const claims=db.claims.filter(c=>c.property==="spireComparison");
  return <section className="field-article"><h3>What could have crowned Temple 3?</h3>
    <p>Two later objects from Bihar preserve different ways of finishing a tower. The summit at Nālandā remains uncertain.</p>
    {claims.map(c=>{
      const v=c.value as {accession:string;title:string;date:string;comparison:string};
      const source=cite(c.evidence[0]);
      return <article key={c.id} className="museum-object">
        <h4>{v.title}</h4><p className="museum-meta">{v.date} · Cleveland Museum of Art · {v.accession}</p>
        {open===v.accession?<Scan key={v.accession} accession={open} title={v.title}/>:
        <img loading="lazy" className="museum-photo" src={import.meta.env.BASE_URL+"sculpture/"+v.accession+".jpg"} alt={source.text}/>}
        <div className="field-actions"><button aria-expanded={open===v.accession} onClick={()=>setOpen(open===v.accession?"":v.accession)}>
          {open===v.accession?"Return to photograph":"Inspect in 3D"}</button></div>
        <p>{v.comparison}</p><small>Regional analogy · Draft interpretation · CC0</small>{" · "}
        <a href={source.url} target="_blank" rel="noreferrer">Museum record ↗</a>
      </article>;
    })}
  </section>;
}
