import {headVessel,steadyJar} from "./carrier";
import {attention} from "./attention";
import {contactSound} from "../sim/audio";
import {useJourney} from "../sim/journey";
import {rigFor} from "./kinematics";
import { floorContacts } from "./floorContacts";
import { blendClips, poseLayer, stride } from "./residentMotion";
import { outfit } from "./drape";
import { clothStrip } from "./garments";
import { Suspense, useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { type RootState, useFrame, useLoader } from "@react-three/fiber";
import { perfEnabled, timeSection } from "../perf/probe";
import { GLTFLoader, type GLTF } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { Safe } from "./Safe";
import { getResidentWorld, LIVE } from "./People";
import { boundBook, fitGarment, leafBundleMaterial, relaxSwingFeet } from "./garments";
import { waterStage } from "./terrain";
import { useStore } from "../store";
import { acceleratedRaycast, computeBoundsTree } from "three-mesh-bvh";

/**
 * The people near you, as rigged and animated human bodies: seven CC0 MakeHuman bodies (young, adult, old, heavy,
 * labourer, East Asian, boy) with skin, eyes, brows and hair, dressed in the robes and sharing one skeleton, animated
 * with the clips authored on the CC0 Quaternius mannequin (tools/blender/build_humans.py and build_people.py).
 * Everyone further away stays a light instanced figure (People.tsx). Positions, headings, gaze and greetings come
 * from the shared behaviour layer.
 */
export function usePeopleModel() {
  return useLoader(GLTFLoader, `${import.meta.env.BASE_URL}people/people.glb`, (loader) => loader.setMeshoptDecoder(MeshoptDecoder));
}
const BUDGET = {
  low: { bodies: 6, range: 15 },
  medium: { bodies: 16, range: 28 },
  high: { bodies: 40, range: 45 },
};
export const MODEL_H = 1.726; // the bodies' height; people are scaled to their own height (~1.62 m)
const VARIANTS = 7;
/** Which body a person has: boys for the lay pupils, the old for elders, East Asian faces for some pilgrims,
 *  labourers for servants and villagers, otherwise a mix of young, adult and heavier men. */
function bodyFor(a: { role?: string; age?: number; lay?: boolean } | undefined, i: number) {
  const r = a?.role;
  if (r === "manava") return 6;
  if ((a?.age ?? 0) > 0.75 || r === "sthavira") return 2;
  if (r === "novice") return 1;
  if (r === "pilgrim") return i % 2 ? 0 : 5;
  if (r === "pureMan" || r === "villager") return i % 4 ? 4 : 3;
  if (r === "upadhyaya") return i % 2 ? 3 : 0;
  return [0, 1, 3, 0, 1, 4][i % 6];
}
/** The average colour of a skin texture (linear), measured once: each person's skin colour divided by it gives the
 *  tint that makes the textured skin come out at that person's colour, with the texture's own detail. */
const texMeans = new Map<string, THREE.Color>();
function texMean(tex: THREE.Texture | null): THREE.Color {
  if (!tex) return new THREE.Color(1, 1, 1);
  let c = texMeans.get(tex.uuid);
  if (c) return c;
  const cv = document.createElement("canvas");
  cv.width = cv.height = 32;
  const x = cv.getContext("2d")!;
  x.drawImage(tex.image as CanvasImageSource, 0, 0, 32, 32);
  const d = x.getImageData(0, 0, 32, 32).data;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
  const n = d.length / 4;
  c = new THREE.Color().setRGB(r / n / 255, g / n / 255, b / n / 255, THREE.SRGBColorSpace);
  texMeans.set(tex.uuid, c);
  return c;
}

type Clip = "Idle_Loop" | "Idle_Talking_Loop" | "Walk_Loop" | "Walk_Formal_Loop" | "Interact" | "SitCross" | "SitTalk" | "SitLow" | "Anjali"
  | "Sweep" | "WalkHeadPot" | "WalkBook" | "Toothwood" | "Write" | "Bow" | "WalkLamp" | "WalkElder" | "IdleElder" | "Fixing_Kneeling" | "Crouch_Idle_Loop";
/** The things a person carries in each action (meshes bound to a hand or the head in people.glb). */
const PROPS: Partial<Record<Clip, string[]>> = {
  Sweep: ["Broom"], WalkHeadPot: ["HeadPot"], WalkBook: ["Book"], Toothwood: ["Stick"], Write: ["Leaf", "Stylus"], WalkLamp: ["Lamp", "LampFlame"],
};
const ALL_PROPS = ["Broom", "HeadPot", "Book", "Stick", "Leaf", "Stylus", "Lamp", "LampFlame", "LapBook"];
const STUDY = new Set(["rest", "forenoonLecture", "afternoonLecture", "vinayaExam"]);
const KNEEL = new Set(["cooking", "washRobes", "fieldWork"]);

/** What a person is doing, as an animation clip: by activity first, then by role, age and pose. */
function clipFor(pose: string, act: string, a: { lay?: boolean; role?: string; age?: number } | undefined, greeting: boolean, talking: boolean): Clip {
  const old = (a?.age ?? 0) > 0.75;
  if (pose === "walk") {
    if (act === "sweeping") return "Sweep";
    if (act === "carryWater" || act === "porter") return "WalkHeadPot";
    if (act === "lighting") return "WalkLamp";
    if (act === "attendTeacher" || !a?.lay && (act === "forenoonLecture" || act === "afternoonLecture" || act === "vinayaExam" || act === "rest")) return old ? "WalkElder" : "WalkBook";
    if (old) return "WalkElder";
    return a?.lay ? "Walk_Loop" : "Walk_Formal_Loop";
  }
  if (pose === "sit") {
    if (act === "meal") return "SitLow";
    if (act === "copying") return "Write";
    return talking ? "SitTalk" : "SitCross";
  }
  if (greeting) return "Anjali";
  if (act === "toothwood") return "Toothwood";
  if (act === "sweeping") return "Sweep";
  if (KNEEL.has(act)) return "Fixing_Kneeling";
  if (act === "drawWater" || act === "porter") return "Crouch_Idle_Loop";
  if (act === "worship") return "Bow";
  if (act === "imageBathing" || act === "lighting") return "Interact";
  if (talking) return "Idle_Talking_Loop";
  return old ? "IdleElder" : "Idle_Loop";
}

export interface Slot {
  root: THREE.Object3D; mixer: THREE.AnimationMixer; actions: Map<string, THREE.AnimationAction>; current: string;
  agent: number; blend: ReturnType<typeof blendClips>; layer: ReturnType<typeof poseLayer>; pace: number; mats: Record<string, THREE.MeshStandardMaterial>; sash: THREE.Object3D[];
  props: Record<string, THREE.Object3D>; bodies: THREE.Object3D[][]; hair: (THREE.Object3D | null)[]; skin: THREE.MeshStandardMaterial[];
  last: THREE.Vector3; drape: ReturnType<typeof clothStrip>; sway: { uSway: { value: number }; uPhase: { value: number }; uFold: {value:THREE.Vector3} };
  gaze: ReturnType<typeof attention>;
  ik: ReturnType<typeof rigFor>;
  outfit: ReturnType<typeof outfit>;
  feet: [THREE.Bone,THREE.Bone][];
  /** animation time not yet applied, and a frame counter, for people animated at half rate far away */
  pending: number; tick: number;
  meshes: THREE.Mesh[];
}

/** Show one of the bodies, its skin texture tinted toward the person's own colour (East Asian skin less so); hair
 *  for lay people only (monks and novices are shaven); the upper robe unless a working servant. */
export function wear(s: Slot, b: number, skin: THREE.Color, lay: boolean, upper: boolean) {
  s.bodies.forEach((list, k) => { for (const o of list) o.visible = k === b; });
  const eye=s.bodies[b].find(m=>m.name.startsWith("Eyes_")) as THREE.Mesh|undefined;
  if(eye){
    const g=eye.geometry;
    if(!g.boundingBox)g.computeBoundingBox();
    s.gaze.fit(g.boundingBox!.getSize(new THREE.Vector3()),g.boundingBox!.max);
  }
  const m = s.skin[b];
  if (m) {
    const mean = texMean(m.map), k = 1.24;
    const tint = new THREE.Color(Math.min(4, (skin.r * k) / mean.r), Math.min(4, (skin.g * k) / mean.g), Math.min(4, (skin.b * k) / mean.b));
    if (b === 5) tint.lerp(new THREE.Color(1, 1, 1), 0.65); // East Asian pilgrims keep a lighter skin
    m.color.copy(tint);
  }
  for (const m of s.sash) m.visible = m.name.endsWith(`_V${b}`) && upper;
  s.outfit.dress(!lay && upper,b,Math.max(0,s.agent));
  if (!lay && upper) for(const part of s.bodies[b]) {
    if (/^(Sash|Robe)_/.test(part.name)) part.visible=false;
  }
  const h = s.hair[b];
  if (h) h.visible = lay;
}

export function makeSlot(gltf: GLTF, close=false): Slot {
  const gaze=attention();
  const root = SkeletonUtils.clone(gltf.scene);
  const mats: Record<string, THREE.MeshStandardMaterial> = {};
  const sway = { uSway: { value: 0 }, uPhase: { value: 0 }, uFold:{value:new THREE.Vector3()} };
  const sash: THREE.Object3D[] = [];
  const props: Record<string, THREE.Object3D> = {};
  const bodies: THREE.Object3D[][] = Array.from({ length: VARIANTS }, () => []);
  const hair: (THREE.Object3D | null)[] = Array(VARIANTS).fill(null);
  const skin: THREE.MeshStandardMaterial[] = Array(VARIANTS);
  root.traverse((o) => {
    if (ALL_PROPS.includes(o.name)) { props[o.name] = o; o.visible = false; }
    const v = /_V(\d)$/.exec(o.name);
    if (v && (o as THREE.Mesh).isMesh) { bodies[+v[1]].push(o); o.visible = false; if (o.name.startsWith("Hair")) hair[+v[1]] = o; }
    const m = o as THREE.SkinnedMesh;
    if (!m.isMesh) return;
    // eyes, brows and the lamp flame sit inside the head or glow: they add nothing to a shadow but a draw call each
    m.castShadow = !/^(Eyes|Brows)_V\d$|^LampFlame$/.test(m.name); m.receiveShadow = true; m.frustumCulled = false;
    m.userData.people = true;
    const list = Array.isArray(m.material) ? m.material : [m.material];
    const cloned = list.map((mm) => {
      const name = mm.name;
      const c = (mats[name] ??= (mm as THREE.MeshStandardMaterial).clone());
      if (name === "Robe" || name === "Sash") { c.roughness = 0.95; c.side = THREE.DoubleSide; }
      // eyebrows and hair are alpha-textured cards: cut them out rather than sort them
      if (name.startsWith("Brow") || name.startsWith("HairTex")) { c.transparent = false; c.alphaTest = 0.45; c.depthWrite = true; c.side = THREE.DoubleSide; }
      if (name.startsWith("Skin")) { c.roughness=0.86; c.envMapIntensity=0.78; c.userData.base=c.color.clone();
        // Tame the near-white highlights on palms and soles in the body atlas.
        c.onBeforeCompile=sh=>{
          sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying float vExtremity;")
            .replace("#include <begin_vertex>","#include <begin_vertex>\nfloat belt=smoothstep(.75,.88,position.y)*(1.-smoothstep(1.045,1.09,position.y))*(1.-smoothstep(.195,.26,abs(position.x))); transformed.xz*=1.-belt*.155;vExtremity=max(1.-smoothstep(.09,.17,position.y),smoothstep(.63,.73,abs(position.x)));");
          sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying float vExtremity;")
            .replace("#include <color_fragment>","#include <color_fragment>\ndiffuseColor.rgb/=1.+vExtremity*max(diffuseColor.r-.22,0.)*2.6;");
        };
      }
      if (name.startsWith("Skin") || name==="EyeTex") gaze.material(c,name==="EyeTex");
      if (name === "Leaf") { c.color.set("#ad8852"); c.roughness=0.96; c.envMapIntensity=0.28; }
      if ((name === "Robe" || name === "Sash") && !c.userData.sway) {
        // the lower robe swings at the hem with each step (bind-pose offset, carried by the skinning)
        c.userData.sway = true;
        c.onBeforeCompile = (sh) => {
          sh.uniforms.uSway = sway.uSway; sh.uniforms.uPhase = sway.uPhase; sh.uniforms.uFold=sway.uFold;
          sh.vertexShader = sh.vertexShader
            .replace("#include <common>", "#include <common>\nuniform float uSway, uPhase; uniform vec3 uFold; varying vec2 vWeave;")
            .replace("#include <skinning_vertex>", `
              float hem = clamp((0.8 - position.y) / 0.6, 0.0, 1.0);
              vWeave=vec2(position.x+position.z*0.63,position.y);
              hem *= hem;
              float row=hem*3.0;
              transformed.x+=mix(mix(0.0,uFold.x,clamp(row,0.0,1.0)),uFold.y,clamp(row-1.0,0.0,1.0))*(1.0-clamp(row-2.0,0.0,1.0))+uFold.z*clamp(row-2.0,0.0,1.0);
              transformed.z += uSway * 0.055 * hem * sin(uPhase * 2.0 + position.x * 5.0);
              transformed.x += uSway * 0.03 * hem * sin(uPhase * 2.0 + 1.57);
              #include <skinning_vertex>`);
          sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec2 vWeave;")
            .replace("#include <color_fragment>",`#include <color_fragment>
               vec2 yarn=vWeave*vec2(1100.,930.);
               vec2 amp=1.-smoothstep(vec2(0.45),vec2(2.8),fwidth(yarn));
               diffuseColor.rgb*=1.+dot(cos(yarn)*amp,vec2(.021,.018));`);
        };
      }
      return c;
    });
    m.material = Array.isArray(m.material) ? cloned : cloned[0];
    if (/^(Robe|Sash)_V\d$/.test(m.name)) m.geometry=fitGarment(m.geometry,m.name.startsWith("Sash"));
    if (m.name==="Book" || m.name==="LapBook") {
      m.geometry=boundBook(m.geometry);
      if (m.geometry.hasAttribute("folioFrame")) m.material=leafBundleMaterial();
    }
    if (list.some((mm) => mm.name === "Sash")) sash.push(m);
    if (v && m.name.startsWith("Body")) skin[+v[1]] = m.material as THREE.MeshStandardMaterial;
  });
  if(props.HeadPot){
    const pot=new THREE.Mesh(headVessel(),mats.CarryJar=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.79}));
    pot.userData.people=true;pot.visible=false;pot.receiveShadow=pot.castShadow=true;
    root.add(pot);props.HeadPot=pot;
  }
  const robes=outfit(root,mats,close);
  // every mesh of the person, for the crowd's culling (see cullAsOne)
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => { if ((o as THREE.Mesh).isMesh && o.userData.people) meshes.push(o as THREE.Mesh); });
  // body, robes and props are all bound to the same rig: let them share one skeleton, so its bone matrices are
  // computed once per person per frame instead of once per mesh
  let shared: THREE.Skeleton | null = null;
  root.traverse((o) => {
    const sm = o as THREE.SkinnedMesh;
    if (!sm.isSkinnedMesh) return;
    if (!shared) { shared = sm.skeleton; return; }
    const sk = sm.skeleton;
    const same = sk.bones.length === shared.bones.length && sk.bones.every((b, i) => b === shared!.bones[i]) && sk.boneInverses.every((m, i) => m.equals(shared!.boneInverses[i]));
    if (same) sm.skeleton = shared;
  });
  const mixer = new THREE.AnimationMixer(root);
  const actions = new Map(gltf.animations.map((c) => [c.name, mixer.clipAction(c)]));
  root.visible = false;
  const feet: [THREE.Bone,THREE.Bone][]=[];
  for (const side of ["l","r"]) {
    const ankle=root.getObjectByName("foot_"+side), ball=root.getObjectByName("ball_"+side);
    if (ankle instanceof THREE.Bone && ball instanceof THREE.Bone) feet.push([ankle,ball]);
  }
  return { root, mixer, actions, gaze, ik:rigFor(root), outfit:robes, current:"", agent:-1, blend:blendClips(), layer:poseLayer(root), pace:0, mats, sash, drape:clothStrip(), last:new THREE.Vector3(), sway, props, bodies, hair, skin, feet, pending:0, tick:0, meshes };
}

