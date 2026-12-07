import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { meshHeight, outsideSite, pondAt, padDist } from "./terrain";
import { useStore } from "../store";

/**
 * Animals of a 7th-century Bihar village round the monastery (atmosphere, CC0 Quaternius models retinted):
 * humped zebu cattle grazing the fields beyond the precinct, pariah dogs wandering the avenue, black kites wheeling
 * overhead. Each wanders between random goals with walk/idle clips.
 */
const load = (n: string) => new GLTFLoader().loadAsync(`${import.meta.env.BASE_URL}animals/${n}.glb`);
type G = Awaited<ReturnType<typeof load>>;
type AnimalModels = { zebu:G; dog:G; kite:G };
const ready = Promise.all([load("zebu"), load("dog"), load("kite")])
  .then(([zebu, dog, kite]) => ({ zebu, dog, kite }))
  .catch(error => { console.warn("Animal models could not be loaded", error); return null; });

type Beast = {
  root: THREE.Object3D; mixer: THREE.AnimationMixer; walk: THREE.AnimationAction; idle: THREE.AnimationAction;
  pos: THREE.Vector3; goal: THREE.Vector3; wait: number; speed: number; heading: number; walking: boolean; pick: () => THREE.Vector3;
};

function make(g: G, length: number, walkName: RegExp, idleName: RegExp, pos: THREE.Vector3, speed: number, pick: () => THREE.Vector3): Beast {
  const root = SkeletonUtils.clone(g.scene);
  const bb = new THREE.Box3().setFromObject(root), size = bb.getSize(new THREE.Vector3());
  root.scale.setScalar(length / Math.max(size.x, size.z));
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
  const mixer = new THREE.AnimationMixer(root);
  const clip = (re: RegExp) => mixer.clipAction(g.animations.find((a) => re.test(a.name)) ?? g.animations[0]);
  const walk = clip(walkName), idle = clip(idleName);
  idle.play(); idle.time = Math.random() * idle.getClip().duration;
  return { root, mixer, walk, idle, pos: pos.clone(), goal: pos.clone(), wait: Math.random() * 5, speed, heading: Math.random() * 6.28, walking: false, pick };
}

const rnd = (a: number, b: number) => a + Math.random() * (b - a);

export function Animals() {
  const [models, setModels] = useState<AnimalModels | null>(null);
  useEffect(() => {
    let active = true;
    ready.then(loaded => { if (active) setModels(loaded); });
    return () => { active = false; };
  }, []);
  return models ? <Herds {...models} /> : null;
}

function Herds({ zebu, dog, kite }: AnimalModels) {
  const mode = useStore((s) => s.mode);
  const beasts = useMemo(() => {
    const out: Beast[] = [];
    // cattle in two herds in the fields east and west of the precinct
    for (const [hx, hz] of [[300, -320], [-260, -420]]) {
      for (let i = 0; i < 6; i++) {
        const home = new THREE.Vector3(hx, 0, hz);
        const pick = () => { for (let k = 0; k < 20; k++) { const p = new THREE.Vector3(hx + rnd(-60, 60), 0, hz + rnd(-60, 60)); if (outsideSite(p.x, p.z) > 20 && !pondAt(p.x, p.z)) return p; } return home.clone(); };
        out.push(make(zebu, 2.3, /WalkSlow/, /Idle/, pick(), 0.6, pick));
      }
    }
    // dogs along the avenue in front of the monasteries
    for (let i = 0; i < 5; i++) {
      const pick = () => { for (let k = 0; k < 30; k++) { const p = new THREE.Vector3(rnd(-30, 20), 0, rnd(-320, 20)); if (padDist(p.x, p.z) > 2.5 && !pondAt(p.x, p.z)) return p; } return new THREE.Vector3(-10, 0, -40); };
      out.push(make(dog, 0.95, /Walk/, /Idle/, pick(), 1.1, pick));
    }
    return out;
  }, [zebu, dog]);
  const kites = useMemo(() => Array.from({ length: 6 }, (_, i) => {
    const root = SkeletonUtils.clone(kite.scene);
    const bb = new THREE.Box3().setFromObject(root), size = bb.getSize(new THREE.Vector3());
    root.scale.setScalar(1.5 / Math.max(size.x, size.z)); // ~1.5 m wingspan
    root.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = false; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(root);
    const fly = mixer.clipAction(kite.animations.find((a) => /Fly/.test(a.name)) ?? kite.animations[0]);
    fly.play(); fly.time = Math.random(); fly.timeScale = 0.35; // mostly soaring
    return { root, mixer, c: new THREE.Vector3(rnd(-120, 160), rnd(45, 90), rnd(-450, 60)), r: rnd(40, 110), w: rnd(0.08, 0.16) * (i % 2 ? 1 : -1), ph: rnd(0, 6.28) };
  }), [kite]);
  if (import.meta.env.DEV) (window as any).__animals = beasts;
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    for (const b of beasts) {
      if (b.walking) {
        const d = b.goal.clone().sub(b.pos); d.y = 0;
        const L = d.length();
        if (L < 0.3) { b.walking = false; b.wait = rnd(4, 14); b.walk.fadeOut(0.4); b.idle.reset().fadeIn(0.4).play(); }
        else {
          const want = Math.atan2(d.x, d.z);
          b.heading += Math.atan2(Math.sin(want - b.heading), Math.cos(want - b.heading)) * Math.min(1, dt * 3);
          b.pos.x += Math.sin(b.heading) * b.speed * dt; b.pos.z += Math.cos(b.heading) * b.speed * dt;
        }
      } else if ((b.wait -= dt) <= 0) {
        b.goal.copy(b.pick()); b.walking = true; b.idle.fadeOut(0.4); b.walk.reset().fadeIn(0.4).play();
      }
      b.root.position.set(b.pos.x, meshHeight(b.pos.x, b.pos.z), b.pos.z);
      b.root.rotation.y = b.heading;
      b.mixer.update(dt);
    }
    for (const k of kites) {
      const a = k.ph + t * k.w;
      k.root.position.set(k.c.x + Math.cos(a) * k.r, k.c.y + Math.sin(t * 0.2 + k.ph) * 4, k.c.z + Math.sin(a) * k.r);
      const sg = Math.sign(k.w);
      k.root.rotation.set(0, Math.atan2(-Math.sin(a) * sg, Math.cos(a) * sg), sg * -0.25); // along the circle, banked into the turn
      k.mixer.update(dt);
    }
  });
  if (mode === "plan") return null;
  return (
    <group>
      {beasts.map((b, i) => <primitive key={i} object={b.root} />)}
      {kites.map((k, i) => <primitive key={`k${i}`} object={k.root} />)}
    </group>
  );
}
