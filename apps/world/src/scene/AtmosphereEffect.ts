import {shot} from "../sim/journey";
import * as THREE from "three";
import { BlendFunction, Effect, EffectAttribute } from "postprocessing";

/**
 * One screen-space pass for the air itself, in linear HDR before tone mapping:
 *  - ground mist with an exponential height profile (analytic integral along each view ray), slowly drifting in wisps;
 *  - in-scattering: mist and haze glow warm toward the sun and cool away from it;
 *  - light shafts: the sky behind walls, colonnades and trees is marched toward the sun's screen position, so beams
 *    fall through gaps and between pillars when the air is moist or dusty;
 *  - a time-of-day grade (cool lifted shadows at dawn and night, warm highlights at the golden hours).
 * Atmosphere only; the strength of each term is driven by the weather model and the clock.
 */
const frag = /* glsl */ `
uniform float uFocus;
uniform mat4 uProjInv;
uniform mat4 uCamWorld;
uniform vec3 uCamPos;
uniform vec3 uSunDir;
uniform vec2 uSunUv;
uniform float uSunOnScreen;
uniform vec3 uSunCol;
uniform vec3 uMistCol;
uniform float uMist;      // ground-mist density at the ground (per metre)
uniform float uMistFall;  // 1 / scale height (per metre)
uniform float uHaze;      // overall haze for in-scatter and shafts
uniform float uRays;
uniform float uT;
uniform vec3 uShadowTint;
uniform vec3 uHighTint;

float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
float fbm2(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * n2(p); p = p * 2.03 + 11.7; a *= 0.5; } return v; }

void mainImage(const in vec4 inputColor, const in vec2 uv, const in float depth, out vec4 outputColor){
  vec3 col = inputColor.rgb;
  bool sky = depth >= 0.99999;
  vec4 vp = uProjInv * vec4(uv * 2.0 - 1.0, (sky ? 0.9999 : depth) * 2.0 - 1.0, 1.0);
  vp /= vp.w;
  vec3 wp = (uCamWorld * vec4(vp.xyz, 1.0)).xyz;
  vec3 rd = normalize(wp - uCamPos);
  float dist = sky ? 3000.0 : length(wp - uCamPos);

  // Physical focus plane in view space. A small sunflower disc softens
  // distant foliage while protecting detail at the point of attention.
  if (uFocus>0.) {
    float coc=min(1.,abs(1.-uFocus/max(.03,-vp.z)));
    float radius=smoothstep(.08,1.,coc)*min(.007,.004/uFocus+.002);
    if(radius>.0002){
      vec2 jitter=vec2(1.,0.);
      vec3 sum=col*1.5;
      for(int i=1;i<=16;++i){
        jitter=mat2(-.73737,.67549,-.67549,-.73737)*jitter;
        vec2 tap=jitter*sqrt(float(i)/16.)*radius*vec2(resolution.y/resolution.x,1.);
        sum+=texture2D(inputBuffer,clamp(uv+tap,0.,1.)).rgb;
      }
      col=sum/17.5;
    }
  }
  // ── height mist: integral of a*exp(-b*h) along the ray ──
  float b = uMistFall;
  float dy = rd.y * dist;
  float wisps = 0.55 + 0.9 * fbm2((uCamPos.xz + rd.xz * min(dist, 400.0)) * 0.018 + vec2(uT * 0.006, uT * 0.003));
  float a = uMist * wisps;
  float h0 = max(uCamPos.y, 0.0);
  float od = abs(dy) > 1e-3
    ? a * (exp(-b * h0) - exp(-b * max(h0 + dy, 0.0))) / (b * rd.y)
    : a * exp(-b * h0) * dist;
  od = max(od, 0.0);
  float mist = 1.0 - exp(-od);

  // ── in-scattering colour: forward glow toward the sun ──
  float mu = max(dot(rd, uSunDir), 0.0);
  vec3 scat = mix(uMistCol, uSunCol, pow(mu, 6.0) * 0.8 + pow(mu, 48.0) * 0.6);
  if (!sky) col = mix(col, scat, mist);
  else col = mix(col, scat, mist * 0.5);
  // the sun's aureole in the haze
  // Near walls and timber interrupt the light path; distant foliage sits in more air.
  float airPath = sky ? 1.0 : 1.0 - exp(-max(dist - 2.0, 0.0) * 0.018);
  col += uSunCol * pow(mu, 24.0) * uHaze * 0.35 * airPath;

  // ── light shafts: march toward the sun through the sky mask ──
  if (uRays > 0.001 && uSunOnScreen > 0.0) {
    vec2 delta = (uSunUv - uv) / 24.0;
    vec2 p = uv;
    float illum = 0.0, decay = 1.0;
    for (int i = 0; i < 24; i++) {
      p += delta;
      if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0) break;
      float d = readDepth(p);
      float s = d >= 0.99999 ? min(dot(texture2D(inputBuffer, p).rgb, vec3(0.3, 0.59, 0.11)), 4.0) : 0.0;
      illum += s * decay;
      decay *= 0.94;
    }
    illum /= 24.0;
    col += uSunCol * illum * uRays * uSunOnScreen * airPath;
  }

  // ── grade: tint shadows and highlights by the hour ──
  float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
  float sh = 1.0 - smoothstep(0.0, 0.35, l);
  float hi = smoothstep(0.35, 1.5, l);
  col *= mix(vec3(1.0), uShadowTint, sh);
  col *= mix(vec3(1.0), uHighTint, hi);

  if (uFocus>0.) {
    float contrast=dot(col,vec3(.25,.64,.11));
    col=mix(vec3(contrast),col,.94);
    col*=mix(vec3(.86,.95,1.055),vec3(1.09,1.04,.96),smoothstep(.012,.52,contrast));
    col+=vec3(.003,.004,.005);
  }
  outputColor = vec4(col, inputColor.a);
}
`;