/** Preserve stride phase between carries. A talk/listen transition should
 * never restart the whole seated pose, or repeat half a greeting. */
export function transition(s: Slot, clip: string, index: number) {
  const next = s.actions.get(clip)!;
  if (clip === s.current) return next;
  const prev = s.actions.get(s.current);
  const seated = (key: string) => key.startsWith("Sit") || key === "Write";
  const sameWalk = clip.startsWith("Walk") && s.current.startsWith("Walk");
  const duration = !prev ? 0 : seated(clip) !== seated(s.current) ? 0.84 : sameWalk ? 0.19 : 0.34;
  s.blend.start(next, duration);
  if (prev && sameWalk) next.time = prev.time / prev.getClip().duration * next.getClip().duration;
  if (!prev && clip !== "Anjali") next.time = (index * 0.737) % next.getClip().duration;
  s.current = clip;
  return next;
}

export function groundFeet(s: Slot, point: THREE.Vector3, weight: number) {
  let lowest = Infinity;
  for (const [foot, ball] of s.feet) {
    lowest = Math.min(lowest, foot.getWorldPosition(point).y - 0.073 * s.root.scale.y,
      ball.getWorldPosition(point).y);
  }
  const lift = THREE.MathUtils.clamp(s.root.position.y - lowest, -0.045, 0.045);
  s.root.position.y += lift * weight;
}

