import { useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { buildStructures, stateAt } from "../generate/structures";
import { useStore } from "../store";

/**
 * Small things in the air, all animated on the GPU from a seed and the clock:
 *  - dust motes round the walker, glinting when they are between the eye and the sun (atmosphere);
 *  - incense smoke rising before each shrine image — incense is offered to the images and carried in the evening
 *    round (Yijing) — thicker at the hours of worship;
 *  - fireflies over the grass and tanks on warm-season nights (atmosphere).
 */

const soft = /* glsl */ `
  float softDisc(vec2 c){ float d = length(c - 0.5) * 2.0; return 1.0 - smoothstep(0.0, 1.0, d); }
`;

function Motes() {
  const camera = useThree((s) => s.camera);
  const N = 800, BOX = 26;
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(N * 3), s = new Float32Array(N);
    for (let i = 0; i < N; i++) { p.set([Math.random() * BOX, Math.random() * 9, Math.random() * BOX], i * 3); s[i] = Math.random(); }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color() }, uAmt: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uT; uniform vec3 uCam; uniform vec3 uSun; uniform vec3 uSunCol; uniform float uAmt;
        varying vec3 vCol; varying float vA;
        void main(){
          // wrap the box round the camera so motes are always near, drifting slowly
          vec3 p = position + vec3(sin(uT * 0.11 + seed * 40.0), sin(uT * 0.07 + seed * 13.0) * 0.6, cos(uT * 0.09 + seed * 27.0)) * 1.5;
          p.y += mod(uT * 0.03 * (0.5 + seed), 9.0);
          vec3 base = floor((uCam - vec3(${BOX / 2}.0, 1.0, ${BOX / 2}.0)) / ${BOX}.0) * ${BOX}.0;
          vec3 w = base + mod(p - base, vec3(${BOX}.0, 9.0, ${BOX}.0));
          if (w.x < uCam.x - ${BOX / 2}.0) w.x += ${BOX}.0;
          if (w.z < uCam.z - ${BOX / 2}.0) w.z += ${BOX}.0;
          w.y = mod(p.y, 9.0) + uCam.y - 3.0;
          vec4 mv = viewMatrix * vec4(w, 1.0);
          gl_Position = projectionMatrix * mv;
          float d = -mv.z;
          // forward scattering: bright when looking toward the sun through them
          vec3 vd = normalize(w - uCam);
          float fwd = pow(max(dot(vd, uSun), 0.0), 5.0);
          vCol = uSunCol * (0.025 + 1.2 * fwd);
          vA = 0.46 * uAmt * smoothstep(1.5, 3.5, d) * (1.0 - smoothstep(10.0, 14.0, d)) * (0.5 + 0.5 * sin(uT * 2.0 + seed * 60.0));
          gl_PointSize = clamp((1.0 + seed) * 12.0 / max(d, 0.5), 0.9, 3.5);
        }`,
      fragmentShader: soft + /* glsl */ `
        varying vec3 vCol; varying float vA;
        void main(){ float a = softDisc(gl_PointCoord) * vA; if (a < 0.003) discard; gl_FragColor = vec4(vCol * a, a); }`,
    });
    return { geo: g, mat: m };
  }, []);
  useFrame((_, dt) => {
    const sun = (window as any).__sun as THREE.Vector3 | undefined;
    mat.uniforms.uT.value += dt;
    mat.uniforms.uCam.value.copy(camera.position);
    if (sun) {
      mat.uniforms.uSun.value.copy(sun).normalize();
      const day = THREE.MathUtils.smoothstep(sun.y, -0.05, 0.2), low = 1 - THREE.MathUtils.smoothstep(sun.y, 0.05, 0.5);
      mat.uniforms.uAmt.value = day * (0.25 + 0.75 * low);
      mat.uniforms.uSunCol.value.setRGB(1, 0.85 - 0.25 * low, 0.65 - 0.35 * low).multiplyScalar(day);
    }
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={5} />;
}

function Incense() {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const sources = useMemo(() => {
    const out: THREE.Vector3[] = [];
    for (const s of buildStructures()) {
      const st = stateAt(s, year, dating).state;
      if (!s.plan || s.plan.shrineX <= s.plan.hx || st !== "standing") continue;
      const r = (s.rot * Math.PI) / 180, lx = s.plan.shrineX + 0.24;
      out.push(new THREE.Vector3(s.x + lx * Math.cos(r), s.plan.L0 + 1.01, s.z - lx * Math.sin(r)));
    }
    return out;
  }, [year, dating]);
  const PER = 56;
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const n = Math.max(1, sources.length) * PER;
    const p = new Float32Array(n * 3), s = new Float32Array(n);
    sources.forEach((src, k) => { for (let i = 0; i < PER; i++) { p.set([src.x, src.y, src.z], (k * PER + i) * 3); s[k * PER + i] = (i + k * .11) / PER; } });
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uT: { value: 0 }, uLight: { value: new THREE.Color(1, 1, 1) }, uAmt: { value: 1 } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uT; uniform float uAmt; varying float vA; varying float vLife;
        void main(){
          float life = fract(uT * 0.06 + seed);
          vec3 p = position;
          // a thin column that wavers and spreads as it rises
          float h = life * 1.12;
          p.y += h;
          p.x += sin(h * 2.1 + uT * 0.7 + seed * 3.0) * 0.055 * h + sin(seed * 91.0) * 0.05 * h * h;
          p.z += cos(h * 1.7 + uT * 0.5 + seed * 5.0) * 0.055 * h + cos(seed * 57.0) * 0.05 * h * h;
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          vLife = life;
          vA = uAmt * sin(3.14159 * life) * (1.0 - life) * 0.55;
          gl_PointSize = (0.012 + 0.15 * life) * 600.0 / max(-mv.z, 0.5);
        }`,
      fragmentShader: soft + /* glsl */ `
        uniform vec3 uLight; varying float vA; varying float vLife;
        void main(){ float a = softDisc(gl_PointCoord) * vA * 0.35; if (a < 0.002) discard; gl_FragColor = vec4(uLight * mix(vec3(0.85, 0.86, 0.9), vec3(0.7, 0.72, 0.78), vLife), a); }`,
    });
    return { geo: g, mat: m };
  }, [sources]);
  useFrame((_, dt) => {
    const st = useStore.getState();
    mat.uniforms.uT.value += dt * (1 + Math.min(st.speed, 120) * 0.0);
    const sun = (window as any).__sun as THREE.Vector3 | undefined;
    const day = sun ? THREE.MathUtils.smoothstep(sun.y, -0.12, 0.25) : 1;
    mat.uniforms.uLight.value.setRGB(0.18 + 0.82 * day, 0.18 + 0.8 * day, 0.22 + 0.76 * day);
    // thicker at the forenoon worship and the evening service
    const h = st.hour, worship = Math.max(Math.exp(-(((h - 8) / 1.2) ** 2)), Math.exp(-(((h - 18) / 1.5) ** 2)));
    mat.uniforms.uAmt.value = 0.06 + 0.86 * worship;
  });
  if (!sources.length) return null;
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={6} />;
}

