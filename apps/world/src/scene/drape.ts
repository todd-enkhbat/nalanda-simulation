import seated from "./lap.json";
import * as THREE from "three";
import net from "./wrap.json";
import { clothStrip } from "./garments";

const { sin, cos, PI } = Math,
  tau = PI * 2;
const { clamp, lerp, smoothstep } = THREE.MathUtils;
const anchor = net.map((row) => row.map(([x, y, z]) => new THREE.Vector3(x, z, -y).multiplyScalar(0.001)));
const spline = (points: THREE.Vector3[]) => new THREE.CatmullRomCurve3(points, false, "catmullrom");

// Closest cameras can interpolate the settled film cycle. A source-only build,
// other actions and the lower detail crowd all use the live joint envelope.
const samples = 16,
  highCount = 49 * 43 + 53 * 22;
let cache: Int16Array | undefined,
  requested = false;
function requestCycle() {
  if (requested || !import.meta.env.VITE_HAS_STRIDE) return;
  requested = true;
  fetch(import.meta.env.BASE_URL + "people/stride.bin")
    .then((r) => r.arrayBuffer())
    .then((data) => {
      if (data.byteLength === highCount * samples * 6) cache = new Int16Array(data);
    })
    .catch(() => {
      /* the joint envelope works offline */
    });
}

const shapes = new Map<string, Float32Array>();
/** Precompute the support surface once per resolution. In the upper panel
 * each column runs from the folded shoulder down to the loose corner. */
export function restPanel(top: boolean, cols: number, rows: number) {
  const key = [top, cols, rows].join("-");
  if (shapes.has(key)) return shapes.get(key)!;
  const result = new Float32Array(3 * cols * rows);
  const curves = anchor.map(spline);
  const du = new THREE.Vector3(),
    dv = new THREE.Vector3(),
    normal = new THREE.Vector3();
  const at = (u: number) => spline(curves.map((row) => row.getPoint(clamp(u, 0, 1))));
  for (let i = 0; i < cols; i++) {
    const u = i / (cols - 1);
    const curve = at(u),
      left = at(u - 0.002),
      right = at(u + 0.002);
    for (let j = 0; j < rows; j++) {
      const v = j / (rows - 1),
        k = (j * cols + i) * 3;
      if (!top) {
        const a = tau * (u * 1.092 - 0.328) + 0.21 * v * v,
          w = (1 - v) ** 1.42;
        const wave =
          (0.012 + 0.011 * w) *
            (sin(12 * a + 2.5 * v + 0.48 * cos(a * 5 - v * 3)) +
              0.37 * cos(21 * a + v * 4) +
              0.22 * sin(8 * a - 4 * v)) +
          0.018 * u ** 18;
        result.set([cos(a), -sin(a), wave], k);
        continue;
      }
      const p = curve.getPoint(v);
      du.subVectors(right.getPoint(v), left.getPoint(v));
      curve.getTangent(v, dv);
      normal.crossVectors(du, dv).normalize();
      const a = v * 6.4 + 0.14 * sin(tau * u * 2 + v * 5) + 0.33 * sin(u * 7 + v * 2);
      const crease = sin(a * tau) + 0.38 * sin(2 * a * tau + 0.85) + 0.21 * sin(83 * v + 5 * u);
      const folds =
        (0.005 + 0.006 * sin(u * tau) ** 2) * crease +
        (0.004 + 0.016 * v ** 3) * sin(66 * u + 4 * v + 1.3 * cos(11 * u));
      p.addScaledVector(normal, folds + 0.013);
      p.z -= 0.034 * clamp((0.07 - p.z) / 0.23, 0, 1) * Math.exp(-(((v - 0.735) / 0.18) ** 2));
      p.toArray(result, k);
    }
  }
  shapes.set(key, result);
  return result;
}

/** The seated panel crosses the knees, leaving a short return behind the
 * left elbow. Its support points come from the close film costume. */
