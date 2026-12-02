import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useFrame } from "@react-three/fiber";
import { buildStructures } from "../generate/structures";
import { buildWorld, sample, type Sample } from "../sim/routine";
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
const PULPIT = new THREE.BoxGeometry(1.4, 0.45, 1.2).translate(0, 0.225, 0);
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
  n: 0, x: new Float32Array(0), y: new Float32Array(0), z: new Float32Array(0), heading: new Float32Array(0), headYaw: new Float32Array(0),
  pose: [] as string[], act: [] as string[], greeting: new Uint8Array(0), talking: new Uint8Array(0), detailed: new Set<number>(),
};

/* behaviour tuning */
const LOOK = 8; // a person notices you within this distance (m)
const GREET = 2.6; // and greets you within this
const SPACE = 0.75; // personal space: they step aside rather than be walked through

export function People() {
  const year = useStore((s) => s.year);
  const hourRef = useRef(useStore.getState().hour);
  const mode = useStore((s) => s.mode);
  const world = useMemo(() => buildWorld(buildStructures(), year), [Math.round(year / 5)]); // eslint-disable-line
  const n = world.agents.length;
  const K = ["chair", "robe", "sash", "lap", "head", "eyes", "armL", "armR", "legL", "legR", "pot", "book"] as const;
  type Part = (typeof K)[number];
  const refs = Object.fromEntries(K.map((k) => [k, useRef<THREE.InstancedMesh>(null!)])) as Record<Part, React.MutableRefObject<THREE.InstancedMesh>>; // eslint-disable-line
  const geos = useMemo(() => ({ robe: robeGeo(), sash: sashGeo(), head: headGeo() }), []);
  const mats = useMemo(() => ({
    cloth: new THREE.MeshStandardMaterial({ roughness: 0.95, map: clothTexture() }),
    eye: new THREE.MeshStandardMaterial({ color: "#1a120c", roughness: 0.3 }),
    skin: new THREE.MeshStandardMaterial({ roughness: 0.55 }),
    seat: new THREE.MeshStandardMaterial({ color: "#7a3b22", roughness: 0.8 }),
    pot: new THREE.MeshStandardMaterial({ color: "#8a4a2a", roughness: 0.7 }),
    book: new THREE.MeshStandardMaterial({ color: "#d3b273", roughness: 0.8 }),
  }), []);
  // per-agent behaviour state
  const st = useMemo(() => ({
    headYaw: new Float32Array(n), greetAt: new Float32Array(n).fill(-1e9), near: new Uint8Array(n), face: new Float32Array(n).fill(NaN),
    partner: new Int32Array(n).fill(-1), lastPair: -1e9,
  }), [n]);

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
    for (const k of K) if (refs[k].current.instanceColor) refs[k].current.instanceColor!.needsUpdate = true;
    (window as any).__people = world;
    (window as any).__live = LIVE;
  }, [world]); // eslint-disable-line

  useEffect(() => useStore.subscribe((s) => (hourRef.current = s.hour)), []);

  const T = useMemo(() => ({
    s: { pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 } as Sample,
    m: new THREE.Matrix4(), q: new THREE.Quaternion(), qb: new THREE.Quaternion(), qx: new THREE.Quaternion(), e: new THREE.Euler(),
    v: new THREE.Vector3(), o: new THREE.Vector3(), sc: new THREE.Vector3(), base: new THREE.Vector3(), X: new THREE.Vector3(1, 0, 0), Y: new THREE.Vector3(0, 1, 0),
    pos: [] as THREE.Vector3[], pose: [] as string[], act: [] as string[],
  }), []);
  const ZERO = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

  useFrame(({ clock, camera }, dt) => {
    const hour = hourRef.current;
    const t = clock.elapsedTime;
    const { s, m, q, qb, qx, e, v, o, sc, base, X, Y } = T;
    const px = ME.eye.x, pz = ME.eye.z, py = ME.eye.y;
    const k = Math.min(1, dt * 4);
    // positions of everyone this frame (for pairing people who stand together)
    if (T.pos.length !== n) { T.pos = Array.from({ length: n }, () => new THREE.Vector3()); T.pose = new Array(n); T.act = new Array(n); }
    for (let i = 0; i < n; i++) { sample(world.agents[i], hour, s); T.pos[i].copy(s.pos); T.pose[i] = s.pose; T.act[i] = s.act; }
    // twice a second: people standing within 3.5 m of someone else turn to face their nearest neighbour
    if (t - st.lastPair > 0.5) {
      st.lastPair = t;
      for (let i = 0; i < n; i++) {
        st.partner[i] = -1;
        if (T.pose[i] !== "stand") continue;
        if (Math.abs(T.pos[i].x - px) + Math.abs(T.pos[i].z - pz) > 120) continue;
        let best = 3.5;
        for (let j = 0; j < n; j++) {
          if (j === i || T.pose[j] === "hidden" || T.pose[j] === "walk") continue;
          const d = Math.hypot(T.pos[j].x - T.pos[i].x, T.pos[j].z - T.pos[i].z);
          if (d < best) { best = d; st.partner[i] = j; }
        }
      }
    }
    if (LIVE.n !== n) Object.assign(LIVE, { n, x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), heading: new Float32Array(n), headYaw: new Float32Array(n), pose: new Array(n), act: new Array(n), greeting: new Uint8Array(n), talking: new Uint8Array(n) });
    for (let i = 0; i < n; i++) {
      const a = world.agents[i];
      sample(a, hour, s);
      LIVE.pose[i] = s.pose; LIVE.act[i] = s.act;
      if (s.pose === "hidden") {
        for (const kk of K) refs[kk].current.setMatrixAt(i, ZERO);
        st.near[i] = 0;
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
      const sees = dist < LOOK && sameLevel && s.act !== "lastWatch" && s.act !== "firstWatch";
      // personal space: step aside
      if (dist < SPACE && sameLevel && !sit) { s.pos.x -= (dx / (dist || 1)) * (SPACE - dist); s.pos.z -= (dz / (dist || 1)) * (SPACE - dist); }
      // greeting: once per approach, añjali and a slight bow for ~2.5 s
      if (sees && dist < GREET && !st.near[i]) { st.near[i] = 1; if (t - st.greetAt[i] > 30) st.greetAt[i] = t; }
      if (dist > GREET + 2) st.near[i] = 0;
      const greeting = t - st.greetAt[i] < 2.6 && !sit;
      // body heading: standing people face their partner (or the visitor while greeting)
      let heading = s.heading;
      const pj = st.partner[i];
      if (greeting) heading = Math.atan2(dx, dz);
      else if (s.pose === "stand" && pj >= 0) heading = Math.atan2(T.pos[pj].x - s.pos.x, T.pos[pj].z - s.pos.z);
      if (walk || isNaN(st.face[i])) st.face[i] = heading;
      else st.face[i] += wrap(heading - st.face[i]) * k;
      heading = st.face[i];
      // head turns toward the visitor (limited), otherwise small idle glances; nods when talking
      const want = sees ? THREE.MathUtils.clamp(wrap(Math.atan2(dx, dz) - heading), -1.2, 1.2) : 0.25 * Math.sin(t * 0.3 + i * 2.1) * (walk ? 0.3 : 1);
      st.headYaw[i] += (want - st.headYaw[i]) * k;
      const talking = !walk && ((pj >= 0 && Math.floor((t + i * 1.3) / 4) % 2 === 0) || s.act === "debate" || (a.role === "upadhyaya" && sit));
      const nod = talking ? 0.08 * Math.sin(t * 2.3 + i) : 0;

      LIVE.x[i] = s.pos.x; LIVE.y[i] = s.pos.y; LIVE.z[i] = s.pos.z; LIVE.heading[i] = heading; LIVE.headYaw[i] = st.headYaw[i];
      LIVE.greeting[i] = greeting ? 1 : 0; LIVE.talking[i] = talking ? 1 : 0;
      // a palm-leaf book open on the lap while studying (rest hours) or attending a lecture
      if (sit && (s.act === "rest" || s.act === "afternoonLecture" || s.act === "forenoonLecture") && a.role !== "upadhyaya" && !a.lay) {
        const fx = Math.sin(heading), fz = Math.cos(heading);
        refs.book.current.setMatrixAt(i, m.compose(v.set(s.pos.x + fx * 0.3 * h, s.pos.y + 0.36 * h, s.pos.z + fz * 0.3 * h), q.setFromAxisAngle(Y, heading), sc.set(1, 1, 1)));
      } else refs.book.current.setMatrixAt(i, ZERO);
      if (LIVE.detailed.has(i)) {
        for (const kk of K) if (kk !== "chair" && kk !== "book") refs[kk].current.setMatrixAt(i, ZERO);
        refs.chair.current.setMatrixAt(i, s.act === "meal" && sit ? m.compose(v.set(s.pos.x, s.pos.y, s.pos.z), q.setFromAxisAngle(Y, heading), sc.set(1, 1, 1)) : ZERO);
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
      e.set(nod + bow * 0.5, heading + st.headYaw[i], 0, "YXZ");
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
    for (const kk of K) refs[kk].current.instanceMatrix.needsUpdate = true;
  });

  const pulpit = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => {
    const mm = new THREE.Matrix4();
    world.pulpits.forEach((pp, i) => {
      mm.compose(new THREE.Vector3(pp.pos.x, 0.5, pp.pos.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), pp.heading), new THREE.Vector3(1, 1, 1));
      pulpit.current.setMatrixAt(i, mm);
    });
    pulpit.current.instanceMatrix.needsUpdate = true;
  }, [world]);
  const visible = mode !== "plan";
  const common = { castShadow: true, receiveShadow: true, frustumCulled: false, visible, userData: { people: true } };
  return (
    <group>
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