export function disposeSlot(slot: Slot, detach=true) {
  slot.outfit.dispose();
  slot.layer.restore();
  slot.mixer.stopAllAction();
  slot.current = "";
  // Strict Mode reinstalls effects on the same memoized actor. Keep its action bindings.
  if(detach) slot.mixer.uncacheRoot(slot.root);
  Object.values(slot.mats).forEach((mat) => mat.dispose());
  const skeletons = new Set<THREE.Skeleton>();
  slot.root.traverse((obj) => {
    if ((obj as THREE.SkinnedMesh).isSkinnedMesh) skeletons.add((obj as THREE.SkinnedMesh).skeleton);
  });
  for (const skeleton of skeletons) skeleton.dispose();
  if(detach) slot.root.removeFromParent();
}

/**
 * Cull a person as one sphere about the waist (arms, props and sitting legs fit inside), so a body behind you is
 * skipped by the camera pass but still drawn into the shadow map when its shadow falls in view. three tests
 * `boundingSphere` in each mesh's own space and the rig's mesh nodes carry their own transforms, so the sphere is
 * written once through each mesh's offset from the person's root; it then follows the root wherever they walk.
 * Only the crowd does this: the avatar and the library readers keep three's default bounds.
 */
function cullAsOne(s: Slot) {
  s.root.updateMatrixWorld(true);
  const rootInv = s.root.matrixWorld.clone().invert(), toMesh = new THREE.Matrix4();
  for (const m of s.meshes) {
    toMesh.multiplyMatrices(rootInv, m.matrixWorld).invert();
    (m as THREE.SkinnedMesh).boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.55).applyMatrix4(toMesh);
    m.frustumCulled = true;
    m.userData.crowd = true;
  }
}

