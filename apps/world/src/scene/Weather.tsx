import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { Stars } from "@react-three/drei";
import { useStore } from "../store";
import { weatherAt } from "../sim/weather";

/** Cloud dome, rain, lightning and stars, driven by the weather model and the clock. */
export function WeatherFx() {
  const day = useStore((s) => s.dayOfYear);
  const hour = useStore((s) => s.hour);
  const kind = useStore((s) => s.weather);
  const w = weatherAt(day, hour, kind);
  const night = hour < 5.2 || hour > 19;
  return (
    <>
      <CloudDome cover={w.cloud} dark={w.rain} />
      {w.rain > 0.02 && <Rain amount={w.rain} />}
      {w.storm && <Lightning />}
      {night && w.cloud < 0.7 && <Stars radius={1800} depth={200} count={4000} factor={18} saturation={0} fade speed={0.2} />}
    </>
  );
}

/** A large inverted sphere with drifting fbm clouds; coverage and darkness follow the weather. */
function CloudDome({ cover, dark }: { cover: number; dark: number }) {
  const camera = useThree((s) => s.camera);
  const ref = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    uniforms: { uTime: { value: 0 }, uCover: { value: 0.3 }, uDark: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 1 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      uniform float uTime, uCover, uDark, uDay; uniform vec3 uSun; varying vec3 vDir;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      float fbm(vec2 p){ float v=0., a=.5; for(int i=0;i<6;i++){ v+=a*n(p); p*=2.03; a*=.5; } return v; }
      void main(){
        if (vDir.y < 0.0) discard;
        vec2 uv = vDir.xz / (vDir.y + 0.12) * 1.6 + vec2(uTime*0.004, uTime*0.0015);
        float c = fbm(uv);
        float d = smoothstep(1.0 - uCover - 0.15, 1.0 - uCover + 0.35, c);
        float horizon = smoothstep(0.0, 0.18, vDir.y);
        float lit = 0.55 + 0.45 * max(dot(normalize(vDir + vec3(0., .3, 0.)), uSun), 0.);
        vec3 col = mix(vec3(0.97,0.95,0.92) * lit, vec3(0.42,0.44,0.47), uDark * 0.85);
        col *= mix(0.12, 1.0, uDay);
        // warm undersides near sunrise/sunset
        col += vec3(0.25, 0.1, 0.0) * (1.0 - smoothstep(0.0, 0.35, uSun.y)) * uDay * (1.0 - uDark);
        gl_FragColor = vec4(col, d * horizon * mix(0.85, 1.0, uDark));
      }`,
  }), []);
  const sunV = useRef(new THREE.Vector3());
  useFrame((_, dt) => {
    ref.current.position.copy(camera.position);
    mat.uniforms.uTime.value += dt * (1 + useStore.getState().speed * 0.2);
    mat.uniforms.uCover.value += (cover - mat.uniforms.uCover.value) * Math.min(1, dt * 0.5);
    mat.uniforms.uDark.value += (dark - mat.uniforms.uDark.value) * Math.min(1, dt * 0.5);
    const sun = (window as any).__sun as THREE.Vector3 | undefined;
    if (sun) { sunV.current.copy(sun).normalize(); mat.uniforms.uSun.value.copy(sunV.current); mat.uniforms.uDay.value = THREE.MathUtils.smoothstep(sun.y, -0.1, 0.2); }
  });
  return (
    <mesh ref={ref} material={mat} renderOrder={-1}>
      <sphereGeometry args={[1500, 32, 16]} />
    </mesh>
  );
}

/** Rain streaks in a box around the camera, slanted by the wind. */
function Rain({ amount }: { amount: number }) {
  const camera = useThree((s) => s.camera);
  const N = 9000;
  const { geo, pos } = useMemo(() => {
    const pos = new Float32Array(N * 6);
    for (let i = 0; i < N; i++) {
      const x = (Math.random() - 0.5) * 80, y = Math.random() * 40, z = (Math.random() - 0.5) * 80;
      pos.set([x, y, z, x + 0.12, y - 0.9, z + 0.05], i * 6);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    return { geo: g, pos };
  }, []);
  const ref = useRef<THREE.LineSegments>(null!);
  useFrame((_, dt) => {
    const a = geo.attributes.position as THREE.BufferAttribute;
    const fall = 22 * Math.min(dt, 0.05);
    for (let i = 0; i < N; i++) {
      let y = pos[i * 6 + 1] - fall;
      let dx = 0;
      if (y < 0) { y += 40; dx = 0; }
      pos[i * 6 + 1] = y; pos[i * 6 + 4] = y - 0.9;
      pos[i * 6] += fall * 0.13 + dx; pos[i * 6 + 3] = pos[i * 6] + 0.12;
      if (pos[i * 6] > 40) { pos[i * 6] -= 80; pos[i * 6 + 3] -= 80; }
    }
    a.needsUpdate = true;
    ref.current.position.set(camera.position.x, camera.position.y - 20, camera.position.z);
    geo.setDrawRange(0, Math.floor(N * 2 * Math.min(1, amount + 0.1)));
  });
  return (
    <lineSegments ref={ref} geometry={geo} frustumCulled={false}>
      <lineBasicMaterial color="#b9c4cc" transparent opacity={0.35} />
    </lineSegments>
  );
}

/** Occasional lightning: a brief double flash of the whole sky. */
function Lightning() {
  const light = useRef<THREE.AmbientLight>(null!);
  const next = useRef(3), last = useRef(-10);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    if (t > next.current) { last.current = t; next.current = t + 4 + Math.random() * 10; }
    const since = t - last.current;
    light.current.intensity = since < 0.08 || (since > 0.14 && since < 0.2) ? 2.5 : 0;
  });
  return <ambientLight ref={light} color="#cfd8ff" intensity={0} />;
}