export function seatedPanel(cols: number, rows: number) {
  const id = "lap-" + cols + "-" + rows;
  if (shapes.has(id)) return shapes.get(id)!;
  const data = new Float32Array(cols * rows * 3);
  const across = seated.map((line) =>
    spline(line.map(([x, y, z]) => new THREE.Vector3(x, y, z).multiplyScalar(0.001))),
  );
  for (let i = 0; i < cols; i++) {
    const u = i / (cols - 1),
      fall = spline(across.map((c) => c.getPoint(u)));
    for (let j = 0; j < rows; j++) {
      const v = j / (rows - 1),
        p = fall.getPoint(v);
      const fold =
        0.006 * sin(37 * v + 5 * u) +
        0.004 * cos(21 * v + 3 * sin(6 * u)) +
        0.002 * sin(69 * v + u) +
        0.007 * Math.exp(-(((v - 0.021) / 0.017) ** 2));
      // Keep the returning edge above the tuck over the right knee.
      if (p.x < 0 && p.y < 0.32) {
        const h = clamp(p.y / 0.34, 0, 1),
          dz = p.z - (0.133 - 0.112 * h);
        const radius = Math.hypot(p.x / (0.434 - 0.224 * h ** 1.63), dz / (0.322 - 0.156 * h ** 1.63));
        const slack = clamp((1 - radius) / Math.max(0.1, radius), 0, 0.48) * smoothstep(-p.x, 0, 0.13);
        p.x += slack * p.x;
        p.z += slack * dz;
      }
      const gather = fold * (0.55 + 0.45 * smoothstep(Math.min(u, 1 - u), 0, 0.17));
      data.set([p.x - gather * cos(6.2 * u), p.y + 0.53 * gather, p.z + gather * sin(6.2 * u)], (j * cols + i) * 3);
    }
  }
  shapes.set(id, data);
  return data;
}

// The seated film costume covers the far arm and both legs. Remove the
// same interior faces in a shared index buffer for that pose only.
const covered = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const carried = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
function coveredBody(m: THREE.SkinnedMesh, source: THREE.BufferGeometry, carrying=false) {
  const cache=carrying ? carried : covered;
  const cached = cache.get(source);
  if (cached) return cached;
  const joints = m.skeleton.bones.map(
    (b) =>
      carrying ? /^(upperarm|lowerarm)_l$/.test(b.name) :
      /^(foot_|ball_|calf_|thigh_)/.test(b.name) ||
      (b.name.endsWith("_l") && /^(lowerarm|hand|index|middle|pinky|ring|thumb)/.test(b.name)),
  );
  const { skinIndex, skinWeight } = source.attributes;
  const masked = new Uint8Array(skinIndex.count);
  for (let i = 0; i < masked.length; i++) {
    let weight = 0;
    for (let k = 0; k < 4; k++) if (joints[skinIndex.getComponent(i, k)]) weight += skinWeight.getComponent(i, k);
    masked[i] = Number(weight > 0.5);
  }
  const index = source.index;
  if (!index) return source;
  const faces = [];
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i),
      b = index.getX(i + 1),
      c = index.getX(i + 2);
    if (!masked[a] || !masked[b] || !masked[c]) faces.push(a, b, c);
  }
  const geo = source.clone();
  geo.setIndex(faces);
  cache.set(source, geo);
  return geo;
}