/**
 * Building meshes ready for line-of-sight tests: each needs a BVH, or a single ray brute-forces every triangle (the
 * campus is ~1.6 M; that made each re-pick cost ~50 ms on Finest). The walker builds them all when you start walking;
 * until then they are built here one mesh per idle moment, and only finished ones are tested.
 */
function sightBlockers(scene: THREE.Object3D, ready: THREE.Mesh[]) {
  const todo: THREE.Mesh[] = [];
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.userData.entityId || !m.visible) return;
    if ((m.geometry as any).boundsTree) { m.raycast = acceleratedRaycast; ready.push(m); } else todo.push(m);
  });
  let cancelled = false;
  const idle = (cb: () => void) => ("requestIdleCallback" in window ? requestIdleCallback(cb) : setTimeout(cb, 50));
  const next = () => {
    if (cancelled) return;
    const m = todo.pop();
    if (!m) return;
    const g = m.geometry as any;
    if (!g.boundsTree) computeBoundsTree.call(g);
    m.raycast = acceleratedRaycast;
    ready.push(m);
    idle(next);
  };
  idle(next);
  return () => { cancelled = true; };
}

export function Crowd() {
  return <Safe name="detailed population"><Suspense fallback={null}><DetailedCrowd /></Suspense></Safe>;
}

