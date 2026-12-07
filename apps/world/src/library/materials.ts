import * as THREE from "three";

export function seeded(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
function painted(
  w: number,
  h: number,
  draw: (c: CanvasRenderingContext2D) => void,
) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
export function libraryMaterials(manager: THREE.LoadingManager) {
  const random = seeded(1532),
    loader = new THREE.TextureLoader(manager);
  const photo = (id: string) => {
    const t = loader.load(import.meta.env.BASE_URL + "tex/" + id + "_diff.jpg");
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 4;
    return t;
  };
  const woodGrain = painted(512, 64, (c) => {
    c.fillStyle = "#b99d81";
    c.fillRect(0, 0, 512, 64);
    for (let i = 0; i < 420; i++) {
      const y = random() * 64;
      c.strokeStyle = `rgba(50,26,8,${random() * 0.29})`;
      c.lineWidth = 0.4 + random() * 1.4;
      c.beginPath();
      c.moveTo(-5, y);
      c.bezierCurveTo(95, y - 3, 220, y + 4, 520, y + (random() - 0.5) * 3);
      c.stroke();
    }
  });
  const edges = painted(512, 96, (c) => {
    c.fillStyle = "#e3c791";
    c.fillRect(0, 0, 512, 96);
    for (let i = 0; i < 32; i++) {
      const y = i * 3;
      c.strokeStyle = `rgba(75,45,20,${0.23 + random() * 0.43})`;
      c.lineWidth = 0.65;
      c.beginPath();
      c.moveTo(0, y);
      c.bezierCurveTo(110, y + 2, 340, y - 1, 512, y + 0.7);
      c.stroke();
    }
    for (let i = 0; i < 380; i++) {
      c.fillStyle = `rgba(132,87,45,${random() * 0.12})`;
      c.fillRect(random() * 512, random() * 96, 10 + random() * 48, 0.7);
    }
  });
  const weave = painted(256, 128, (c) => {
    c.fillStyle = "#b09a70";
    c.fillRect(0, 0, 256, 128);
    for (let y = 0; y < 128; y += 3)
      for (let x = 0; x < 256; x += 7) {
        c.fillStyle = ["#b9a37b", "#a88e61", "#c2ac80", "#a28c67"][
          Math.floor(random() * 4)
        ];
        c.fillRect(x + (y % 2) * 3, y, 6, 2);
      }
    for (const y of [3, 9, 16, 110, 117, 124]) {
      c.fillStyle = "#754933";
      c.fillRect(0, y, 256, 2);
    }
  });
  // Project-authored joinery motifs. These are decorative studies, never facsimiles.
  const rosette = painted(256, 256, (c) => {
    c.fillStyle = "#68402a";
    c.fillRect(0, 0, 256, 256);
    for (const [n, color] of [
      [8, "#bb9256"],
      [14, "#48271f"],
      [22, "#977245"],
    ] as const) {
      c.strokeStyle = color;
      c.lineWidth = 3;
      c.strokeRect(n, n, 256 - 2 * n, 256 - 2 * n);
    }
    c.translate(128, 128);
    for (let i = 0; i < 16; i++) {
      c.rotate(Math.PI / 8);
      c.beginPath();
      c.moveTo(0, -13);
      c.bezierCurveTo(-32, -45, -14, -69, 0, -95);
      c.bezierCurveTo(14, -69, 32, -45, 0, -13);
      c.fillStyle = i % 2 ? "#ae7940" : "#985836";
      c.fill();
      c.lineWidth = 2;
      c.strokeStyle = "#d3ab6a";
      c.stroke();
      c.beginPath();
      c.moveTo(0, -20);
      c.quadraticCurveTo(-4, -56, 0, -86);
      c.stroke();
    }
    for (const [r, color] of [
      [19, "#542d23"],
      [15, "#c4944f"],
      [8, "#684a36"],
    ] as const) {
      c.beginPath();
      c.arc(0, 0, r, 0, 2 * Math.PI);
      c.fillStyle = color;
      c.fill();
    }
  });
  const border = painted(384, 64, (c) => {
    c.fillStyle = "#783d2b";
    c.fillRect(0, 0, 384, 64);
    for (const y of [3, 8, 55, 60]) {
      c.fillStyle = "#d2a663";
      c.fillRect(0, y, 384, 2);
    }
    for (let x = -24; x < 400; x += 48) {
      c.strokeStyle = "#d7b06c";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 32);
      c.quadraticCurveTo(x + 12, 4, x + 24, 32);
      c.quadraticCurveTo(x + 36, 60, x + 48, 32);
      c.stroke();
      c.beginPath();
      c.ellipse(x + 24, 32, 6, 10, 0, 0, 2 * Math.PI);
      c.fillStyle = "#75806a";
      c.fill();
      c.stroke();
    }
  });
  const shaft = painted(256, 512, (c) => {
    c.fillStyle = "#a26f49";
    c.fillRect(0, 0, 256, 512);
    for (let n = 0; n < 440; n++) {
      const x = random() * 256;
      c.strokeStyle = `rgba(53,27,17,${0.1 + random() * 0.27})`;
      c.lineWidth = random() * 1.6;
      c.beginPath();
      c.moveTo(x, 0);
      c.bezierCurveTo(x + 8, 178, x - 9, 255, x + 3, 512);
      c.stroke();
    }
    for (let x = 16; x < 256; x += 32) {
      c.strokeStyle = "#c39360";
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(x, 70);
      c.quadraticCurveTo(x - 10, 195, x, 381);
      c.quadraticCurveTo(x + 10, 195, x, 70);
      c.stroke();
    }
  });
  const runner = painted(256, 384, (c) => {
    c.fillStyle = "#96472f";
    c.fillRect(0, 0, 256, 384);
    for (let i = 0; i < 4200; i++) {
      c.fillStyle = random() < 0.5 ? "#9c5236" : "#90432f";
      c.fillRect(random() * 256, random() * 384, 3, 1);
    }
    for (const edge of [6, 15, 22]) {
      c.strokeStyle = edge === 15 ? "#657369" : "#cf9a63";
      c.lineWidth = edge === 15 ? 6 : 2;
      c.strokeRect(edge, edge, 256 - 2 * edge, 384 - 2 * edge);
    }
    for (let y = 57; y < 370; y += 67)
      for (const x of [57, 128, 199]) {
        c.fillStyle = "#c18b5b";
        c.beginPath();
        c.moveTo(x, y - 8);
        c.lineTo(x + 11, y);
        c.lineTo(x, y + 8);
        c.lineTo(x - 11, y);
        c.closePath();
        c.fill();
        c.fillStyle = "#724d3c";
        c.fillRect(x - 2, y - 2, 4, 4);
      }
  });
  const m = (color: string, map?: THREE.Texture, metalness = 0) =>
    new THREE.MeshStandardMaterial({
      color,
      map: map ?? null,
      roughness: metalness ? 0.39 : 0.85,
      metalness,
    });
  const lime = loader.load(
    import.meta.env.BASE_URL + "manuscripts/archive-lime-plaster.webp",
  );
  lime.wrapS = lime.wrapT = THREE.RepeatWrapping;
  lime.colorSpace = THREE.SRGBColorSpace;
  lime.anisotropy = 4;
  return {
    plaster: m("#ffeecc", lime),
    brick: m("#cfa88b", photo("medieval_red_brick")),
    floor: m("#e6c5a4", photo("clay_plaster")),
    paving: m("#e6d3b8", lime),
    rosette: m("#f8dfb8", rosette),
    border: m("#f8dfb8", border),
    weft: m("#a25c3a", weave),
    runner: m("#e3c9a4", runner),
    shaft: m("#f6e0c2", shaft),
    timber: m("#c7a986", woodGrain),
    darkWood: m("#9d8268", woodGrain),
    honey: m("#e4c8a1", woodGrain),
    panel: m("#c8ac86", woodGrain),
    red: m("#9e4d32"),
    ochre: m("#c69354"),
    lime: m("#e2cfaa"),
    charcoal: m("#514642"),
    stone: m("#a69b87", photo("clay_plaster")),
    edges: m("#f2ddbc", edges),
    cover: m("#ffeee3", woodGrain),
    cord: m("#cfb382"),
    twist: m("#81674d"),
    mat: m("#f1d19a", weave),
    brass: m("#bd9452", undefined, 0.64),
    clay: m("#a56a48"),
    pigment: m("#39312a"),
    green: m("#71805a"),
  };
}
export type LibraryMaterials = ReturnType<typeof libraryMaterials>;