function panel(top: boolean, close: boolean, mat: THREE.MeshStandardMaterial) {
  const cols = close ? (top ? 49 : 53) : 29,
    rows = close ? (top ? 43 : 22) : top ? 22 : 12;
  const geo = new THREE.PlaneGeometry(1, 1, cols - 1, rows - 1);
  const base = restPanel(top, cols, rows);
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  pos.setUsage(THREE.DynamicDrawUsage);
  // PlaneGeometry traverses v backwards. Match the film's winding.
  const idx = geo.index!.array;
  for (let k = 0; k < idx.length; k += 3) [idx[k], idx[k + 1]] = [idx[k + 1], idx[k]];
  const cloth = mat.clone();
  cloth.customProgramCacheKey = () => (top ? "shoulder-weave" : "lower-weave");
  cloth.side = THREE.DoubleSide;
  cloth.roughness = 0.94;
  cloth.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec2 thread;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nthread=uv;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 thread;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
      vec2 yarn=thread*vec2(2400.,1600.);
      vec2 amp=1.-smoothstep(vec2(.45),vec2(2.8),fwidth(yarn));
      float edge=min(thread.y,1.-thread.y);
      float seam=1.-smoothstep(.006,.012+fwidth(edge),abs(edge-.018));
      // Fine self-shading survives indirect light and low-resolution shadows.
      float u=thread.x, v=1.-thread.y;
      float folds=${top ? "6.283185*(v*6.4+.14*sin(12.566*u+v*5.)+.33*sin(u*7.+v*2.))" : "12.*(6.283185*(u*1.092-.328)+.21*v*v)+2.5*v+.48*cos(31.4*u-v*3.)"};
      float pleats=.85+.15*sin(folds)+.055*sin(folds*2.+.85);
      float border=1.-smoothstep(.003,.007+fwidth(edge),abs(edge-.036));
      float hem=1.-smoothstep(.0008,.0025+fwidth(edge),abs(edge-.049));
      float stitch=.5+.5*sin(740.*u);
      float slub=sin(yarn.x*.095+7.*v)*sin(yarn.y*.24)+.53*cos(yarn.y*.21+u*9.);
      float shade=.94+.06*cos(5.*v-1.9*u)+.04*sin(28.*u+6.*v);
      vec3 stain=mix(vec3(.75,.56,.39),vec3(1.),smoothstep(.01,.14,thread.y));
      diffuseColor.rgb*=stain*shade*pleats*(1.-.14*border)*(.99+dot(cos(yarn)*amp,vec2(.057,.033))-.18*seam+.029*slub);
      diffuseColor.rgb+=vec3(.18,.08,.017)*hem*(.25+.75*stitch);`,
      );
  };
  const piece = new THREE.Mesh(geo, cloth);
  piece.name = top ? "Folded shoulder" : "Tucked wrap";
  piece.castShadow = piece.receiveShadow = true;
  piece.frustumCulled = false;
  piece.userData.people = true;
  return { piece, mat, base, pos, cols, rows, top, lap: top ? seatedPanel(cols, rows) : null };
}

export function outfit(root: THREE.Object3D, mats: Record<string, THREE.MeshStandardMaterial>, close: boolean) {
  if (close) requestCycle();
  const pieces = [panel(true, close, mats.Sash), panel(false, close, mats.Robe)];
  root.add(...pieces.map((p) => p.piece));
  const bones = [
    "pelvis",
    "upperarm_l",
    "upperarm_r",
    "calf_l",
    "calf_r",
    "foot_l",
    "foot_r",
    "thigh_l",
    "thigh_r",
    "lowerarm_l",
    "hand_l",
  ].map((k) => root.getObjectByName(k)!);
  const bodies: { mesh: THREE.SkinnedMesh; source: THREE.BufferGeometry }[] = [];
  root.traverse((node) => {
    const mesh = node as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh && /^Body_V/.test(node.name)) bodies.push({ mesh, source: mesh.geometry });
  });
  const coords = bones.map(() => new THREE.Vector3());
  const inverse = new THREE.Matrix4(),
    center = new THREE.Vector3();
  // The returning edge of the wrap rides over the raised left forearm
  // and falls back into the shoulder panel. Keep its lower edge open.
  const returnGeo = new THREE.PlaneGeometry(1,1,24,14);
  const fall = new THREE.Mesh(returnGeo,pieces[0].piece.material);
  fall.visible=false;fall.frustumCulled=false;
  fall.receiveShadow=fall.castShadow=true;fall.userData.people=true;
  root.add(fall);
  const strip = clothStrip();
  let enabled = false,
    fullness = 1,
    length = 1;
  function dress(on: boolean, body: number, index: number) {
    enabled = on;fall.visible=false;
    for (const { mesh, source } of bodies) mesh.geometry = source;
    for (const { piece } of pieces) piece.visible = enabled;
    fullness = ([1.025, 1, 1.015, 1.13, 1.08, 1.03, 1][body] ?? 1) * (1 + 0.008 * (index % 3));
    length = 1 + (((index * 7) % 5) - 2) * 0.014;
    strip.reset();
  }
  function update(dt: number, action: THREE.AnimationAction) {
    if (!enabled) return;
    const phase = action.time / action.getClip().duration;
    const walking = action.getClip().name.startsWith("Walk");
    const strength = action.getEffectiveWeight();
    const formal = action.getClip().name === "Walk_Formal_Loop";
    const bound = action.getClip().name === "WalkBook";
    const mix = cache && close && formal ? smoothstep(strength, 0.65, 1) : 0;
    const tick = phase * samples,
      ia = Math.floor(tick) % samples,
      ib = (ia + 1) % samples;
    const sway = strip.advance(dt, root.rotation.y, walking ? sin(tau * phase) : 0)[3];
    root.updateWorldMatrix(true, false);
    inverse.copy(root.matrixWorld).invert();
    bones.forEach((b, i) => b.getWorldPosition(coords[i]).applyMatrix4(inverse));
    const [hip, l, r, kl, kr, fl, fr, tl, tr, elbow, wrist] = coords;
    center.lerpVectors(l, r, 0.5);
    const turn = Math.atan2(-(l.z - r.z), l.x - r.x);
    const sit = 1 - smoothstep(hip.y, 0.32, 0.72);
    fall.visible=bound && strength>.11;
    if(fall.visible) {
      const p=returnGeo.attributes.position;
      const extension=smoothstep(strength,.11,.8);
      for(let j=0;j<=14;j++){
        const f=j/14, arm=.26+.79*f*extension;
        const x=lerp(elbow.x,wrist.x,arm), y=lerp(elbow.y,wrist.y,arm), z=lerp(elbow.z,wrist.z,arm);
        for(let i=0;i<=24;i++){
          const u=i/24, a=PI*(u*1.45-.21);
          const crease=.004*sin(13*f+u*6)+.003*cos(17*f-u*3);
          const r=.069-.013*f+crease+.008*smoothstep(f,.85,1);
          const hem=1-smoothstep(u,.02,.27);
          p.setXYZ(j*25+i,x+r*cos(a)-hem*.072-.032*(1-f), y+r*sin(a)-hem*.19, z+.007*sin(a*2)-.175*hem-.06*(1-f));
        }
      }
      p.needsUpdate=true;
      returnGeo.computeVertexNormals();
    }
    const seatedFit = action.getClip().name === "SitTalk" || action.getClip().name === "SitCross";
    const weight = seatedFit ? smoothstep(sit, 0.45, 1) : 0;
    for (const { mesh, source } of bodies)
      if (mesh.visible) mesh.geometry = weight > 0.85 ? coveredBody(mesh, source)
        : bound && strength>.75 ? coveredBody(mesh,source,true) : source;
    let start = 0;
    for (const { piece, mat, base, pos, cols, rows, top, lap } of pieces) {
      piece.material.color.copy(mat.color).multiplyScalar(top ? 0.94 : 0.71);
      for (let j = 0; j < rows; j++) {
        const v = j / (rows - 1),
          loss = (1 - v) ** 1.42;
        const h = hip.y + 0.102 - 0.794 * (1 - v) * length;
        const leg = (foot: THREE.Vector3, knee: THREE.Vector3, thigh: THREE.Vector3, axis: "x" | "z") =>
          h < knee.y
            ? lerp(foot[axis], knee[axis], clamp((h - foot.y) / Math.max(0.01, knee.y - foot.y), 0, 1))
            : lerp(knee[axis], thigh[axis], clamp((h - knee.y) / Math.max(0.01, thigh.y - knee.y), 0, 1));
        const x1 = leg(fl, kl, tl, "x"),
          x2 = leg(fr, kr, tr, "x"),
          z1 = leg(fl, kl, tl, "z"),
          z2 = leg(fr, kr, tr, "z");
        const dx = (x1 - x2) * 0.5,
          dz = (z1 - z2) * 0.5;
        const tuck = 1 - 0.51 * clamp((v - 0.67) / 0.33, 0, 1) ** 1.4;
        for (let i = 0; i < cols; i++) {
          const index = j * cols + i,
            k = index * 3;
          const a = base[k],
            b = base[k + 1],
            c = base[k + 2];
          let x: number, y: number, z: number;
          if (top) {
            const f = clamp((b - 0.86) / 0.49, 0, 1),
              theta = turn * f;
            const width = fullness + sit * v * v * 0.26;
            x = (a * cos(theta) + (c - 0.09) * sin(theta)) * width + lerp(hip.x, center.x, f);
            z = ((c - 0.09) * cos(theta) - a * sin(theta) + 0.09) * width + lerp(hip.z, center.z - 0.09, f);
            y = b + hip.y - 0.89 + f * (center.y - hip.y - 0.472);
            z -= Math.max(0, -Math.min(kl.z, kr.z) - 0.07) * v ** 6 * clamp((0.07 - z) / 0.23, 0, 1);
            x += sway * v ** 4 * 0.42;
            // Room for a forearm crossing the chest, especially with the book clip.
            z += sit * v ** 3 * 0.075 + 0.029 * smoothstep(c, 0.125, 0.24);
            z += 0.049 * smoothstep(a, 0.04, 0.21) * smoothstep(c, 0.045, 0.14) * (1 - f);
            x += 0.019 * smoothstep(a, 0.08, 0.18) * (1 - f);
            y += sit * v ** 3 * 0.16;
            if(bound){
              // Carrying a bundle raises the outer return from the wrist.
              // The far side falls below the elbow instead of ballooning
              // outward at the lower edge of the shoulder wrap.
              const fore=smoothstep(c,.068,.2)*smoothstep(a,.054,.195);
              const pull=fore*Math.exp(-(((y-wrist.y)/.134)**2));
              const side=smoothstep(a,.10,.245)*smoothstep(v,.41,.87);
              const ridge=sin(55*(a-c*.48)+6*v)+.38*cos(97*c-8*v);
              x+=strength*(.009*side*ridge-.036*side*(1.-pull));
              z+=strength*(.011*fore*ridge+.03*pull-.049*side*smoothstep(.09-c,.035,.18));
              y+=strength*(.073*fore*v+.039*side*v+.008*ridge*fore);
            }
          } else {
            const contact = Math.tanh((dx * a + dz * b) * 10);
            x =
              lerp(hip.x, (x1 + x2) * 0.5 + a * (0.156 + c + 0.017 * loss) * fullness + dx * contact * 0.71, tuck) +
              sway * loss;
            z =
              lerp(hip.z, (z1 + z2) * 0.5 + b * (0.15 + c + 0.035 * loss) * fullness + dz * contact, tuck) +
              0.022 * v ** 4;
            y = h + loss * (0.34 * Math.abs(dz) + 0.017 * cos((3 * tau * i) / cols) - 0.09 * dz * a);
            if (sit > 0) {
              const waist = v ** 2.6;
              x = lerp(x, hip.x + (0.416 - 0.226 * waist + c) * a * fullness, sit);
              z = lerp(z, 0.131 - 0.105 * v + (0.316 - 0.167 * waist + c) * b * fullness, sit);
              y = lerp(y, 0.009 + (hip.y + 0.127) * v + 0.005 * a, sit);
            }
          }
          if (weight > 0) {
            if (lap) {
              x = lerp(x, lap[k] * fullness, weight);
              y = lerp(y, lap[k + 1], weight);
              z = lerp(z, lap[k + 2] * fullness, weight);
            } else {
              const angle = tau * ((i / (cols - 1)) * 1.04 - 0.285),
                waist = v ** 1.63;
              const ridge =
                (0.011 * sin(angle * 11 + v * 4) + 0.006 * cos(angle * 17 + v * 4) + 0.004 * sin(8 * angle - 4 * v)) *
                (1 - 0.6 * v);
              // The two knees carry the side folds. The cloth sinks between
              // them and pools on the floor in front of the ankles.
              const knee =
                Math.exp(-(((Math.abs(cos(angle)) - 0.88) / 0.27) ** 2)) * smoothstep(-sin(angle), -0.5, 0.44);
              const sag = sin(PI * v),
                drape = sin(6 * angle + v * 9) + 0.55 * sin(4 * angle - v * 16);
              x = lerp(x, (0.401 - 0.224 * waist + ridge + 0.027 * knee * sag) * cos(angle) * fullness, weight);
              y = lerp(
                y,
                -0.007 + 0.343 * v + (0.044 * knee - 0.034 + 0.011 * drape) * sag + 0.006 * sin(4 * angle + v),
                weight,
              );
              z = lerp(
                z,
                0.133 - 0.112 * v - (0.294 - 0.156 * waist + ridge + 0.013 * sag * drape) * sin(angle),
                weight,
              );
            }
          }
          if (mix > 0 && cache) {
            const indexA = ia * highCount * 3 + start + k,
              indexB = ib * highCount * 3 + start + k;
            const at = (n: number) => lerp(cache![indexA + n], cache![indexB + n], tick % 1) * 0.0001;
            x = lerp(x, at(0) * fullness, mix);
            y = lerp(y, at(2), mix);
            z = lerp(z, -at(1) * fullness, mix);
          }
          // The left edge rides over the forearm. Follow the wrist
          // through the stride, leaving ease over the knuckles.
          if (top && formal && a > 0.025) {
            const along = clamp((elbow.y - y) / 0.26, 0, 1);
            const f = smoothstep(a, 0.025, 0.222) * smoothstep(v, 0.25, 0.8) * strength;
            // The panel already clears the upper arm. Follow only the
            // additional reach and let the fabric return below the wrist.
            const reach = lerp(elbow.x, wrist.x, along);
            const slack = smoothstep(y, wrist.y - 0.32, wrist.y - 0.055);
            x += f * clamp(reach - 0.232, -0.034, 0.09) * slack;
            z += f * (lerp(elbow.z, wrist.z, along) - 0.029) * (0.28 + 0.72 * slack);
            y -= f * clamp((v - 0.75) * 4, 0, 1) * 0.082;
          }
          // Protect the rising heel as the shin turns almost horizontal.
          if (!top && sit < 1 && mix < 1) {
            const taper = (1 - sit) * (1 - mix) * clamp((0.85 - y) / 0.18, 0, 1);
            const side = Math.tanh(b * 3);
            const support = (p: THREE.Vector3) => (p.z - z) * side + 0.108 - 4.2 * (p.y - y) ** 2 - 7 * (p.x - x) ** 2;
            z += side * taper * Math.max(0, support(kl), support(kr), support(fl), support(fr));
          }
          pos.setXYZ(index, x, y, z);
        }
      }
      start += pos.count * 3;
      pos.needsUpdate = true;
      piece.geometry.computeVertexNormals();
    }
  }
  return {
    dress,
    update,
    dispose() {
      returnGeo.dispose();
      for (const { piece } of pieces) {
        piece.geometry.dispose();
        piece.material.dispose();
      }
    },
  };
}