function DetailedCrowd() {
  const waterLevel=useStore(s=>waterStage(s.dayOfYear));
  const gltf = usePeopleModel();
  const quality = useStore((s) => s.quality);
  const mode = useStore((s) => s.mode);
  const slots = useMemo<Slot[]>(() => [], [gltf]);
  const group = useRef<THREE.Group>(null!);
  const contacts = useMemo(() => floorContacts(BUDGET.high.bodies), []);
  useEffect(() => () => contacts.dispose(), [contacts]);
  const lastAssign = useRef(0);
  const previousWorld = useRef<unknown>(null);
  const obstacles = useRef<THREE.Mesh[]>([]);
  const stopBlockers = useRef<() => void>(() => {});
  useEffect(() => () => stopBlockers.current(), []);
  const visibility = useMemo(() => ({eye:new THREE.Vector3(), ndc:new THREE.Vector3(), direction:new THREE.Vector3(), ray:new THREE.Raycaster()}),[]);
  const gait = useMemo(()=>({v:Array.from({length:4},()=>new THREE.Vector3()),q:Array.from({length:3},()=>new THREE.Quaternion())}),[]);
  useEffect(() => {
    return () => {
      slots.splice(0).forEach(s=>disposeSlot(s));
      LIVE.detailed.clear();
    };
  }, [slots]);

  const colour = (s: Slot, i: number) => {
    const a = getResidentWorld()?.agents[i];
    if (!a) return;
    s.mats.Robe?.color.copy(a.robe);
    s.mats.Sash?.color.copy(a.lay ? a.robe : a.robe.clone().multiplyScalar(0.82));
    wear(s, bodyFor(a, i), a.skin, !!a.lay, a.role !== "pureMan" && a.role !== "villager");
    s.root.scale.setScalar((a.height * 1.62) / MODEL_H);
    s.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.userData.agent = i; });
  };

  useFrame((state, dt) => {
    const t0 = perfEnabled ? performance.now() : 0;
    updateCrowd(state, dt);
    if (perfEnabled) timeSection("crowd", performance.now() - t0);
  });
  const updateCrowd = ({ camera, clock, scene }: RootState, dt: number) => {
    const story=useJourney.getState();
    if(story.active && story.paused)dt=0;
    const world = getResidentWorld();
    if (previousWorld.current !== world) {
      previousWorld.current = world;
      for (const slot of slots) { slot.agent = -1; slot.root.visible = false; }
      LIVE.detailed.clear();
      lastAssign.current = -1;
      stopBlockers.current();
      obstacles.current=[];
      stopBlockers.current = sightBlockers(scene, obstacles.current);
    }
    contacts.mesh.count = 0;
    const n = LIVE.n;
    if (!n || mode === "plan") { for (const s of slots) s.root.visible = false; LIVE.detailed.clear(); return; }
    const t = clock.elapsedTime;
    // re-pick the nearest visible people a few times a second, keeping current assignments where possible
    if (LIVE.reset || t - lastAssign.current > (story.active ? .16 : .26)) {
      const p0 = perfEnabled ? performance.now() : 0;
      lastAssign.current = t;
      const near: [number, number][] = [];
      const selected = useStore.getState().person;
      const {eye,ndc,direction,ray} = visibility;
      // A directed camera can move before projection matrices are updated by the renderer.
      camera.updateMatrixWorld();
      ray.firstHitOnly=true;
      for (let i = 0; i < n; i++) {
        if (LIVE.pose[i] === "hidden") continue;
        const d = Math.hypot(LIVE.x[i] - camera.position.x, LIVE.z[i] - camera.position.z);
        // Keep an assigned body through a small margin to avoid swapping silhouettes at every pass.
        const retained = LIVE.detailed.has(i) ? 1.6 : 0;
        if (d > BUDGET[quality].range+retained || Math.abs(LIVE.y[i]-camera.position.y)>12) continue;
        eye.set(LIVE.x[i],LIVE.y[i]+(LIVE.pose[i]==="sit"?0.9:1.42),LIVE.z[i]);
        ndc.copy(eye).project(camera);
        const inView = Math.abs(ndc.x)<1.14 && Math.abs(ndc.y)<1.16 && ndc.z<1 && ndc.z>-1;
        // A nearby silhouette must not turn into the far proxy as a
        // door edge touches its sight ray, or while crossing the view edge.
        const foreground=d<8 && Math.abs(LIVE.y[i]-camera.position.y)<2.85;
        const passing=story.active && LIVE.act[i]==="porter" && d<15;
        if(foreground || passing){
          near.push([d-95+(inView?0:7)-retained-(selected===i?12:0),i]);
          continue;
        }
        let penalty = inView ? 0 : 34;
        if (inView) {
          direction.subVectors(eye,camera.position);
          ray.far = direction.length()-0.2;
          ray.set(camera.position,direction.normalize());
          if (ray.intersectObjects(obstacles.current,false).length) penalty=55;
        }
        near.push([d+penalty-retained-(selected===i?8:0),i]);
      }
      near.sort((p, q) => p[0] - q[0]);
      const capacity = Math.max(BUDGET[quality].bodies,story.active ? 10:0);
      while (slots.length > capacity) disposeSlot(slots.pop()!);
      const desired = near.slice(0, capacity);
      const growTo = Math.min(desired.length, slots.length + (story.active?4:2));
      while (slots.length < growTo) {
        const slot = makeSlot(gltf);
        cullAsOne(slot);
        group.current.add(slot.root);
        slots.push(slot);
      }
      const want = new Set(desired.slice(0, slots.length).map(([, i]) => i));
      const free: Slot[] = [];
      for (const s of slots) if (s.agent < 0 || !want.has(s.agent)) { s.agent = -1; s.root.visible = false; free.push(s); } else want.delete(s.agent);
      for (const i of want) {
        const s = free.pop();
        if (!s) break;
        s.layer.restore();
        s.mixer.stopAllAction();
        s.pace = 0;
        s.drape.reset(); s.agent = i; s.current = ""; s.pending = 0; colour(s, i);
        s.last.set(LIVE.x[i], LIVE.y[i], LIVE.z[i]);
      }
      LIVE.detailed = new Set(slots.filter((s) => s.agent >= 0).map((s) => s.agent));
      if (perfEnabled) timeSection("crowd-pick", performance.now() - p0);
    }
    const agents = world?.agents;
    for (const s of slots) {
      const i = s.agent;
      if (i < 0) continue;
      const pose = LIVE.pose[i], act = LIVE.act[i];
      if (pose === "hidden") { s.root.visible = false; continue; }
      const fresh = LIVE.reset || !s.root.visible;
      if (fresh) {
        s.layer.restore();
        s.mixer.stopAllAction();
        s.drape.reset();
        s.current = ""; s.pending = 0; s.pace = 0;
        s.last.set(LIVE.x[i], LIVE.y[i], LIVE.z[i]);
      }
      s.root.visible = true;
      s.root.position.set(LIVE.x[i], LIVE.y[i], LIVE.z[i]);
      s.root.rotation.set(0, LIVE.heading[i], 0);
      // real ground speed this frame (the clock may run fast) sets the walk cadence
      const v = Math.hypot(s.last.x - LIVE.x[i], s.last.z - LIVE.z[i]) / Math.max(dt, 1e-3);
      const walking = pose === "walk";
      const speed = Math.min(2, v / s.root.scale.x);
      if (!walking) s.pace = 0;
      else if (speed >= 0.005) s.pace = s.pace ? THREE.MathUtils.lerp(s.pace, speed, 1 - Math.exp(-dt * 12)) : speed;
      s.last.copy(s.root.position);
      const ag = agents?.[i];
      const washing = act === "bathing" && pose === "stand" && Math.sin(t * 0.22 + i) > -0.25;
      const clip = washing ? (waterLevel - LIVE.y[i] < 0.38 ? "Crouch_Idle_Loop" : "Interact")
        : clipFor(pose, act, ag, !!LIVE.greeting[i], !!LIVE.talking[i]);
      // props for this action; a book on the lap while studying or listening
      const show = PROPS[clip] ?? [];
      for (const k of ALL_PROPS) { const o = s.props[k]; if (o) o.visible = show.includes(k) || (k === "LapBook" && clip === "SitCross" && !ag?.lay && STUDY.has(act) && ag?.role !== "upadhyaya"); }
      const changed = clip !== s.current;
      if (changed) s.layer.restore();
      const cur = transition(s, clip, i);
      const gaitSpeed = stride(s.pace);
      cur.timeScale = walking && clip !== "Sweep" ? (speed >= 0.005 ? gaitSpeed.rate : 0) : 0.88 + ((i * 0.618034) % 1) * 0.24;
      // beyond ~20 m the pose is a few pixels tall: pose the skeleton every other frame (time still advances fully)
      s.pending += dt;
      const far = Math.hypot(LIVE.x[i] - camera.position.x, LIVE.z[i] - camera.position.z) > 20;
      const posed = fresh || changed || !far || (++s.tick & 1) === 0;
      if (posed) {
        s.layer.restore();
        s.blend.advance(s.pending);
        const halfCycle=cur.getClip().duration*.5, oldBeat=Math.floor(cur.time/halfCycle);
        s.mixer.update(s.pending);
        const weight = walking && clip !== "Sweep" ? cur.getEffectiveWeight() : 0;
        if(!fresh && !changed && !far && weight>.68 && oldBeat!==Math.floor(cur.time/halfCycle)
          && s.root.position.distanceToSquared(camera.position)<45){
          contactSound(s.root.position.y>.24?"brick":"earth",s.root.position,.68);
        }
        const ordinary = clip === "Walk_Formal_Loop" || clip === "Walk_Loop";
        const upright = ordinary ? (0.18 - 0.07 * (ag?.age ?? 0)) * weight : 0;
        s.gaze.update(story.active?story.time:t,i,LIVE.headYaw[i],LIVE.pitch[i]);
        s.layer.apply(LIVE.headYaw[i], LIVE.pitch[i], weight * gaitSpeed.shorten, upright);
        if (weight && s.feet.length === 2) {
          if (!far && !ag?.galleryHome) {
            s.ik.legs(cur.time/cur.getClip().duration, 1.333*(1-gaitSpeed.shorten), weight, i);
          } else relaxSwingFeet(s.feet,gait.v,gait.q);
          groundFeet(s, gait.v[0], weight);
        }
        if(clip==="WalkHeadPot")steadyJar(s.root,s.props.HeadPot,cur.getEffectiveWeight());
        s.outfit.update(s.pending,cur);
        s.pending = 0;
      }
      if (!far && act !== "bathing") contacts.shade(s.root, s.feet, LIVE.y[i], pose === "sit");
      if(!ag?.lay) continue; // the layered panels already carry the stride
      // hem swing follows the gait; a faint stir in the breeze otherwise
      s.sway.uSway.value += ((walking ? 1 : 0.12) - s.sway.uSway.value) * Math.min(1, dt * 3);
      s.sway.uPhase.value = walking ? (cur.time / cur.getClip().duration) * Math.PI * 2 : t * 0.8 + i;
      const folds=s.drape.advance(dt,LIVE.heading[i],walking?Math.sin(s.sway.uPhase.value*2):0);
      s.sway.uFold.value.set(folds[1],folds[2],folds[3]);
    }
    contacts.mesh.instanceMatrix.needsUpdate = true;
  };
  return <group ref={group}><primitive object={contacts.mesh} /></group>;
}
