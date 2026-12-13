import {giveWay} from "../sim/traffic";
import {masonryBetween,refreshWalls} from "./occlusion";
import {useJourney,shot} from "../sim/journey";
import { residentClock } from "./Clock";
import { approach, glance, relativeAngle, turnBody } from "./residentMotion";
import {waterStage} from "./terrain";
import { farResidents } from "./farResidents";
import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { perfEnabled, timeSection } from "../perf/probe";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { type RootState, useFrame } from "@react-three/fiber";
import { buildStructures } from "../generate/structures";
import { buildWorld, heightAt, sample, type Sample, type Pose, type World } from "../sim/routine";
import type { ActivityId } from "../sim/activities";
import { conversationBeat } from "../sim/rounds";
import { useBathingRoute } from "../sim/useBathingRoute";
import { useStore } from "../store";
import { ME } from "./me";

/**
 * Everyone on campus, drawn as instanced figures. Dress (analogy/inferred): monks in ochre-to-maroon kāṣāya robes with
 * the upper robe over the left shoulder (Yijing: inside the monastery the shoulder need not be bared); lay servants and
 * pupils in white; shaven heads for monks and novices.
 *
 * Behaviour on top of the schedule: people turn their heads to look at a visitor who comes close, greet with joined
 * palms (añjali), step aside rather than be walked through, face one another when standing in a group, and gesture
 * while talking.
 */

const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);