function Fireflies() {
  const camera = useThree((s) => s.camera);
  const N = 700, BOX = 60;
  const { geo, mat } = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = new Float32Array(N * 3), s = new Float32Array(N);
    for (let i = 0; i < N; i++) { p.set([Math.random() * BOX, 0.3 + Math.random() * 2.5, Math.random() * BOX], i * 3); s[i] = Math.random(); }
    g.setAttribute("position", new THREE.BufferAttribute(p, 3));
    g.setAttribute("seed", new THREE.BufferAttribute(s, 1));
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uT: { value: 0 }, uCam: { value: new THREE.Vector3() }, uAmt: { value: 0 } },
      vertexShader: /* glsl */ `
        attribute float seed; uniform float uT; uniform vec3 uCam; uniform float uAmt; varying float vA;
        void main(){
          vec3 p = position + vec3(sin(uT * 0.3 + seed * 30.0), sin(uT * 0.5 + seed * 17.0) * 0.4, cos(uT * 0.27 + seed * 23.0)) * 1.2;
          vec3 base = floor((uCam - vec3(${BOX / 2}.0)) / ${BOX}.0) * ${BOX}.0;
          vec3 w = vec3(base.x + mod(p.x - base.x, ${BOX}.0), p.y, base.z + mod(p.z - base.z, ${BOX}.0));
          if (w.x < uCam.x - ${BOX / 2}.0) w.x += ${BOX}.0;
          if (w.z < uCam.z - ${BOX / 2}.0) w.z += ${BOX}.0;
          vec4 mv = viewMatrix * vec4(w, 1.0);
          gl_Position = projectionMatrix * mv;
          float blink = pow(max(sin(uT * (1.2 + seed) + seed * 50.0), 0.0), 6.0);
          vA = uAmt * blink;
          gl_PointSize = 3.0 * 60.0 / max(-mv.z, 1.0) + 1.5;
        }`,
      fragmentShader: soft + /* glsl */ `
        varying float vA;
        void main(){ float a = softDisc(gl_PointCoord) * vA; if (a < 0.003) discard; gl_FragColor = vec4(vec3(1.6, 2.2, 0.6) * a, a); }`,
    });
    return { geo: g, mat: m };
  }, []);
  useFrame((_, dt) => {
    const st = useStore.getState();
    mat.uniforms.uT.value += dt;
    mat.uniforms.uCam.value.copy(camera.position);
    const warm = st.dayOfYear > 110 && st.dayOfYear < 290 ? 1 : 0.15;
    const sun = (window as any).__sun as THREE.Vector3 | undefined;
    const night = sun ? 1 - THREE.MathUtils.smoothstep(sun.y, -0.15, 0.0) : 0;
    mat.uniforms.uAmt.value = night * warm;
  });
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={7} />;
}

export function Particles() {
  const mode = useStore((s) => s.mode);
  if (mode === "plan") return null;
  return (
    <>
      <Motes />
      <Incense />
      <Fireflies />
    </>
  );
}
