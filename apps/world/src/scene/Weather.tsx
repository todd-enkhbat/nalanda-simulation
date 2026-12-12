import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { sunVector } from "@nalanda/timeline";
import { Stars } from "@react-three/drei";
import { useStore } from "../store";
import { weatherAt } from "../sim/weather";

const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
function subscribeMotion(change: () => void) {
  motion.addEventListener("change",change);
  return () => motion.removeEventListener("change",change);
}

/** Cloud dome, rain, lightning and stars, driven by the weather model and the clock. */
export function WeatherFx() {
  const day = useStore((s) => s.dayOfYear);
  const hour = useStore(s => Math.floor(s.hour * 3600) / 3600);
  const kind = useStore((s) => s.weather);
  const w = weatherAt(day, hour, kind);
  const reduceMotion = useSyncExternalStore(subscribeMotion, () => motion.matches);
  const darkness = 1 - THREE.MathUtils.smoothstep(sunVector(day, hour).y, -0.22, -0.09);
  return (
    <>
      <CloudDome cover={w.cloud} dark={w.rain} />
      {w.rain > 0.02 && <Rain amount={w.rain} />}
      {w.storm && !reduceMotion && <Lightning />}
      {darkness > 0 && w.cloud < 0.7 && <Stars radius={1800} depth={200} count={9000} factor={8 * darkness} saturation={0.15} fade speed={reduceMotion ? 0 : 0.15} />}
      <MilkyWay cover={w.cloud} />
    </>
  );
}

/**
 * Cloud noise, shared by the bake below. A cloud field is a function of sky direction and slowly changing inputs
 * (time, coverage, sun), so it is drawn into a hemispherical texture a strip at a time instead of per pixel per frame.
 */
const CLOUD_NOISE = `
  uniform float uTime, uCover; uniform vec3 uSun;
  float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
  float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
  float fbm(vec2 p){ float v=0., a=.5; mat2 r=mat2(.8,.6,-.6,.8); for(int i=0;i<7;i++){ v+=a*n(p); p=r*p*2.02; a*=.5; } return v; }
  // cumulus: domain-warped fbm, billowy (puffy tops), thresholded by coverage
  float cloud(vec2 p){
    vec2 w = vec2(fbm(p*0.5 + uTime*0.002), fbm(p*0.5 + 7.3 - uTime*0.0015));
    float c = fbm(p + w*1.2);
    float base = 0.7 - uCover*0.5;
    return smoothstep(base, base + 0.2, c);
  }`;

/** Sky direction <-> texture position: a stereographic map of the upper hemisphere onto the unit disc. */
const toDisc = `vec2 toDisc(vec3 d){ return d.xz / (1.0 + d.y) * 0.5 + 0.5; }`;

/**
 * Writes cloud density, self-shadowing and cirrus (r, g, b) for each sky direction. Colour is applied when the dome
 * is drawn, so the sun's colour and the day's brightness stay exact every frame.
 */
function bakeMaterial() {
  return new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false, blending: THREE.NoBlending,
    uniforms: { uTime: { value: 0 }, uCover: { value: 0.3 }, uSun: { value: new THREE.Vector3(0, 1, 0) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: CLOUD_NOISE + `
      varying vec2 vUv;
      void main(){
        vec2 s = vUv * 2.0 - 1.0;
        float r2 = dot(s, s);
        if (r2 > 1.1) { gl_FragColor = vec4(0.0); return; }
        vec3 dir = vec3(2.0*s.x, 1.0 - r2, 2.0*s.y) / (1.0 + r2);
        float y = max(dir.y, 0.0) + 0.06;
        vec2 wind = vec2(uTime*0.006, uTime*0.0025);
        vec2 p = dir.xz / y * 1.25 + wind;
        float d = cloud(p);
        // light marching two steps toward the sun: thick parts are shaded underneath, edges glow
        vec2 sd = normalize(uSun.xz + 1e-4) * 0.09;
        float l1 = cloud(p + sd), l2 = cloud(p + sd*2.5);
        float shade = exp(-(l1*1.3 + l2*0.9) * (1.0 - 0.6*max(uSun.y,0.0)));
        // high cirrus streaks, thin and pale
        vec2 q = dir.xz / y * 0.5 + wind*0.6;
        float ci = smoothstep(0.55, 0.85, fbm(vec2(q.x*0.6, q.y*3.0)));
        gl_FragColor = vec4(d, shade, ci, 1.0);
      }`,
  });
}

