import * as T from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const { smoothstep, lerp } = T.MathUtils;
const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);

/** One moving stack. A single mesh per rigid part keeps the tooling and all
 * the individual leaf edges together without spending a draw per leaf. */
function inlay() {
  const parts: T.BufferGeometry[] = [];
  function add(g: T.BufferGeometry, color: string, x: number, y: number, z: number) {
    const part = g.index ? g.toNonIndexed() : g;
    if (g !== part) g.dispose();
    part.deleteAttribute("uv");
    const c = new T.Color(color),
      n = part.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) c.toArray(colors, 3 * j);
    part.setAttribute("color", new T.BufferAttribute(colors, 3));
    parts.push(part.translate(x, y, z));
  }
  return {
    box: (w: number, h: number, d: number, color: string, x: number, y: number, z: number, r = 0.0004) =>
      add(new RoundedBoxGeometry(w, h, d, 1, r), color, x, y, z),
    ring: (r: number, w: number, color: string, x: number, y: number, z: number) =>
      add(new T.TorusGeometry(r, w, 6, 30).rotateX(Math.PI / 2), color, x, y, z),
    finish: (metalness = 0.04) => {
      const geo = mergeGeometries(parts);
      parts.forEach((p) => p.dispose());
      const m = new T.Mesh(geo, new T.MeshStandardMaterial({ vertexColors: true, metalness, roughness: 0.6 }));
      m.castShadow = m.receiveShadow = true;
      return m;
    },
  };
}
export function binding() {
  const stack = new T.Group(),
    tray = inlay(),
    lid = inlay(),
    leaves = inlay();
  const gold = "#e2aa50",
    wood = "#693021",
    dark = "#371911";
  for (const board of [leaves, lid]) {
    board.box(0.443, 0.012, 0.095, wood, 0, 0.006, 0, 0.003);
    board.box(0.436, 0.002, 0.091, dark, 0, 0.012, 0);
    board.box(0.425, 0.002, 0.085, "#983e23", 0, 0.013, 0);
    for (const sign of [-1, 1]) {
      for (const inset of [0, 0.004]) {
        board.box(0.417 - inset * 2, 0.0008, 0.00135, gold, 0, 0.014, sign * (0.039 - inset));
        board.box(0.00135, 0.0008, 0.078 - inset * 2, gold, sign * (0.208 - inset), 0.014, 0);
      }
      board.box(0.442, 0.001, 0.0006, gold, 0, 0.007, sign * 0.0475);
      for (let j = -6; j <= 6; j++) {
        const x = j * 0.031;
        board.ring(0.0024, 0.00065, gold, x, 0.014, sign * 0.029);
      }
    }
    for (const x of [-0.154, 0, 0.154]) {
      for (const rad of [0.008, 0.019, 0.022]) board.ring(rad, 0.00065, gold, x, 0.0143, 0);
      for (let i = 0; i < 10; i++) {
        const a = i * Math.PI * 0.2;
        board.ring(0.0035, 0.0008, gold, x + 0.013 * Math.cos(a), 0.0143, 0.013 * Math.sin(a));
      }
    }
  }
  for (let j = 0; j < 29; j++)
    leaves.box(
      0.417 + Math.cos(j * 17) * 0.004,
      0.00128,
      0.073 + Math.sin(j * 53) * 0.002,
      ["#b27b40", "#ddae69", "#e4bc78", "#ca8c45", "#f0c781"][j % 5],
      0.0015 * Math.cos(j),
      0.015 + j * 0.00129,
      0.0008 * Math.sin(j * 5),
    );
  const lower = leaves.finish(),
    cover = lid.finish(0.18);
  stack.add(lower, cover);
  const rings = inlay();
  for (const x of [-0.066, 0.066]) rings.ring(0.004, 0.0008, "#9d5223", x, 0.053, 0);
  stack.add(rings.finish());
  // Crop the paper support away and retain the missing corner of the leaf.
  const geo = new T.PlaneGeometry(0.423, 0.069, 48, 8);
  const points = geo.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      y = points.getY(i);
    const nick = x < -0.201 && y > 0.002 ? 0.013 : 0;
    points.setXYZ(i, x + nick, y + 0.00035 * Math.cos(x * 210), 0.00045 * Math.sin(77 * x));
    geo.attributes.uv.setXY(
      i,
      0.041 + ((x + nick + 0.2115) / 0.423) * 0.922,
      0.164 + ((y + 0.0345) / 0.069) * 0.72,
    );
  }
  const image = new T.TextureLoader().load(import.meta.env.BASE_URL + "manuscripts/met-2001-445c-painted.webp");
  image.colorSpace = T.SRGBColorSpace;
  image.anisotropy = 8;
  const page = new T.Mesh(
    geo,
    new T.MeshStandardMaterial({
      map: image,
      roughness: 0.88,
      emissiveMap: image,
      emissive: new T.Color(0.24, 0.19, 0.14),
    }),
  );
  page.rotation.set(-Math.PI / 2, 0, Math.PI);
  page.position.y = 0.053;
  page.receiveShadow = true;
  stack.add(page);
  const thread = new T.Group();
  for (let j = 0; j < 3; j++) {
    const x = (j - 1) * 0.004;
    const path = new T.CatmullRomCurve3(
      [
        v(x, 0, -0.046),
        v(x, -0.002, 0),
        v(x, 0, 0.046),
        v(x, 0.006, 0.049),
        v(x, 0.058, 0.049),
        v(x, 0.069, 0.045),
        v(x, 0.07, 0),
        v(x, 0.069, -0.045),
        v(x, 0.058, -0.049),
        v(x, 0.006, -0.049),
      ],
      true,
    );
    const yarn = new T.Mesh(
      new T.TubeGeometry(path, 62, 0.00235, 8, true),
      new T.MeshStandardMaterial({ color: j === 1 ? "#e45f23" : "#9c1a16", roughness: 0.74 }),
    );
    thread.add(yarn);
  }
  stack.add(thread);
  // Low writing board, feet and fine edge banding.
  tray.box(0.61, 0.027, 0.31, wood, 0, 0.277, 0.544, 0.006);
  tray.box(0.591, 0.003, 0.295, "#a04d29", 0, 0.292, 0.544, 0.001);
  for (const x of [-0.254, 0.254]) {
    tray.box(0.048, 0.255, 0.23, dark, x, 0.137, 0.544, 0.008);
    for (const y of [0.025, 0.233, 0.247]) tray.box(0.053, 0.007, 0.24, "#904828", x, y, 0.544);
  }
  for (const z of [0.396, 0.692]) tray.box(0.583, 0.002, 0.002, gold, 0, 0.294, z);
  const desk = tray.finish();
  return {
    stack,
    desk,
    cover,
    update(t: number, sit: number, walk: number, phase: number) {
      const place = smoothstep(t, 60.5, 62.9),
        loose = smoothstep(t, 63.45, 65.55);
      const open = smoothstep(t, 66.4, 69.1);
      const sway = walk * Math.sin(phase * Math.PI * 2);
      stack.position.set(
        0.008 * sway,
        lerp(lerp(1.086 + 0.009 * Math.cos(phase * Math.PI * 4) * walk, 0.42, sit), 0.297, place),
        lerp(0.398 - 0.036 * sit, 0.476, place),
      );
      stack.rotation.set(0.04 * walk, 0.018 * sway, 0.025 * sway);
      thread.position.set(-0.248 * loose, 0.022 * Math.sin(Math.PI * loose), 0);
      // Lay the loosened loop flat against the board.
      const slack = smoothstep(t, 65.15, 66.45);
      thread.rotation.z = 1.48 * slack - 0.13 * Math.sin(Math.PI * loose);
      thread.position.y += 0.006 * slack;
      thread.position.x += 0.018 * slack;
      cover.position.set(0.018 * open, 0.055 + 0.082 * Math.sin(Math.PI * open) - 0.054 * open, 0.141 * open);
      cover.rotation.set(-0.35 * Math.sin(Math.PI * open), 0.072 * open, 0);
      return { place, open, loose };
    },
    dispose() {
      for (const root of [stack, desk])
        root.traverse((o) => {
          if (o instanceof T.Mesh) {
            o.geometry.dispose();
            o.material.dispose();
          }
        });
      image.dispose();
    },
  };
}
