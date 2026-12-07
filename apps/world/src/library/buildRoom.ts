import * as THREE from "three";
import { libraryMaterials, seeded } from "./materials";
import { farWall, posts, readerSeat, stations } from "./roomPlan";

interface Box {
  matrix: THREE.Matrix4;
  color: THREE.Color;
}
export function buildArchive(manager: THREE.LoadingManager) {
  const room = new THREE.Group(),
    m = libraryMaterials(manager),
    random = seeded(6352);
  const batches = new Map<THREE.Material, Box[]>();
  const matrix = new THREE.Object3D();
  function box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    material: THREE.Material,
    turn = 0,
    tint: THREE.ColorRepresentation = "#ffffff",
    roll = 0,
  ) {
    matrix.position.set(x, y, z);
    matrix.scale.set(w, h, d);
    matrix.rotation.set(0, turn, roll, "YXZ");
    matrix.updateMatrix();
    if (!batches.has(material)) batches.set(material, []);
    batches
      .get(material)!
      .push({ matrix: matrix.matrix.clone(), color: new THREE.Color(tint) });
  }
  // Per-face metre UVs keep a long rendered wall from stretching a single photographed brick.
  function fabric(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    repeat: number,
  ) {
    const g = new THREE.BoxGeometry(w, h, d),
      p = g.attributes.position,
      n = g.attributes.normal,
      u = g.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const a = Math.abs(n.getX(i)) > 0.6 ? p.getZ(i) + z : p.getX(i) + x;
      const b = Math.abs(n.getY(i)) > 0.6 ? p.getZ(i) + z : p.getY(i) + y;
      u.setXY(i, a / repeat, b / repeat);
    }
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = mesh.receiveShadow = true;
    room.add(mesh);
  }
  const W = 5.2,
    Z = 7.8,
    H = 4.65,
    length = Z - farWall,
    mid = (Z + farWall) / 2;
  fabric(0, -0.1, mid, 10.8, 0.2, length + 0.5, m.floor, 2.65);
  const paving = ["#f1dcc1", "#e7cdb2", "#f0d5b6", "#ead2b8", "#ddc1a9"];
  for (let row = 0; row < Math.ceil(length / 0.58); row++) {
    for (let col = -7; col <= 7; col++) {
      const x = col * 0.83 + ((row % 2) - 0.5) * 0.415;
      box(
        x,
        -0.017,
        farWall + row * 0.58 + 0.28,
        0.82,
        0.04,
        0.571,
        m.paving,
        0,
        paving[Math.floor(random() * paving.length)],
      );
    }
  }
  fabric(-W, H / 2, mid, 0.45, H, length + 0.5, m.plaster, 2.35);
  fabric(0, H / 2, farWall, 10.8, H, 0.45, m.plaster, 2.35);
  fabric(0, H / 2, Z, 10.8, H, 0.45, m.plaster, 2.35);
  fabric(W, 0.53, mid, 0.55, 1.06, length + 0.5, m.plaster, 2.35);
  fabric(W, 4.07, mid, 0.55, 1.16, length + 0.5, m.plaster, 2.35);
  const openings = [-18.5, -14, -9.5, -5, 0, 5];
  const piers = [farWall, ...openings.flatMap((z) => [z - 1.45, z + 1.45]), Z];
  for (let i = 0; i < piers.length; i += 2) {
    const a = piers[i],
      b = piers[i + 1];
    fabric(W, 2.28, (a + b) / 2, 0.55, 2.44, b - a, m.plaster, 2.35);
  }
  for (const cz of openings) {
    for (const end of [-1, 1]) {
      // Splayed reveals and stepped masonry shoulders admit daylight deep into the thick wall.
      for (let j = 0; j < 3; j++)
        box(
          W,
          3.45 - j * 0.095,
          cz + end * (1.38 - j * 0.07),
          0.77,
          0.12,
          0.25,
          m.brick,
        );
      box(W - 0.08, 2.24, cz + end * 1.43, 0.65, 2.42, 0.1, m.honey);
    }
    box(W - 0.11, 1.04, cz, 0.93, 0.13, 3.12, m.stone);
    box(W - 0.04, 3.5, cz, 0.82, 0.18, 3.2, m.darkWood);
    for (let j = -3; j <= 3; j++)
      box(W + 0.02, 2.27, cz + j * 0.36, 0.085, 2.32, 0.052, m.darkWood);
    box(W + 0.02, 2.63, cz, 0.09, 0.063, 2.86, m.darkWood);
  }
  // Translucent dust in window light. The floor and furniture receive real shadows.
  const beam = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader:
      "varying vec2 t;void main(){t=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "varying vec2 t;void main(){float edge=sin(t.x*3.14159);float fade=pow(max(0.,1.-t.y),1.7);gl_FragColor=vec4(.98,.77,.42,.055*edge*edge*fade);}",
  });
  for (const cz of openings)
    for (let slit = 0; slit < 6; slit++) {
      const z = cz - 1.16 + slit * 0.37,
        y = 3.26;
      const g = new THREE.BufferGeometry();
      g.setAttribute(
        "position",
        new THREE.Float32BufferAttribute(
          [
            4.89,
            y,
            z,
            4.89,
            y,
            z + 0.34,
            -1.55,
            0.02,
            z + 2.04,
            -1.55,
            0.02,
            z + 1.7,
          ],
          3,
        ),
      );
      g.setAttribute(
        "uv",
        new THREE.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2),
      );
      g.setIndex([0, 1, 2, 0, 2, 3]);
      const v = new THREE.Mesh(g, beam);
      v.renderOrder = 2;
      room.add(v);
    }
  for (const sx of [-1, 1]) {
    fabric(sx * 5.005, 0.24, mid, 0.1, 0.48, length, m.brick, 1.45);
    for (const [y, h, mat] of [
      [0.54, 0.1, m.red],
      [3.8, 0.12, m.red],
      [3.91, 0.028, m.ochre],
      [4.14, 0.11, m.darkWood],
    ] as const)
      box(sx * 4.974, y, mid, 0.07, h, length, mat);
  }
  for (const end of [farWall + 0.23, Z - 0.23]) {
    fabric(0, 0.22, end, 10.2, 0.44, 0.12, m.brick, 1.45);
    for (const [y, h, mat] of [
      [0.54, 0.1, m.red],
      [3.8, 0.12, m.red],
      [3.91, 0.028, m.ochre],
    ] as const)
      box(0, y, end * 0.997, 10.2, h, 0.055, mat);
  }
  // The ceiling, posts, joinery, shelves and room dimensions are interpretive.
  box(0, 4.74, mid, 10.8, 0.17, length + 0.3, m.darkWood);
  for (let z = farWall + 0.18; z < Z; z += 0.62)
    box(0, 4.59, z, 10.5, 0.16, 0.11, m.timber);
  for (const pz of posts) {
    box(0, 4.16, pz, 10.4, 0.35, 0.3, m.darkWood);
    for (let x = -4.62; x < 4.9; x += 1.15) {
      box(x, 4.17, pz + 0.158, 1.15, 0.21, 0.018, m.border);
      box(x, 4.17, pz - 0.158, 1.15, 0.21, 0.018, m.border);
    }
    for (const side of [-1, 1]) {
      const x = side * 3.95;
      box(x, 0.09, pz, 0.65, 0.18, 0.65, m.stone);
      box(x, 0.25, pz, 0.52, 0.15, 0.52, m.stone);
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.17, 0.204, 3.36, 12),
        m.shaft,
      );
      shaft.position.set(x, 2.03, pz);
      shaft.castShadow = shaft.receiveShadow = true;
      room.add(shaft);
      const corbel = new THREE.Mesh(
        new THREE.LatheGeometry(
          [
            [0.18, 0],
            [0.2, 0.06],
            [0.24, 0.12],
            [0.23, 0.16],
            [0.29, 0.24],
            [0.35, 0.3],
            [0.38, 0.33],
          ].map(([r, y]) => new THREE.Vector2(r, y)),
          24,
        ),
        m.honey,
      );
      corbel.position.set(x, 3.29, pz);
      corbel.castShadow = true;
      room.add(corbel);
      for (const [y, radius] of [
        [0.77, 0.205],
        [3.13, 0.185],
      ] as const) {
        const cuff = new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius, 0.19, 20, 1, true),
          m.border,
        );
        cuff.position.set(x, y, pz);
        room.add(cuff);
      }
      for (const [height, radius] of [
        [0.58, 0.227],
        [0.65, 0.209],
        [3.29, 0.203],
        [3.36, 0.222],
      ]) {
        const collar = new THREE.Mesh(
          new THREE.CylinderGeometry(radius, radius, 0.046, 12),
          m.red,
        );
        collar.position.set(x, height, pz);
        room.add(collar);
      }
      for (const [y, b, h] of [
        [0.39, 0.38, 0.09],
        [0.49, 0.33, 0.05],
        [3.35, 0.35, 0.08],
        [3.52, 0.4, 0.12],
        [3.65, 0.53, 0.13],
        [3.78, 0.73, 0.15],
        [3.92, 1.0, 0.17],
      ])
        box(x, y, pz, b, h, Math.min(0.51, b), m.honey);
      for (const dx of [-1, 1])
        box(
          x + dx * 0.43,
          3.82,
          pz,
          0.87,
          0.12,
          0.16,
          m.darkWood,
          0,
          "#fff",
          dx * 0.5,
        );
    }
  }
  for (const side of [-1, 1])
    box(side * 3.95, 4.21, mid, 0.22, 0.28, length, m.timber);
  // Raised coffers are framed by rails; the individually painted panels sit in the reveals.
  for (let z = farWall + 0.7; z < Z - 0.4; z += 1.42) {
    for (let x = -3.42; x < 4; x += 1.37) {
      box(x, 4.52, z, 1.27, 0.075, 1.31, m.rosette);
      box(x + 0.65, 4.43, z, 0.085, 0.145, 1.41, m.honey);
      box(x, 4.43, z + 0.66, 1.38, 0.145, 0.085, m.honey);
    }
  }
  for (const side of [-1, 1]) {
    for (let z = farWall + 0.72; z < Z; z += 1.45) {
      box(side * 4.968, 3.79, z, 1.45, 0.25, 0.08, m.border, Math.PI / 2);
    }
  }
  // Painted geometric bands and wood bosses are proposed finishes.
  for (let x = -4.8; x < 4.85; x += 0.24) {
    box(
      x,
      3.8,
      farWall + 0.293,
      0.055,
      0.055,
      0.02,
      m.ochre,
      0,
      "#fff",
      Math.PI / 4,
    );
    box(x, 3.8, 7.507, 0.055, 0.055, 0.02, m.ochre, 0, "#fff", Math.PI / 4);
  }
  // Horizontal palm-leaf packets. Small offsets and changes in binding, grain and height preserve silhouette at eye level.
  const colors = [
    "#d77c58",
    "#c4996f",
    "#e4be8a",
    "#80a6a0",
    "#9b8992",
    "#cb8866",
    "#b19e88",
    "#99806d",
  ];
  function bundle(
    x: number,
    y: number,
    z: number,
    angle: number,
    len: number,
    height: number,
    depth: number,
    color: string,
  ) {
    const local = (
      u: number,
      v: number,
      t: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
      tint: THREE.ColorRepresentation = "#ffffff",
    ) =>
      box(
        x + u * Math.cos(angle) + t * Math.sin(angle),
        y + v,
        z - u * Math.sin(angle) + t * Math.cos(angle),
        w,
        h,
        d,
        mat,
        angle,
        tint,
      );
    local(0, 0.012, 0, len + 0.02, 0.024, depth + 0.014, m.cover, color);
    local(
      0,
      height / 2 + 0.025,
      0,
      len,
      height,
      depth,
      m.edges,
      random() > 0.56 ? "#d9ba8a" : "#f8e7c2",
    );
    local(
      0,
      height + 0.038,
      0,
      len + 0.024,
      0.026,
      depth + 0.02,
      m.cover,
      color,
    );
    if (random() < 0.25) {
      const band = len * (0.4 + random() * 0.19);
      local(
        0,
        height * 0.5 + 0.026,
        0,
        band,
        height + 0.058,
        depth + 0.025,
        m.mat,
        color,
      );
      for (const sign of [-1, 1])
        local(
          sign * (band / 2 - 0.017),
          height * 0.5 + 0.03,
          0,
          0.009,
          height + 0.06,
          depth + 0.029,
          m.cord,
        );
    }
    for (const side of [-1, 1]) {
      const at = side * len * (0.23 + random() * 0.05);
      local(
        at,
        height / 2 + 0.022,
        0,
        0.013,
        height + 0.063,
        depth + 0.032,
        m.cord,
      );
      local(
        at + 0.009,
        height + 0.063,
        depth * 0.15,
        0.033,
        0.021,
        0.04,
        m.twist,
      );
    }
    return height + 0.061;
  }
  function shelf(x: number, z: number, angle: number, length: number) {
    const project = (
      u: number,
      v: number,
      t: number,
    ): [number, number, number] => [
      x + u * Math.cos(angle) + t * Math.sin(angle),
      v,
      z - u * Math.sin(angle) + t * Math.cos(angle),
    ];
    const plank = (
      u: number,
      v: number,
      t: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material,
    ) => box(...project(u, v, t), w, h, d, mat, angle);
    plank(0, 1.42, -0.29, length - 0.06, 2.49, 0.072, m.panel);
    for (const u of [-length / 2, 0, length / 2]) {
      plank(u, 1.37, 0.26, 0.11, 2.72, 0.13, m.darkWood);
      plank(u, 1.37, -0.25, 0.09, 2.72, 0.09, m.timber);
      plank(u, 0.13, 0.26, 0.16, 0.12, 0.17, m.honey);
      plank(u, 2.71, 0.22, 0.18, 0.11, 0.2, m.honey);
    }
    for (const h of [0.32, 0.87, 1.42, 1.97, 2.53]) {
      plank(0, h - 0.045, 0, length + 0.15, 0.09, 0.69, m.timber);
      plank(0, h - 0.065, 0.34, length + 0.19, 0.07, 0.045, m.honey);
      for (let i = 0; i < 4; i++) {
        if (random() < 0.16) continue;
        const u = ((i - 1.5) * length) / 4 + (random() - 0.5) * 0.09;
        const tiers = 1 + Math.floor(random() * 3);
        let top = h;
        for (let n = 0; n < tiers; n++) {
          const [bx, , bz] = project(
            u + (random() - 0.5) * 0.045,
            0,
            0.11 + (random() - 0.5) * 0.11,
          );
          top += bundle(
            bx,
            top,
            bz,
            angle + (random() - 0.5) * 0.15,
            0.42 + random() * 0.16,
            0.048 + random() * 0.048,
            0.14 + random() * 0.055,
            colors[Math.floor(random() * colors.length)],
          );
        }
      }
    }
    plank(0, 2.83, 0, length + 0.23, 0.13, 0.78, m.darkWood);
    plank(0, 2.92, 0, length + 0.33, 0.055, 0.84, m.honey);
    for (let i = 0; i < 4; i++) {
      const [bx, , bz] = project(((i - 1.5) * length) / 4, 0, -0.04);
      if (random() > 0.28)
        bundle(bx, 2.949, bz, angle, 0.54, 0.12, 0.23, colors[i]);
    }
    for (const u of [-length * 0.25, length * 0.25])
      plank(u, 2.82, 0.396, length * 0.5, 0.104, 0.012, m.border);
  }
  for (const z of [-19.8, -16.25, -12.7, -9.15, -5.6, -2.0, 1.65, 5.3])
    shelf(-4.64, z, Math.PI / 2, 3.33);
  for (const x of [-3.35, 3.3]) shelf(x, farWall + 0.65, 0, 2.85);
  // A framed closed doorway at the far end anchors the length of the aisle.
  for (const z of [farWall + 0.34, 7.5]) {
    box(0, 1.37, z, 2.55, 2.73, 0.15, m.darkWood);
    for (let i = -4; i < 4; i++)
      box(
        i * 0.27 + 0.14,
        1.4,
        z + Math.sign(-z) * 0.105,
        0.258,
        2.58,
        0.09,
        m.honey,
        0,
        i % 2 ? "#b7a088" : "#e3ceaf",
      );
    for (const y of [0.29, 1.55, 2.55])
      box(0, y, z + Math.sign(-z) * 0.16, 2.18, 0.105, 0.085, m.darkWood);
    for (const sx of [-1, 1])
      for (const y of [0.58, 1.08, 1.82, 2.23]) {
        box(
          sx * 0.57,
          y,
          z + Math.sign(-z) * 0.16,
          0.76,
          0.31,
          0.055,
          m.timber,
        );
        box(
          sx * 0.57,
          y,
          z + Math.sign(-z) * 0.19,
          0.16,
          0.16,
          0.035,
          m.honey,
          0,
          "#fff",
          Math.PI / 4,
        );
        box(
          sx * 0.57,
          y,
          z + Math.sign(-z) * 0.215,
          0.055,
          0.055,
          0.02,
          m.brass,
          0,
          "#fff",
          Math.PI / 4,
        );
      }
    for (const sx of [-1, 1]) {
      box(sx * 1.19, 1.42, z, 0.2, 2.88, 0.44, m.timber);
      box(sx * 0.23, 1.28, z + Math.sign(-z) * 0.22, 0.06, 0.15, 0.07, m.brass);
    }
    box(0, 2.91, z, 2.72, 0.22, 0.53, m.honey);
    box(0, 3.09, z, 2.98, 0.13, 0.6, m.darkWood);
  }
  // Seats and reading desks, pots for ink and small turned brass vessels.
  function vessel(
    x: number,
    y: number,
    z: number,
    scale: number,
    mat: THREE.Material,
    ink = false,
  ) {
    const profile = ink
      ? [
          [0, 0],
          [0.08, 0],
          [0.11, 0.04],
          [0.085, 0.1],
          [0.06, 0.12],
          [0.055, 0.11],
          [0.07, 0.04],
          [0, 0.02],
        ]
      : [
          [0, 0],
          [0.1, 0],
          [0.055, 0.05],
          [0.035, 0.16],
          [0.12, 0.17],
          [0.165, 0.235],
          [0.15, 0.245],
          [0.12, 0.2],
          [0.035, 0.18],
        ];
    const g = new THREE.LatheGeometry(
      profile.map(([a, b]) => new THREE.Vector2(a * scale, b * scale)),
      18,
    );
    const o = new THREE.Mesh(g, mat);
    o.position.set(x, y, z);
    o.castShadow = true;
    room.add(o);
  }
  const pickable: THREE.Object3D[] = [];
  for (const station of stations) {
    const { work, x, z } = station;
    const seat = readerSeat(station);
    box(seat.x, 0.04, seat.z, 0.92, 0.08, 0.79, m.mat);
    box(seat.x, 0.102, seat.z, 0.69, 0.044, 0.58, m.weft);
    box(x, 0.017, z + 0.25, 2.82, 0.023, 2.2, m.runner);
    box(x, 0.54, z, 2.2, 0.12, 1.03, m.honey);
    for (const sx of [-0.88, 0.88])
      for (const sz of [-0.37, 0.37]) {
        box(x + sx, 0.24, z + sz, 0.13, 0.48, 0.13, m.timber);
        box(x + sx, 0.1, z + sz, 0.17, 0.074, 0.17, m.darkWood);
      }
    box(x, 0.42, z + 0.39, 1.96, 0.12, 0.09, m.darkWood);
    box(x, 0.425, z + 0.439, 1.83, 0.075, 0.016, m.border);
    box(x, 0.42, z - 0.39, 1.96, 0.12, 0.09, m.darkWood);
    box(x - 0.38, 0.068, z + 0.87, 0.83, 0.105, 0.45, m.mat);
    bundle(x - 0.62, 0.6, z - 0.06, -0.08, 0.52, 0.085, 0.18, colors[1]);
    vessel(x + 0.7, 0.6, z - 0.17, 0.8, m.clay, true);
    vessel(x + 0.76, 0.6, z + 0.26, 0.72, m.brass);
    for (let i = 0; i < 3; i++)
      box(
        x + 0.57 + i * 0.028,
        0.618,
        z + 0.06,
        0.008,
        0.012,
        0.3,
        m.honey,
        -0.15 + i * 0.08,
      );
    const h = bundle(
      x + 0.04,
      0.6,
      z + 0.07,
      0.035,
      0.6,
      0.068,
      0.18,
      work === "wisdom" ? colors[0] : colors[3],
    );
    const marker = new THREE.Mesh(
      new THREE.BoxGeometry(0.72, 0.13, 0.36),
      new THREE.MeshBasicMaterial({ visible: false }),
    );
    marker.userData.work = work;
    marker.position.set(x + 0.04, 0.66, z + 0.07);
    room.add(marker);
    pickable.push(marker);
    if (work === "wisdom") {
      const map = new THREE.TextureLoader(manager).load(
        import.meta.env.BASE_URL + "manuscripts/met-2001-445c-table.webp",
      );
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 8;
      const leaf = new THREE.Mesh(
        new THREE.PlaneGeometry(0.58, 0.095),
        new THREE.MeshStandardMaterial({ map, roughness: 1 }),
      );
      leaf.rotation.x = -Math.PI / 2;
      leaf.rotation.z = -0.035;
      leaf.position.set(x + 0.04, 0.6 + h + 0.002, z + 0.07);
      room.add(leaf);
    }
  }
  // A cluster of ink and storage vessels, with a loose board and a reed case beside the working desk.
  for (const [x, z, r] of [
    [4.28, 2.7, 0.35],
    [4.51, 3.24, 0.23],
    [-3.25, -6.52, 0.29],
  ]) {
    const profile = [
      [0, 0],
      [0.47, 0],
      [0.62, 0.12],
      [0.9, 0.43],
      [1, 0.78],
      [0.8, 1.1],
      [0.46, 1.32],
      [0.44, 1.43],
      [0.54, 1.46],
      [0.53, 1.52],
      [0.37, 1.49],
      [0.35, 1.35],
    ];
    const pot = new THREE.Mesh(
      new THREE.LatheGeometry(
        profile.map(([a, b]) => new THREE.Vector2(a * r, b * r)),
        28,
      ),
      m.clay,
    );
    pot.position.set(x, 0, z);
    pot.castShadow = pot.receiveShadow = true;
    room.add(pot);
  }
  // Planted trees beyond the windows give the bright openings a depth cue.
  const crown = new THREE.IcosahedronGeometry(1, 1);
  for (let i = 0; i < 40; i++) {
    const o = new THREE.Mesh(crown, m.green);
    o.position.set(10 + random() * 12, 1 + random() * 4, random() * 38 - 19);
    o.scale.set(2 + random() * 2, 1.1 + random(), 2);
    room.add(o);
  }
  const unit = new THREE.BoxGeometry();
  for (const [material, items] of batches) {
    const group = new THREE.InstancedMesh(unit, material, items.length);
    items.forEach((item, i) => {
      group.setMatrixAt(i, item.matrix);
      group.setColorAt(i, item.color);
    });
    group.castShadow = true;
    group.receiveShadow = true;
    group.computeBoundingSphere();
    room.add(group);
  }
  return { room, pickable };
}
export function disposeArchive(room: THREE.Group) {
  const geometries = new Set<THREE.BufferGeometry>(),
    materials = new Set<THREE.Material>(),
    textures = new Set<THREE.Texture>();
  room.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (mesh instanceof THREE.InstancedMesh) mesh.dispose();
    geometries.add(mesh.geometry);
    for (const mat of ([] as THREE.Material[]).concat(mesh.material)) {
      materials.add(mat);
      for (const v of Object.values(mat))
        if (v instanceof THREE.Texture) textures.add(v);
    }
  });
  for (const g of geometries) g.dispose();
  for (const m of materials) m.dispose();
  for (const t of textures) t.dispose();
}