/** Lower robe (antarvāsa) and body, hem to shoulders, with soft vertical folds; 1 unit ≈ 1 m for a 1.62 m adult. */
function robeGeo() {
  const prof = [[0.0, 0.07], [0.24, 0.07], [0.265, 0.12], [0.25, 0.3], [0.225, 0.6], [0.19, 0.92], [0.2, 1.12], [0.215, 1.27], [0.2, 1.35], [0.14, 1.42], [0.06, 1.45], [0, 1.45]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  const g = new THREE.LatheGeometry(prof, 28);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const a = Math.atan2(z, x);
    const fold = 1 + 0.06 * Math.sin(a * 9 + y * 2) * THREE.MathUtils.smoothstep(1.0 - y, 0.0, 0.7);
    p.setXYZ(i, x * fold, y, z * fold * 0.8);
  }
  g.computeVertexNormals();
  return g;
}
/** Upper robe (uttarāsaṅga) draped diagonally over the left shoulder and hanging in a fold down the back. */
function sashGeo() {
  const g = new THREE.CylinderGeometry(0.212, 0.236, 0.6, 18, 3, true, Math.PI * 0.15, Math.PI * 1.3).scale(1, 1, 0.8);
  g.rotateZ(0.42).translate(0.02, 1.06, 0);
  return g;
}
/** Head: skull, ears, nose and neck (+z is the face). */
function headGeo() {
  const skull = new THREE.SphereGeometry(0.1, 16, 12).scale(0.9, 1.08, 1);
  const earL = new THREE.SphereGeometry(0.025, 6, 5).scale(0.5, 1.2, 1).translate(-0.088, 0, -0.005);
  const earR = earL.clone().translate(0.176, 0, 0);
  const nose = new THREE.ConeGeometry(0.018, 0.045, 5).rotateX(Math.PI / 2).translate(0, -0.012, 0.1);
  const brow = new THREE.BoxGeometry(0.11, 0.015, 0.03).translate(0, 0.022, 0.085);
  const neck = new THREE.CylinderGeometry(0.045, 0.05, 0.12, 8).translate(0, -0.12, 0);
  return mergeGeometries([skull, earL, earR, nose, brow, neck].map(flat))!;
}
const EYES = mergeGeometries([-1, 1].map((sd) => new THREE.SphereGeometry(0.011, 6, 4).scale(1.4, 0.8, 0.6).translate(sd * 0.032, 0.012, 0.088)))!;
/** Woven cloth: faint warp/weft and a few long streaks, so robes are not flat colour (multiplies the instance colour). */
function clothTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#e8e8e8"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 2) { g.fillStyle = `rgba(0,0,0,${0.03 + Math.random() * 0.04})`; g.fillRect(i, 0, 1, 256); g.fillRect(0, i, 256, 1); }
  for (let k = 0; k < 40; k++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? "0,0,0" : "255,255,255"},${0.04 + Math.random() * 0.06})`; g.fillRect(Math.random() * 256, 0, 2 + Math.random() * 10, 256); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const ARM = mergeGeometries([new THREE.CapsuleGeometry(0.043, 0.46, 3, 8).translate(0, -0.27, 0), new THREE.SphereGeometry(0.045, 8, 6).scale(0.8, 1.2, 0.5).translate(0, -0.56, 0)].map(flat))!;
const LEG = mergeGeometries([new THREE.CapsuleGeometry(0.05, 0.48, 3, 8).translate(0, -0.29, 0), new THREE.BoxGeometry(0.08, 0.04, 0.2).translate(0, -0.58, 0.05)].map(flat))!;
const LAP = new THREE.SphereGeometry(1, 16, 10).scale(0.36, 0.13, 0.27).translate(0, 0.11, 0.08); // crossed legs under the robe
const CHAIR = new THREE.CylinderGeometry(0.2, 0.17, 0.18, 10).translate(0, 0.09, 0);
// Interpreted low timber preaching seat. The sitting surface is 0.45 m above the floor.
function teacherSeat() {
  const parts: THREE.BufferGeometry[] = [];
  function add(shape: THREE.BufferGeometry, color: string) {
    const c = new THREE.Color(color), n = shape.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    shape.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    parts.push(shape);
  }
  for (const x of [-0.57, 0.57]) for (const z of [-0.45, 0.45]) {
    add(new THREE.CylinderGeometry(0.064, 0.045, 0.39, 10).translate(x, 0.195, z), "#744a32");
  }
  for (const z of [-0.45, 0.45]) add(new THREE.BoxGeometry(1.22, 0.11, 0.075).translate(0,0.32,z), "#785039");
  for (const x of [-0.57, 0.57]) add(new THREE.BoxGeometry(0.075, 0.11, 0.95).translate(x,0.32,0), "#785039");
  for (let i = 0; i < 6; i++) {
    add(new THREE.BoxGeometry(1.38, 0.064, 0.185).translate(0,0.418,(i-2.5)*0.19), i % 2 ? "#94694a" : "#956444");
  }
  return mergeGeometries(parts)!;
}
const PULPIT = teacherSeat();
/** A palm-leaf manuscript open on the lap: leaves between two painted boards, string through the holes. */
const BOOK = mergeGeometries([
  new THREE.BoxGeometry(0.42, 0.03, 0.07).toNonIndexed(),
  new THREE.BoxGeometry(0.44, 0.012, 0.075).translate(0, -0.021, 0).toNonIndexed(),
])!;
const POT = new THREE.LatheGeometry([[0, 0], [0.1, 0.01], [0.15, 0.1], [0.13, 0.19], [0.06, 0.24], [0.06, 0.29], [0.075, 0.3]].map(([r, y]) => new THREE.Vector2(r, y)), 12);

/**
 * What the behaviour layer decided this frame, per agent, shared with the detailed (rigged) figures in Crowd.tsx:
 * the nearest people are drawn as animated characters and hidden here.
 */
export const LIVE = {
  n: 0, x: new Float32Array(0), y: new Float32Array(0), z: new Float32Array(0), heading: new Float32Array(0), headYaw: new Float32Array(0), pitch: new Float32Array(0), reset: false,
  pose: [] as string[], act: [] as string[], greeting: new Uint8Array(0), talking: new Uint8Array(0), detailed: new Set<number>(),
};

let residentWorld: World | null = null;
export const getResidentWorld = () => residentWorld;
export function nearbyResidents(x: number, z: number, range: number, floorY?: number) {
  const matches: { id: number; distance: number; act: ActivityId; pose: Pose }[] = [];
  if (!residentWorld || LIVE.n !== residentWorld.agents.length) return matches;
  for (let id = 0; id < LIVE.n; id++) {
    const pose = LIVE.pose[id] as Pose;
    if (!pose || pose === "hidden" || (floorY !== undefined && Math.abs(LIVE.y[id]-floorY) > 2)) continue;
    const distance = Math.hypot(LIVE.x[id]-x,LIVE.z[id]-z);
    if (distance <= range) matches.push({ id, distance, pose, act: LIVE.act[id] as ActivityId });
  }
  return matches.sort((a,b) => a.distance-b.distance);
}

/* behaviour tuning */
const LOOK = 8; // a person notices you within this distance (m)
const GREET = 2.6; // and greets you within this
const SPACE = 0.75; // personal space: they step aside rather than be walked through
const social = new Set<ActivityId>(["debate","attendTeacher","rest","pilgrimage","gate","forenoonLecture","afternoonLecture"]);

export function People() {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const structures = useMemo(() => buildStructures(), []);
  const bathingRoute = useBathingRoute(structures, year, dating);
  const waterLevel=useStore(s=>waterStage(s.dayOfYear));
  const world = useMemo(() => buildWorld(structures, year, undefined, bathingRoute, dating, waterLevel), [structures, year, dating, bathingRoute,waterLevel]);
  const n = world.agents.length;
  const K = ["chair", "robe", "sash", "lap", "head", "eyes", "armL", "armR", "legL", "legR", "pot", "book"] as const;
  type Part = (typeof K)[number];
  const refs = Object.fromEntries(K.map((k) => [k, useRef<THREE.InstancedMesh>(null!)])) as Record<Part, React.MutableRefObject<THREE.InstancedMesh>>; // eslint-disable-line
  const far=useMemo(()=>farResidents(Math.max(1,n)),[n]);
  useEffect(()=>()=>{far.mesh.dispose();far.mesh.geometry.dispose();(far.mesh.material as THREE.Material).dispose();},[far]);
  const geos = useMemo(() => ({ robe: robeGeo(), sash: sashGeo(), head: headGeo() }), []);
  const mats = useMemo(() => ({
    cloth: new THREE.MeshStandardMaterial({ roughness: 0.95, map: clothTexture() }),
    eye: new THREE.MeshStandardMaterial({ color: "#1a120c", roughness: 0.3 }),
    skin: new THREE.MeshStandardMaterial({ roughness: 0.55 }),
    seat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }),
    pot: new THREE.MeshStandardMaterial({ color: "#8a4a2a", roughness: 0.7 }),
    book: new THREE.MeshStandardMaterial({ color: "#d3b273", roughness: 0.8 }),
  }), []);
  // per-agent behaviour state
  const st = useMemo(() => ({
    headYaw: new Float32Array(n), pitch: new Float32Array(n), greetAt: new Float32Array(n).fill(-1e9), near: new Uint8Array(n), face: new Float32Array(n).fill(NaN),
    yieldX: new Float32Array(n), yieldZ: new Float32Array(n),
    partner: new Int32Array(n).fill(-1), pass: new Int8Array(n), clear:new Uint8Array(n), blocking:new Float32Array(n), lastPair: -1e9,
    delay: new Float64Array(n), previousHour: NaN, engaged: -1, encounterStart: 0,
  }), [world]);

  const palettes=useRef<Partial<Record<Part,Float32Array>>>({});
  // colours per instance
  useEffect(() => {
    const dark = new THREE.Color();
    world.agents.forEach((a, i) => {
      const sash = a.lay ? a.robe : dark.copy(a.robe).multiplyScalar(0.82);
      refs.robe.current.setColorAt(i, a.robe);
      refs.lap.current.setColorAt(i, a.robe);
      refs.sash.current.setColorAt(i, sash);
      refs.chair.current.setColorAt(i, new THREE.Color("#a07a44"));
      refs.pot.current.setColorAt(i, new THREE.Color("#ffffff"));
      refs.head.current.setColorAt(i, a.skin);
      refs.eyes.current.setColorAt(i, new THREE.Color("#ffffff"));
      refs.book.current.setColorAt(i, new THREE.Color("#ffffff"));
      // the upper robe covers the left arm of a monk
      refs.armL.current.setColorAt(i, a.lay ? a.skin : sash);
      refs.armR.current.setColorAt(i, a.skin);
      refs.legL.current.setColorAt(i, a.skin);
      refs.legR.current.setColorAt(i, a.skin);
    });
    for (const k of K) palettes.current[k]=refs[k].current.instanceColor?.array.slice() as Float32Array;
    (window as any).__people = world;
    (window as any).__live = LIVE;
    residentWorld = world;
    return () => { if (residentWorld === world) residentWorld = null; };
  }, [world]); // eslint-disable-line


  const T = useMemo(() => ({
    s: { pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 } as Sample,
    m: new THREE.Matrix4(), q: new THREE.Quaternion(), qb: new THREE.Quaternion(), qx: new THREE.Quaternion(), e: new THREE.Euler(),
    v: new THREE.Vector3(), o: new THREE.Vector3(), sc: new THREE.Vector3(), base: new THREE.Vector3(), X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0),
    samples: [] as Sample[],
  }), []);
  const ZERO = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);

  const firstFrame = useRef(true);
  useFrame((state, dt) => {
    const t0 = perfEnabled ? performance.now() : 0;
    updatePeople(state, dt);
    if (perfEnabled) timeSection("people", performance.now() - t0);
  });
  const updatePeople = ({ clock, camera, scene }: RootState, dt: number) => {
    if (firstFrame.current) {
      firstFrame.current = false;
      requestAnimationFrame(() => performance.mark("nalanda-first-walkable"));
    }
    const hour = residentClock.hour;
    const t = clock.elapsedTime;
    const { s, m, q, qb, qx, e, v, o, sc, base, X, Y } = T;
    const px = ME.eye.x, pz = ME.eye.z, py = ME.eye.y;
    const step = Math.min(dt, 0.1);
    const k = 1 - Math.exp(-step * 4);
    // positions of everyone this frame (for pairing people who stand together)
    if (T.samples.length !== n) {
      T.samples = Array.from({ length: n }, () => ({ pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 }));
    }
    const selected = useStore.getState().person;
    const elapsed = (hour-st.previousHour)*3600;
    const state = useStore.getState();
    const journey=useJourney.getState();
    const directed=journey.active && !journey.free;
    refreshWalls(scene,state.year+state.dating,t);
    const expected = state.playing ? step * state.speed * 60 : 0;
    const scrubbed = !Number.isFinite(elapsed) || elapsed < 0 || Math.abs(elapsed - expected) > 1;
    LIVE.reset = scrubbed;
    if (scrubbed) {
      st.delay.fill(0); st.pass.fill(0); st.blocking.fill(0); st.clear.fill(0); st.face.fill(NaN); st.near.fill(0); st.engaged = -1;
      st.greetAt.fill(-1e9); st.lastPair = -1e9;
      st.headYaw.fill(0); st.pitch.fill(0); st.yieldX.fill(0); st.yieldZ.fill(0);
    }
    st.previousHour = hour;
    if (st.engaged !== (selected??-1)) { st.engaged=selected??-1; st.encounterStart=t; }
    for (let i = 0; i < n; i++) {
      const s = T.samples[i], a = world.agents[i];
      const listening = i === selected && !scrubbed && t-st.encounterStart<16 && social.has(s.act)
        && s.pose!=="hidden" && Math.abs(s.pos.y+1.6-py)<1.9 && Math.hypot(s.pos.x-px,s.pos.z-pz)<4.5;
      if(!scrubbed && !journey.active && !listening && elapsed>0 && elapsed<.3 && s.pose==="walk"){
        // Smoothly borrow time from this leg. A blocked pair can only
        // hold briefly, even against a stationary or much slower walker.
        const queue=st.pass[i]===3;
        st.blocking[i]=Math.max(0,st.blocking[i]+(queue?elapsed:-elapsed*2));
        if(queue && st.blocking[i]<1.8 && st.delay[i]<9/3600){
          const loss=THREE.MathUtils.smoothstep(st.blocking[i],0,.32)*(1-THREE.MathUtils.smoothstep(st.blocking[i],1.26,1.8));
          st.delay[i]+=loss*elapsed/3600;
        }
      }
      if (listening) st.delay[i] += elapsed/3600;
      sample(a, hour-st.delay[i], s);
      if (journey.active && a.role==="novice" && s.pose==="sit" && Math.hypot(s.pos.x-shot.pupil.x,s.pos.z-shot.pupil.z)<.15) s.pose="hidden";
      if (listening && s.pose==="walk") { s.pose="stand"; s.walkPhase=0; }
    }
    // Recipients face a companion or nearby conversation. Moving people look ahead for oncoming traffic.
    if (t - st.lastPair > 0.28) {
      st.lastPair = t;
      // bucket everyone near the visitor into 3.5 m cells, so each person only looks at the nine cells around them
      const CELL = 3.5, cells = new Map<number, number[]>();
      const cellOf = (x: number, z: number) => (Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512;
      for (let j = 0; j < n; j++) {
        const o = T.samples[j];
        if (o.pose === "hidden" || Math.abs(o.pos.x-px)+Math.abs(o.pos.z-pz)>69) continue;
        const c = cellOf(o.pos.x, o.pos.z);
        const list = cells.get(c);
        if (list) list.push(j); else cells.set(c, [j]);
      }
      for (let i = 0; i < n; i++) {
        st.partner[i] = -1; st.pass[i]=0;
        const s=T.samples[i];
        if (s.pose==="hidden" || Math.abs(s.pos.x-px)+Math.abs(s.pos.z-pz)>65) continue;
        const move=s.pose==="walk";
        st.clear[i]=0;
        if(!directed && s.pos.distanceToSquared(ME.eye)<100)
          st.clear[i]=masonryBetween(s.pos,ME.eye,s.pose==="sit"?.88:1.48)?0:1;
        if (!move && !social.has(s.act)) continue;
        let best = 3.5;
        const cx = Math.floor(s.pos.x / CELL), cz = Math.floor(s.pos.z / CELL);
        const near: number[] = [];
        for (let ox = -1; ox <= 1; ox++) for (let oz = -1; oz <= 1; oz++) { const l = cells.get((cx + ox + 512) * 1024 + cz + oz + 512); if (l) near.push(...l); }
        near.sort((p, q) => p - q); // same visiting order as a scan of everyone
        for (const j of near) {
          const other=T.samples[j];
          if (j===i || other.pose==="hidden" || Math.abs(other.pos.y-s.pos.y)>0.52) continue;
          const dx=other.pos.x-s.pos.x, dz=other.pos.z-s.pos.z;
          if (Math.abs(dx)>3.5||Math.abs(dz)>3.5) continue;
          if (move) {
            if(world.agents[i].galleryHome)continue;
            const forward = dx*Math.sin(s.heading)+dz*Math.cos(s.heading), side=dx*Math.cos(s.heading)-dz*Math.sin(s.heading);
            const act=giveWay(i,j,forward,side,Math.cos(other.heading-s.heading),other.pose==="walk");
            if(!act)continue;
            if(act!==3){
              const step=act*.28;
              const x=s.pos.x+Math.cos(s.heading)*step,z=s.pos.z-Math.sin(s.heading)*step;
              if(Math.abs(heightAt(x,z)-s.pos.y)>.14 || masonryBetween(s.pos,v.set(x,s.pos.y+.8,z),.8)){
                st.pass[i]=3;break;
              }
            }
            st.pass[i]=act;break;
          } else if (other.pose!=="walk" && social.has(other.act)) {
            const d=Math.hypot(dx,dz);
            if (d<best && (Math.hypot(s.pos.x-px,s.pos.z-pz)>10 || !masonryBetween(s.pos,v.copy(other.pos).addScaledVector(Y,.96),.96))) {
              if (world.agents[i].companion===j) {st.partner[i]=j;break;}
              st.partner[i]=j;best=d;
            }
          }
        }
      }
    }
    if (LIVE.n !== n) Object.assign(LIVE, { n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), heading: new Float32Array(n), headYaw: new Float32Array(n), pitch: new Float32Array(n), pose: new Array(n), act: new Array(n), greeting: new Uint8Array(n), talking: new Uint8Array(n) });
    let farCount=0;
    for (let i = 0; i < n; i++) {
      const a = world.agents[i];
      const current = T.samples[i];
      s.pos.copy(current.pos);
      s.pose = current.pose; s.act = current.act; s.heading = current.heading; s.walkPhase = current.walkPhase;
      LIVE.pose[i] = s.pose; LIVE.act[i] = s.act;
      if (s.pose === "hidden") {
        for (const kk of K) refs[kk].current.setMatrixAt(i, ZERO);
        st.near[i] = 0; st.face[i] = NaN; st.headYaw[i] = st.pitch[i] = 0;
        continue;
      }
      const h = a.height;
      // kneeling or squatting at work reads, from a distance, like sitting low
      const crouch = s.pose === "stand" && (s.act === "cooking" || s.act === "washRobes" || s.act === "fieldWork" || s.act === "drawWater" || s.act === "porter");
      const sit = s.pose === "sit" || crouch;
      const walk = s.pose === "walk";
      // the visitor
      const dx = px - s.pos.x, dz = pz - s.pos.z, dist = Math.hypot(dx, dz);
      const sameLevel = Math.abs(py - 1.6 - s.pos.y) < 2.5;
      const sees = !!st.clear[i] && !directed && dist < LOOK && sameLevel && s.act !== "lastWatch" && s.act !== "firstWatch";
      // personal space: step aside
      const space = st.clear[i] && !directed && !sit && sameLevel ? Math.max(0, SPACE - dist) / Math.max(0.01, dist) : 0;
      const pass = walk && st.pass[i]!==3 ? st.pass[i]*0.28 : 0;
      st.yieldX[i] += (-dx*space + Math.cos(s.heading)*pass - st.yieldX[i]) * k;
      st.yieldZ[i] += (-dz*space - Math.sin(s.heading)*pass - st.yieldZ[i]) * k;
      if (Math.abs(st.yieldX[i]) + Math.abs(st.yieldZ[i]) > 0.003 && !sit && !a.galleryHome) {
        s.pos.x += st.yieldX[i];
        s.pos.z += st.yieldZ[i];
        s.pos.y = heightAt(s.pos.x, s.pos.z);
      }
      // Only someone at liberty to stop, facing our approach, greets us.
      // Keep a seated person's pelvis planted even in a conversation.
      const bearing = Math.atan2(dx, dz);
      const facing = Number.isFinite(st.face[i]) ? st.face[i] : s.heading;
      const inFront = Math.abs(relativeAngle(bearing - facing)) < 1.22;
      const available = !sit && !walk && social.has(s.act);
      if (available && sees && inFront && dist < GREET && !st.near[i]) {
        st.near[i] = 1;
        if (t - st.greetAt[i] > 30) st.greetAt[i] = t + (i * 0.371 % 0.42);
      }
      if (dist > GREET + 2) st.near[i] = 0;
      const since = t - st.greetAt[i];
      const greeting = available && sees && since >= 0 && since < 2.6;
      const pj = st.partner[i];
      const engaged = selected === i && sees && t-st.encounterStart < 16 && social.has(s.act) && !walk;
      const partner = pj >= 0 ? T.samples[pj] : undefined;
      const partnerAngle = partner ? Math.atan2(partner.pos.x - s.pos.x, partner.pos.z - s.pos.z) : s.heading;
      let target = s.heading;
      if (available && (greeting || engaged) && dist > 0.61 && (engaged || inFront)) target = bearing;
      else if (available && partner) target = partnerAngle;
      const heading = st.face[i] = turnBody(st.face[i], target, step, walk);
      const beat = partner ? conversationBeat(i,pj,t) : null;
      const talking = !walk && (engaged ? (t-st.encounterStart)%7>2 : beat ? beat.speaks : a.role==="upadhyaya" && sit);

      // Break eye contact between brief looks. Keep the jar level and
      // attention on the task while copying, carrying or meditating.
      const load = walk && (s.act === "carryWater" || s.act === "porter");
      const attentive = greeting || engaged;
      const phase = (t + i * 2.137) % (walk ? 4.7 : 6.9);
      const interest = attentive ? 1 : THREE.MathUtils.smoothstep(phase, 0, 0.4)
        * (1 - THREE.MathUtils.smoothstep(phase, walk ? 1 : 1.9, walk ? 1.45 : 2.55));
      const watch = sees && (walk || social.has(s.act)) && !load ? interest : 0;
      const idle = 0.065 * Math.sin(t * 0.73 + i * 2.1);
      const rest = partner && !walk ? glance(relativeAngle(partnerAngle - heading), 2, false) * 0.6 : idle;
      const look = glance(relativeAngle(bearing - heading), dist, walk);
      const want = load ? 0 : THREE.MathUtils.lerp(rest, look, watch);
      const nod = talking ? 0.032*Math.sin(t*2.3+i) : (beat?.nod??0)*0.109;
      const tilt = (sit ? -0.17 : 0.018) * watch * (inFront ? 1 : 0);
      st.headYaw[i] = approach(st.headYaw[i], want, step, 7.6, 2.3);
      st.pitch[i] = approach(st.pitch[i], load ? 0 : nod + tilt, step, 9, 1.05);
      LIVE.pitch[i] = st.pitch[i];
      LIVE.x[i] = s.pos.x; LIVE.y[i] = s.pos.y; LIVE.z[i] = s.pos.z; LIVE.heading[i] = heading; LIVE.headYaw[i] = st.headYaw[i];
      LIVE.greeting[i] = greeting ? 1 : 0; LIVE.talking[i] = talking ? 1 : 0;
      // a palm-leaf book open on the lap while studying (rest hours) or attending a lecture
      if (sit && (s.act === "rest" || s.act === "afternoonLecture" || s.act === "forenoonLecture") && a.role !== "upadhyaya" && !a.lay) {
        const fx = Math.sin(heading), fz = Math.cos(heading);
        refs.book.current.setMatrixAt(i, m.compose(v.set(s.pos.x + fx * 0.3 * h, s.pos.y + 0.36 * h, s.pos.z + fz * 0.3 * h), q.setFromAxisAngle(Y, heading), sc.set(1, 1, 1)));
      } else refs.book.current.setMatrixAt(i, ZERO);
      if (LIVE.detailed.has(i)) {
        for (const kk of K) if (kk !== "chair") refs[kk].current.setMatrixAt(i, ZERO);
        refs.chair.current.setMatrixAt(i, s.act === "meal" && sit ? m.compose(v.set(s.pos.x, s.pos.y, s.pos.z), q.setFromAxisAngle(Y, heading), sc.set(1, 1, 1)) : ZERO);
        continue;
      }
      if (dist>45) {
        for(const part of K) if(part!=="book") refs[part].current.setMatrixAt(i,ZERO);
        const gait=0.5+0.5*Math.sin(s.walkPhase*2.1);
        const weights=far.pose.morphTargetInfluences!;
        weights[0]=sit?1:0; weights[1]=walk?gait:0; weights[2]=walk?1-gait:0;
        far.mesh.setMorphAt(farCount,far.pose);
        far.mesh.setMatrixAt(farCount,m.compose(v.copy(s.pos),q.setFromAxisAngle(Y,heading),sc.setScalar(h)));
        far.mesh.setColorAt(farCount,a.robe);
        far.mesh.geometry.attributes.skinTone.setXYZ(farCount,a.skin.r,a.skin.g,a.skin.b);
        farCount++;
        continue;
      }
      const swing = walk ? Math.sin(s.walkPhase * 2.1) : 0;
      const breathe = Math.sin(t * 1.3 + i) * 0.006;
      const bow = greeting ? 0.22 * Math.sin(Math.min(1, (t - st.greetAt[i]) / 2.6) * Math.PI)
        : s.act === "sweeping" ? 0.75 : s.act === "worship" ? 0.45 * Math.sin((t * 0.4 + i) % Math.PI) ** 2 : crouch ? 0.3 : (a.age ?? 0) > 0.75 ? 0.18 : 0;
      q.setFromAxisAngle(Y, heading);
      qb.copy(q).multiply(qx.setFromAxisAngle(X, bow)); // body frame, bowing forward
      const bob = walk ? Math.abs(Math.cos(s.walkPhase * 2.1)) * 0.03 : 0;
      const chair = s.act === "meal" && sit;
      refs.chair.current.setMatrixAt(i, chair ? m.compose(v.set(s.pos.x, s.pos.y, s.pos.z), q, sc.set(1, 1, 1)) : ZERO);
      base.set(s.pos.x, s.pos.y + bob + (chair ? 0.18 : 0), s.pos.z);
      // body: standing, or seated cross-legged (shorter torso on folded legs)
      m.compose(v.copy(base), qb, sc.set(h * (sit ? 1.08 : 1), (sit ? 0.6 * h : h) + breathe, h * (sit ? 1.05 : 1)));
      refs.robe.current.setMatrixAt(i, m);
      refs.sash.current.setMatrixAt(i, a.role === "pureMan" ? ZERO : m);
      refs.lap.current.setMatrixAt(i, sit ? m.compose(v.copy(base), q, sc.set(h, h, h)) : ZERO);
      // head
      const headY = (sit ? 0.98 : 1.56) * h;
      o.set(0, headY, 0).applyQuaternion(qb).add(base);
      e.set(st.pitch[i] + bow * 0.5, heading + st.headYaw[i], 0, "YXZ");
      refs.head.current.setMatrixAt(i, m.compose(o, qx.setFromEuler(e), sc.set(h, h, h)));
      // eyes closed (hidden) in meditation and chanting; blinking now and then
      const closed = s.act === "lastWatch" || s.act === "firstWatch" || (s.act === "chanting" && sit) || (t * 0.37 + i * 0.61) % 4 < 0.06;
      refs.eyes.current.setMatrixAt(i, closed ? ZERO : m);
      // arms
      const debateRaise = s.act === "debate" && Math.floor((t + i * 1.37) / 6) % 2 === (i % 2) && Math.sin(t * 1.1 + i * 1.7) > 0;
      for (const side of [-1, 1] as const) {
        const ref = side < 0 ? refs.armL : refs.armR;
        o.set(side * 0.2 * h, (sit ? 0.85 : 1.37) * h, 0).applyQuaternion(qb).add(base);
        let ax = 0.04 * Math.sin(t * 0.7 + i), az = side * 0.06;
        if (greeting) { ax = -1.15; az = -side * 0.42; } // añjali: palms joined at the chest
        else if (walk && !((s.act === "carryWater" || s.act === "porter") && side === -1)) ax = swing * 0.42 * side;
        else if (sit) { ax = -0.75; az = -side * 0.35; } // hands resting in the lap
        else if (side === 1 && talking && (debateRaise || Math.sin(t * 1.7 + i) > 0.3)) { ax = debateRaise ? -1.35 - 0.15 * Math.sin(t * 2 + i) : -0.55 - 0.2 * Math.sin(t * 3 + i); az = -0.25; }
        else if ((s.act === "carryWater" || s.act === "porter") && side === -1) { ax = -0.3; az = 2.6; } // steadying the pot on the head
        e.set(ax + bow, heading, az, "YXZ");
        ref.current.setMatrixAt(i, m.compose(o, qx.setFromEuler(e), sc.set(h, h, h)));
      }
      // legs: below the hem when walking or standing; folded under the robe when seated
      for (const side of [-1, 1] as const) {
        const ref = side < 0 ? refs.legL : refs.legR;
        if (sit) { ref.current.setMatrixAt(i, ZERO); continue; }
        o.set(side * 0.09 * h, 0.64 * h, 0).applyQuaternion(q).add(base);
        e.set(-swing * 0.5 * side, heading, 0, "YXZ");
        ref.current.setMatrixAt(i, m.compose(o, qx.setFromEuler(e), sc.set(h, h, h)));
      }
      // a water pot (or a load of grain) carried on the head
      if ((s.act === "carryWater" || s.act === "porter") && walk) {
        o.set(0, 1.68 * h, 0).applyQuaternion(qb).add(base);
        refs.pot.current.setMatrixAt(i, m.compose(o, q, sc.set(0.9, 0.9, 0.9)));
      } else refs.pot.current.setMatrixAt(i, ZERO);
    }
    far.mesh.count=farCount;
    far.mesh.instanceMatrix.needsUpdate=true;
    far.mesh.instanceColor!.needsUpdate=true;
    far.mesh.morphTexture!.needsUpdate=true;
    far.mesh.geometry.attributes.skinTone.needsUpdate=true;
    // Compact active parts after every agent has written its original slot. This keeps the
    // hidden detailed and far figures out of the middle-distance draw entirely.
    for(const part of K) {
      const mesh=refs[part].current, matrices=mesh.instanceMatrix.array;
      const palette=palettes.current[part], colours=mesh.instanceColor;
      // Matrix compaction must preserve the original person for picking.
      const ids: Uint32Array = mesh.userData.residentIds ??= new Uint32Array(n);
      let count=0;
      for(let i=0;i<n;i++) {
        const start=i*16;
        if(!matrices[start] && !matrices[start+1] && !matrices[start+2]) continue;
        ids[count] = i;
        if(count!==i) matrices.copyWithin(count*16,start,start+16);
        if(palette && colours) colours.setXYZ(count,palette[i*3],palette[i*3+1],palette[i*3+2]);
        count++;
      }
      mesh.count=count;mesh.instanceMatrix.needsUpdate=true;
      if(colours) colours.needsUpdate=true;
    }
  };

  const pulpit = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => {
    const mm = new THREE.Matrix4();
    world.pulpits.forEach((pp, i) => {
      mm.compose(new THREE.Vector3(pp.pos.x, heightAt(pp.pos.x, pp.pos.z), pp.pos.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), pp.heading), new THREE.Vector3(1, 1, 1));
      pulpit.current.setMatrixAt(i, mm);
    });
    pulpit.current.instanceMatrix.needsUpdate = true;
  }, [world]);
  const visible = mode !== "plan";
  const common = { castShadow: true, receiveShadow: true, frustumCulled: false, visible, userData: { people: true } };
  return (
    <group>
      <primitive object={far.mesh} visible={visible} />
      {/* preaching seats: low brick-and-timber platforms with a cushion (form by analogy) */}
      <instancedMesh ref={pulpit} args={[PULPIT, mats.seat, Math.max(1, world.pulpits.length)]} castShadow receiveShadow />
      <instancedMesh ref={refs.chair} args={[CHAIR, mats.cloth, n]} {...common} />
      <instancedMesh ref={refs.robe} args={[geos.robe, mats.cloth, n]} {...common} />
      <instancedMesh ref={refs.sash} args={[geos.sash, mats.cloth, n]} {...common} />
      <instancedMesh ref={refs.lap} args={[LAP, mats.cloth, n]} {...common} />
      <instancedMesh ref={refs.head} args={[geos.head, mats.skin, n]} {...common} />
      <instancedMesh ref={refs.eyes} args={[EYES, mats.eye, n]} {...common} castShadow={false} />
      <instancedMesh ref={refs.armL} args={[ARM, mats.skin, n]} {...common} />
      <instancedMesh ref={refs.armR} args={[ARM, mats.skin, n]} {...common} />
      <instancedMesh ref={refs.legL} args={[LEG, mats.skin, n]} {...common} />
      <instancedMesh ref={refs.legR} args={[LEG, mats.skin, n]} {...common} />
      <instancedMesh ref={refs.pot} args={[POT, mats.pot, n]} {...common} />
      <instancedMesh ref={refs.book} args={[BOOK, mats.book, n]} {...common} />
    </group>
  );
}