export class AtmosphereEffect extends Effect {
  camera: THREE.PerspectiveCamera;
  private v = new THREE.Vector3();
  constructor(camera: THREE.PerspectiveCamera) {
    super("AtmosphereEffect", frag, {
      blendFunction: BlendFunction.NORMAL,
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map<string, THREE.Uniform>([
        ["uFocus",new THREE.Uniform(0)],
        ["uProjInv", new THREE.Uniform(new THREE.Matrix4())],
        ["uCamWorld", new THREE.Uniform(new THREE.Matrix4())],
        ["uCamPos", new THREE.Uniform(new THREE.Vector3())],
        ["uSunDir", new THREE.Uniform(new THREE.Vector3(0, 1, 0))],
        ["uSunUv", new THREE.Uniform(new THREE.Vector2(0.5, 0.5))],
        ["uSunOnScreen", new THREE.Uniform(0)],
        ["uSunCol", new THREE.Uniform(new THREE.Color(1, 0.9, 0.7))],
        ["uMistCol", new THREE.Uniform(new THREE.Color(0.7, 0.72, 0.75))],
        ["uMist", new THREE.Uniform(0.0)],
        ["uMistFall", new THREE.Uniform(0.25)],
        ["uHaze", new THREE.Uniform(0.2)],
        ["uRays", new THREE.Uniform(0.5)],
        ["uT", new THREE.Uniform(0)],
        ["uShadowTint", new THREE.Uniform(new THREE.Color(1, 1, 1))],
        ["uHighTint", new THREE.Uniform(new THREE.Color(1, 1, 1))],
      ]),
    });
    this.camera = camera;
  }
  u<T = any>(k: string) { return this.uniforms.get(k)!.value as T; }
  update(_r: THREE.WebGLRenderer, _i: THREE.WebGLRenderTarget, dt?: number) {
    this.uniforms.get("uFocus")!.value=shot.focus;
    const c = this.camera;
    this.u<THREE.Matrix4>("uProjInv").copy(c.projectionMatrixInverse);
    this.u<THREE.Matrix4>("uCamWorld").copy(c.matrixWorld);
    this.u<THREE.Vector3>("uCamPos").copy(c.position);
    this.uniforms.get("uT")!.value += dt ?? 0.016;
    // the sun on screen, for the shafts
    const sd = this.u<THREE.Vector3>("uSunDir");
    this.v.copy(c.position).addScaledVector(sd, 1000).project(c);
    const ahead = sd.dot(c.getWorldDirection(new THREE.Vector3())) > 0;
    this.u<THREE.Vector2>("uSunUv").set(this.v.x * 0.5 + 0.5, this.v.y * 0.5 + 0.5);
    const edge = Math.max(Math.abs(this.v.x), Math.abs(this.v.y));
    this.uniforms.get("uSunOnScreen")!.value = ahead && sd.y > -0.02 ? THREE.MathUtils.clamp((1.15 - edge) / 0.3, 0, 1) : 0;
  }
}