/** Bake size and the number of frames one bake is spread over, by quality preset. */
const BAKE = { low: { size: 1024, strips: 8 }, medium: { size: 1536, strips: 12 }, high: { size: 1536, strips: 12 } } as const;

/**
 * A large inverted sphere with drifting clouds; coverage and darkness follow the weather. The cloud field is baked
 * into one of three textures a strip per frame, and the dome cross-fades between the two latest complete bakes, so the
 * drift stays continuous while the expensive noise runs on a fraction of the pixels.
 */
function CloudDome({ cover, dark }: { cover: number; dark: number }) {
  const camera = useThree((s) => s.camera);
  const gl = useThree((s) => s.gl);
  const quality = useStore((s) => s.quality);
  const ref = useRef<THREE.Mesh>(null!);
  const { size, strips } = BAKE[quality] ?? BAKE.medium;
  const bake = useMemo(() => {
    const targets = [0, 1, 2].map(() => new THREE.WebGLRenderTarget(size, size, {
      type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false,
      minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false,
    }));
    const material = bakeMaterial();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material);
    quad.frustumCulled = false;
    const scene = new THREE.Scene();
    scene.add(quad);
    return { targets, material, quad, scene, camera: new THREE.OrthographicCamera(), prev: 0, next: 0, build: 1, strip: 0, ready: false };
  }, [size]);
  useEffect(() => () => { bake.targets.forEach((t) => t.dispose()); bake.material.dispose(); bake.quad.geometry.dispose(); }, [bake]);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
    uniforms: { tPrev: { value: null }, tNext: { value: null }, uMix: { value: 0 }, uDark: { value: 0 }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uDay: { value: 1 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: toDisc + `
      uniform sampler2D tPrev, tNext; uniform float uMix, uDark, uDay; uniform vec3 uSun; varying vec3 vDir;
      void main(){
        if (vDir.y < -0.02) discard;
        vec3 dir = normalize(vDir);
        vec2 uv = toDisc(dir);
        vec3 b = mix(texture2D(tPrev, uv).rgb, texture2D(tNext, uv).rgb, uMix);
        float d = b.r, shade = b.g;
        float mu = dot(dir, uSun);
        float silver = pow(max(mu, 0.0), 12.0) * (1.0 - d) * 2.5;
        // sun colour: white at noon, gold at the ends of the day
        float lowSun = 1.0 - smoothstep(0.0, 0.4, uSun.y);
        vec3 sunCol = mix(vec3(1.0,0.98,0.94), vec3(1.0,0.62,0.32), lowSun);
        vec3 skyAmb = mix(vec3(0.55,0.62,0.74), vec3(0.55,0.45,0.45), lowSun);
        vec3 col = skyAmb*0.65 + sunCol*(shade*0.95 + silver);
        // rain clouds: dark grey, flat
        col = mix(col, vec3(0.36,0.38,0.41) * (0.7 + 0.3*shade), uDark*0.85);
        col *= mix(0.06, 1.0, uDay);
        float ci = b.b * 0.35 * (1.0 - uDark);
        vec3 cic = mix(vec3(1.0), sunCol, 0.5) * mix(0.06, 1.0, uDay);
        float horizon = smoothstep(0.0, 0.12, vDir.y);
        float a = clamp(d*0.96, 0.0, 1.0);
        vec3 outc = mix(cic, col, a / max(a + ci*(1.0-a), 1e-3));
        float alpha = (a + ci*(1.0-a)) * horizon;
        gl_FragColor = vec4(outc, alpha);
      }`,
  }), []);
  const live = useRef({ time: 0, cover: 0.3 });
  useFrame((_, dt) => {
    ref.current.position.copy(camera.position);
    const L = live.current, u = mat.uniforms, B = bake.material.uniforms;
    L.time += dt * (1 + useStore.getState().speed * 0.2);
    L.cover += (cover - L.cover) * Math.min(1, dt * 0.5);
    u.uDark.value += (dark - u.uDark.value) * Math.min(1, dt * 0.5);
    const sun = (window as any).__sun as THREE.Vector3 | undefined;
    if (sun) { u.uSun.value.copy(sun).normalize(); u.uDay.value = THREE.MathUtils.smoothstep(sun.y, -0.2, 0.15); }
    // Each bake uses the inputs of the moment it began, so its strips join seamlessly.
    if (bake.strip === 0) { B.uTime.value = L.time; B.uCover.value = L.cover; B.uSun.value.copy(u.uSun.value); }
    const target = gl.getRenderTarget(), autoClear = gl.autoClear;
    gl.autoClear = false;
    const draw = (t: THREE.WebGLRenderTarget, from: number, to: number) => {
      t.scissor.set(0, Math.floor(size * from), size, Math.ceil(size * (to - from)));
      t.scissorTest = true;
      gl.setRenderTarget(t);
      gl.render(bake.scene, bake.camera);
    };
    if (!bake.ready) { draw(bake.targets[0], 0, 1); bake.ready = true; }
    else {
      draw(bake.targets[bake.build], bake.strip / strips, (bake.strip + 1) / strips);
      if (++bake.strip === strips) {
        bake.prev = bake.next;
        bake.next = bake.build;
        bake.build = [0, 1, 2].find((i) => i !== bake.prev && i !== bake.next)!;
        bake.strip = 0;
      }
    }
    gl.setRenderTarget(target);
    gl.autoClear = autoClear;
    u.tPrev.value = bake.targets[bake.prev].texture;
    u.tNext.value = bake.targets[bake.next].texture;
    u.uMix.value = bake.strip / strips;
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

/**
 * The Milky Way, as a sky without artificial light shows it: a band of unresolved stars with dark dust lanes, turning
 * about the celestial pole (25° up in the north at Nālandā) with the hour and the season. Approximate orientation.
 */
function MilkyWay({ cover }: { cover: number }) {
  const camera = useThree((s) => s.camera);
  const ref = useRef<THREE.Mesh>(null!);
  const mat = useMemo(() => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false, blending: THREE.AdditiveBlending,
    uniforms: { uRot: { value: new THREE.Matrix3() }, uNight: { value: 0 }, uCover: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `
      uniform mat3 uRot; uniform float uNight, uCover; varying vec3 vDir;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      float n(vec3 p){ vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z); }
      float fbm(vec3 p){ float v=0., a=.5; for(int i=0;i<5;i++){ v+=a*n(p); p*=2.07; a*=.5; } return v; }
      void main(){
        if (vDir.y < 0.0) discard;
        vec3 g = uRot * vDir;            // galactic frame: band in the g.xz plane, core toward +x
        float lat = g.y;
        float band = exp(-lat*lat*70.0) + 0.25 * exp(-lat*lat*12.0);
        float core = exp(-dot(g - vec3(1.0,0.0,0.0), g - vec3(1.0,0.0,0.0)) * 2.2);
        float stars = pow(fbm(g * 9.0) * 0.7 + fbm(g * 26.0) * 0.3, 2.2) * 2.2;
        float speck = smoothstep(0.82, 0.95, n(g * 420.0)) * band;
        float dust = smoothstep(0.42, 0.7, fbm(g * 6.0 + 3.1)) * exp(-lat*lat*120.0);
        float I = band * (0.3 + 1.1 * core) * stars * (1.0 - 0.9 * dust) + speck * 0.8;
        vec3 col = mix(vec3(0.55,0.6,0.8), vec3(0.95,0.82,0.65), core) * I;
        float hor = smoothstep(0.0, 0.25, vDir.y);
        gl_FragColor = vec4(col * 0.3 * uNight * (1.0 - uCover) * hor, 1.0);
      }`,
  }), []);
  useFrame(() => {
    ref.current.position.copy(camera.position);
    const st = useStore.getState();
    const sun = (window as any).__sun as THREE.Vector3 | undefined;
    mat.uniforms.uNight.value = sun ? 1 - THREE.MathUtils.smoothstep(sun.y, -0.25, -0.05) : 0;
    mat.uniforms.uCover.value = Math.min(1, cover * 1.2);
    // By day, or under full cloud, the band adds nothing: skip the whole-sky pass rather than add black.
    ref.current.visible = mat.uniforms.uNight.value * (1 - mat.uniforms.uCover.value) > 0.002;
    // sidereal rotation about the pole (north = -z, elevated 25°), then a fixed tilt of the galactic plane
    const lat = (25.1 * Math.PI) / 180;
    const pole = new THREE.Vector3(0, Math.sin(lat), -Math.cos(lat));
    const ang = ((st.hour / 24) + (st.dayOfYear / 365.25)) * Math.PI * 2;
    const m4 = new THREE.Matrix4().makeRotationAxis(pole, -ang).multiply(new THREE.Matrix4().makeRotationX(1.05)).multiply(new THREE.Matrix4().makeRotationZ(0.5));
    mat.uniforms.uRot.value.setFromMatrix4(m4.invert());
  });
  return (
    <mesh ref={ref} material={mat} renderOrder={-2}>
      <sphereGeometry args={[1700, 48, 24]} />
    </mesh>
  );
}
