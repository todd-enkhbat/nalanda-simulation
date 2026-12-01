import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { buildStructures } from "../generate/structures";
import { buildWorld, sample, type Sample } from "../sim/routine";
import { useStore } from "../store";

/**
 * Everyone on campus, drawn as instanced figures. Dress (analogy/inferred): monks in ochre-to-maroon kāṣāya robes with
 * the upper robe over the left shoulder (Yijing: inside the monastery the shoulder need not be bared); lay servants and
 * pupils in white; shaven heads for monks and novices.
 */

/** Robe body: hem to shoulders, as a lathe; 1 unit ≈ 1 m for a 1.62 m adult. */
function robeGeo() {
  const prof = [[0.0, 0.08], [0.25, 0.08], [0.27, 0.16], [0.23, 0.55], [0.19, 0.95], [0.2, 1.18], [0.215, 1.3], [0.16, 1.4], [0.06, 1.44], [0, 1.44]]
    .map(([r, y]) => new THREE.Vector2(r, y));
  return new THREE.LatheGeometry(prof, 14).scale(1, 1, 0.78);
}
/** Upper robe (uttarāsaṅga) draped diagonally over the left shoulder. */
function sashGeo() {
  const g = new THREE.CylinderGeometry(0.235, 0.255, 0.55, 12, 1, true, Math.PI * 0.15, Math.PI * 1.3).scale(1, 1, 0.82);
  g.rotateZ(0.42).translate(0.02, 1.08, 0);
  return g;
}
const ARM = new THREE.CapsuleGeometry(0.042, 0.5, 3, 6).translate(0, -0.29, 0); // pivot at the shoulder
const LEG = new THREE.CapsuleGeometry(0.05, 0.5, 3, 6).translate(0, -0.3, 0); // pivot at the hip
const CHAIR = new THREE.CylinderGeometry(0.2, 0.17, 0.18, 10).translate(0, 0.09, 0);
const PULPIT = new THREE.BoxGeometry(1.4, 0.45, 1.2).translate(0, 0.225, 0);
const HEAD = new THREE.SphereGeometry(0.1, 12, 10).scale(0.92, 1.08, 1);

