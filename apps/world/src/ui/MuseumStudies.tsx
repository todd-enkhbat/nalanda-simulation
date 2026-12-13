import { specimen } from "../study/specimen";
import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { db, cite } from "../content";

export function Scan({ accession, title }: {accession:string;title:string}) {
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
    const flat=["open","closed","bowl","burner","flower"].includes(accession);
    camera.position.set(flat?.16:.53,flat?1.58:.34,flat?1.08:2.05);
    const controls=new OrbitControls(camera,renderer.domElement);
    controls.enablePan=false; controls.minDistance=0.68; controls.maxDistance=3.4;
    scene.add(new THREE.HemisphereLight(0xfff7e7,0x928575,1.8));
    const light=new THREE.DirectionalLight(0xffecd4,2.3);
    light.position.set(-2,3,3); scene.add(light);
    const rim=new THREE.DirectionalLight(0xffd293,1.55);
    rim.position.set(1,2,-3);scene.add(rim);
    const draw=()=>renderer.render(scene,camera);
    controls.addEventListener("change",draw);
    const observer=new ResizeObserver(()=>{
      const w=host.clientWidth,h=host.clientHeight;
      if (!w||!h) return;
      renderer.setSize(w,h);camera.aspect=w/h;camera.fov=THREE.MathUtils.radToDeg(2*Math.atan(.312/Math.min(1,camera.aspect)));camera.updateProjectionMatrix();draw();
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
    specimen(accession).then(asset=>{
      if(!live){release(asset);return;}
      model=asset;scene.add(asset);
      turn.current=angle=>{
        if(angle===0){asset.rotation.y=0;controls.reset();}
        else asset.rotation.y+=angle;
        draw();
      };
      controls.update();draw();setState("ready");
    }).catch(()=>{if(live)setState("error");});
    return ()=>{live=false;observer.disconnect();controls.dispose();if(model)release(model);
      renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();};
  },[accession]);
  return <>
    <div className="museum-view" role="img" aria-label={title+" in three dimensions"} ref={panel}/>
    <div aria-live="polite">{state==="loading"?"Loading the object…":state==="error"?"The object could not open. You can still read the catalogue.":""}</div>
    {state==="ready" && <div className="field-actions">
      <button onClick={()=>turn.current(-Math.PI/6)}>Rotate left</button>
      <button onClick={()=>turn.current(0)}>Reset view</button>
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