export function People() {
  const year = useStore((s) => s.year);
  const hourRef = useRef(useStore.getState().hour);
  const mode = useStore((s) => s.mode);
  const world = useMemo(() => buildWorld(buildStructures(), year), [Math.round(year / 5)]); // eslint-disable-line
  const n = world.agents.length;
  const refs = {
    chair: useRef<THREE.InstancedMesh>(null!), robe: useRef<THREE.InstancedMesh>(null!), sash: useRef<THREE.InstancedMesh>(null!), head: useRef<THREE.InstancedMesh>(null!),
    armL: useRef<THREE.InstancedMesh>(null!), armR: useRef<THREE.InstancedMesh>(null!), legL: useRef<THREE.InstancedMesh>(null!), legR: useRef<THREE.InstancedMesh>(null!),
  };
  const geos = useMemo(() => ({ robe: robeGeo(), sash: sashGeo() }), []);
  const mats = useMemo(() => ({
    cloth: new THREE.MeshStandardMaterial({ roughness: 0.92 }),
    skin: new THREE.MeshStandardMaterial({ roughness: 0.6 }),
    seat: new THREE.MeshStandardMaterial({ color: "#7a3b22", roughness: 0.8 }),
  }), []);

  // colours per instance
  useEffect(() => {
    const darker = new THREE.Color();
    world.agents.forEach((a, i) => {
      refs.robe.current.setColorAt(i, a.robe);
      refs.sash.current.setColorAt(i, a.lay ? a.robe : darker.copy(a.robe).multiplyScalar(0.82));
      refs.chair.current.setColorAt(i, new THREE.Color("#a07a44"));
      for (const k of ["head", "armL", "armR", "legL", "legR"] as const) refs[k].current.setColorAt(i, a.lay && (k === "armL" || k === "armR") ? a.skin : a.skin);
    });
    for (const k of Object.keys(refs) as (keyof typeof refs)[]) if (refs[k].current.instanceColor) refs[k].current.instanceColor!.needsUpdate = true;
    (window as any).__people = world;
  }, [world]); // eslint-disable-line

  useEffect(() => useStore.subscribe((s) => (hourRef.current = s.hour)), []);

  const tmp = useMemo(() => ({
    s: { pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 } as Sample,
    m: new THREE.Matrix4(), p: new THREE.Matrix4(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3(), sc: new THREE.Vector3(),
  }), []);
  const ZERO = useMemo(() => new THREE.Matrix4().makeScale(0, 0, 0), []);

  useFrame(({ clock }) => {
    const hour = hourRef.current;
    const t = clock.elapsedTime;
    const { s, m, p, q, e, v, sc } = tmp;
    for (let i = 0; i < n; i++) {
      const a = world.agents[i];
      sample(a, hour, s);
      if (s.pose === "hidden") {
        for (const k of Object.keys(refs) as (keyof typeof refs)[]) refs[k].current.setMatrixAt(i, ZERO);
        continue;
      }
      const h = a.height;
      const sit = s.pose === "sit";
      const walk = s.pose === "walk";
      const swing = walk ? Math.sin(s.walkPhase * 2.1) : 0;
      const breathe = Math.sin(t * 1.3 + i) * 0.006;
      // body frame
      q.setFromEuler(e.set(0, s.heading, 0));
      const bob = walk ? Math.abs(Math.cos(s.walkPhase * 2.1)) * 0.025 : 0;
      // the meal is taken on individual low rattan chairs ~7 in high (Yijing)
      const chair = s.act === "meal" && sit;
      refs.chair.current.setMatrixAt(i, chair ? p.compose(v.set(s.pos.x, s.pos.y, s.pos.z), q, sc.set(1, 1, 1)) : ZERO);
      const baseY = s.pos.y + bob + (chair ? 0.18 : 0);
      m.compose(v.set(s.pos.x, baseY, s.pos.z), q, sc.set(h * (sit ? 1.3 : 1), h * (sit ? 0.62 : 1) + breathe, h * (sit ? 1.35 : 1)));
      refs.robe.current.setMatrixAt(i, m);
      refs.sash.current.setMatrixAt(i, a.role === "pureMan" ? ZERO : m);
      // head
      const headY = baseY + (sit ? 0.98 : 1.55) * h;
      refs.head.current.setMatrixAt(i, p.compose(v.set(s.pos.x, headY, s.pos.z), q, sc.set(h, h, h)));
      // arms: swing when walking; raised in debate; resting in the lap when seated
      const debate = s.act === "debate" && Math.sin(t * 0.9 + i * 1.7) > 0.55;
      for (const [side, ref] of [[-1, refs.armL], [1, refs.armR]] as const) {
        const shoulder = new THREE.Vector3(side * 0.2 * h, (sit ? 0.84 : 1.36) * h, 0).applyQuaternion(q).add(new THREE.Vector3(s.pos.x, baseY, s.pos.z));
        const raise = debate && side === 1 ? -2.2 : sit ? -0.9 : 0;
        const ax = walk ? swing * 0.45 * side : raise;
        const aq = new THREE.Quaternion().setFromEuler(new THREE.Euler(ax, s.heading, side * 0.08 + (sit ? side * -0.25 : 0), "YXZ"));
        ref.current.setMatrixAt(i, new THREE.Matrix4().compose(shoulder, aq, sc.set(h, h, h)));
      }
      // legs: only visible below the hem when walking; folded away when seated
      for (const [side, ref] of [[-1, refs.legL], [1, refs.legR]] as const) {
        if (sit) { ref.current.setMatrixAt(i, ZERO); continue; }
        const hip = new THREE.Vector3(side * 0.09 * h, 0.62 * h, 0).applyQuaternion(q).add(new THREE.Vector3(s.pos.x, baseY, s.pos.z));
        const lq = new THREE.Quaternion().setFromEuler(new THREE.Euler(-swing * 0.5 * side, s.heading, 0, "YXZ"));
        ref.current.setMatrixAt(i, new THREE.Matrix4().compose(hip, lq, sc.set(h, h, h)));
      }
    }
    for (const k of Object.keys(refs) as (keyof typeof refs)[]) refs[k].current.instanceMatrix.needsUpdate = true;
  });

  const pulpit = useRef<THREE.InstancedMesh>(null!);
  useEffect(() => {
    const mm = new THREE.Matrix4();
    world.pulpits.forEach((pp, k) => {
      mm.compose(new THREE.Vector3(pp.pos.x, 0.5, pp.pos.z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), pp.heading), new THREE.Vector3(1, 1, 1));
      pulpit.current.setMatrixAt(k, mm);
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
      <instancedMesh ref={refs.head} args={[HEAD, mats.skin, n]} {...common} />
      <instancedMesh ref={refs.armL} args={[ARM, mats.skin, n]} {...common} />
      <instancedMesh ref={refs.armR} args={[ARM, mats.skin, n]} {...common} />
      <instancedMesh ref={refs.legL} args={[LEG, mats.skin, n]} {...common} />
      <instancedMesh ref={refs.legR} args={[LEG, mats.skin, n]} {...common} />
    </group>
  );
}
