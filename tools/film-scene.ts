/** Vite SSR entry. Share the actual generator, terrain and roster with the walk. */
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { Document, NodeIO } from "@gltf-transform/core";
import * as THREE from "three";
import { db } from "../apps/world/src/content";
import { buildStructures, stateAt } from "../apps/world/src/generate/structures";
import { devotionalPanel, type PanelPose } from "../apps/world/src/generate/templeFabric";
import { imageGeometry } from "../apps/world/src/scene/sculpture";
import {
  GROUND,
  PONDS,
  meshHeight,
  waterStage,
  pondAt,
  padDist,
  parcelAt,
  outsideSite,
} from "../apps/world/src/scene/terrain";
import { lessonBay } from "../apps/world/src/sim/rooms";
import { buildPaths, pathEdge } from "../apps/world/src/sim/paths";
import { buildWorld, sample, ACTIVITIES, type Sample } from "../apps/world/src/sim/routine";
import { mangoGroveClaim, mangoFormClaim } from "../apps/world/src/sim/plants";

export async function exportScene(out: string, year: number) {
  const day = 235;
  if (!Number.isInteger(year)) throw new Error("Supply the student walk year");
  const structures = buildStructures(),
    level = waterStage(day);
  const paths = buildPaths(structures, year);
  const { agents, pulpits } = buildWorld(structures, year, 650, undefined, "earliest", level);
  const doc = new Document(),
    scene = doc.createScene(),
    buffer = doc.createBuffer();
  const geoCache = new Map<THREE.BufferGeometry, ReturnType<typeof doc.createMesh>>();
  function mesh(geo: THREE.BufferGeometry) {
    const cached = geoCache.get(geo);
    if (cached) return cached;
    const p = doc.createPrimitive();
    for (const [attr, key] of [
      ["position", "POSITION"],
      ["normal", "NORMAL"],
      ["uv", "TEXCOORD_0"],
    ]) {
      const a = geo.getAttribute(attr);
      if (a)
        p.setAttribute(
          key,
          doc
            .createAccessor()
            .setBuffer(buffer)
            .setType(a.itemSize === 3 ? "VEC3" : "VEC2")
            .setArray(new Float32Array(a.array)),
        );
    }
    if (geo.index)
      p.setIndices(
        doc
          .createAccessor()
          .setBuffer(buffer)
          .setType("SCALAR")
          .setArray(
            geo.index.array instanceof Uint16Array
              ? new Uint16Array(geo.index.array)
              : new Uint32Array(geo.index.array),
          ),
      );
    const m = doc.createMesh().addPrimitive(p);
    geoCache.set(geo, m);
    return m;
  }
  const buildings = [];
  for (const s of structures) {
    const { state, uncertainDate } = stateAt(s, year);
    if (state === "absent") continue;
    const group = doc
      .createNode(s.id)
      .setTranslation([s.x, 0, s.z])
      .setRotation([0, Math.sin((s.rot * Math.PI) / 360), 0, Math.cos((s.rot * Math.PI) / 360)]);
    scene.addChild(group);
    const add = (geo: THREE.BufferGeometry, kind: string, certainty: string, m?: THREE.Matrix4) => {
      const n = doc.createNode(kind).setMesh(mesh(geo)).setExtras({ kind, certainty, place: s.id });
      if (m) n.setMatrix(m.elements);
      group.addChild(n);
    };
    for (const part of s.states[state]) add(part.geometry, part.kind === "well" ? "brick" : part.kind, part.certainty);
    if (state === "standing") {
      for (const im of s.images ?? []) add(imageGeometry(im.pose, "near"), im.finish, "analogy", im.m);
      for (const [pose, matrices] of Object.entries(s.templePanels ?? {})) {
        const panel = devotionalPanel(pose as PanelPose);
        const standing = pose === "standing";
        const scale = standing ? 1.04 : 0.98;
        const fit = new THREE.Matrix4().makeScale(scale, scale, scale).setPosition(0, 0.154, 0.03);
        for (const transform of matrices) {
          add(panel.clay, "earth", "inferred", transform);
          add(panel.frame, "brick", "inferred", transform);
          add(
            imageGeometry(standing ? "standing" : "seated", "near"),
            "stucco",
            "analogy",
            transform.clone().multiply(fit),
          );
        }
      }
    }
    const { id, x, z, rot, plan, usedClaims, templeAccess, built } = s;
    buildings.push({ id, x, z, rot, plan, usedClaims, templeAccess, built, state, uncertainDate });
  }
  await new NodeIO().write(resolve(out, "campus.glb"), doc);
  const school = structures.find((s) => s.id === "place:monastery-4")!;
  const bay = lessonBay(school);
  const pupil = agents.find(
    (a) =>
      a.role === "novice" &&
      a.segs.some(
        (seg) =>
          seg.act === "forenoonLecture" &&
          seg.route.at(-1)?.x === bay.fellow.x &&
          seg.route.at(-1)?.z === bay.fellow.y,
      ),
  );
  if (!pupil) throw new Error("This year has no staged walk to the teaching bay.");
  const walk = pupil.segs.find((s) => s.act === "rest" && s.route.length > 2)!;
  if (!walk || walk.route.length < 6) throw new Error("Cannot frame the pond return route.");
  const start = walk.from;
  const lecture = pupil.segs.find((s) => s.act === "forenoonLecture")!.from + 0.25;
  function cast(hour: number) {
    return agents.flatMap((a) => {
      const at = (sec: number) => {
        const t: Sample = { pos: new THREE.Vector3(), pose: "hidden", act: "sleep", heading: 0, walkPhase: 0 };
        sample(a, hour + sec / 3600, t);
        return t;
      };
      const t = at(0);
      if (t.pose === "hidden") return [];
      const track = Array.from({ length: 25 }, (_, i) => {
        const { pos, heading } = at(i / 4);
        return [...pos.toArray(), heading];
      });
      const { id, role, age, height, lay, home } = a;
      return [{ id, role, age, height, lay, home, pose: t.pose, act: t.act, robe: a.robe.toArray(), track }];
    });
  }
  const claims = new Set([mangoGroveClaim, mangoFormClaim, ...buildings.flatMap((b) => b.usedClaims)]);
  for (const act of Object.values(ACTIVITIES)) if ("claim" in act && act.claim) claims.add(act.claim);
  const evidence = [...claims].map((id) => {
    const claim = db.claimsById.get(id);
    if (!claim) throw new Error("Missing evidence for " + id);
    return claim;
  });
  const citations = [...new Set(evidence.flatMap((c) => c.evidence))].map((id) => {
    const excerpt = db.excerpts.get(id)!;
    const { source, locator } = excerpt;
    return { id, source, locator, citation: db.sources.get(source)!.citation };
  });
  const film = {
    year,
    day,
    level,
    buildings,
    paths,
    ponds: PONDS,
    bay,
    pulpits,
    pupil: pupil.id,
    route: walk.route,
    start,
    lecture,
    dawn: cast(start),
    class: cast(lecture),
    evidence,
    citations,
  };
  console.log(
    "Film export",
    year,
    buildings.length,
    "buildings,",
    evidence.length,
    "claims,",
    citations.length,
    "excerpt references",
  );
  // Surface grid in the same orientation and diagonal as the walkable ground.
  const { n: cells, cell: spacing, x0, z0 } = GROUND;
  const n = cells + 1;
  const grid = new Float32Array(n * n),
    fields = new Float32Array(n * n),
    groves = [];
  let seed = 917;
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 32;
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = x0 + i * spacing,
        z = z0 + j * spacing;
      grid[j * n + i] = meshHeight(x, z);
      const cell = parcelAt(x, z);
      fields[j * n + i] =
        1 +
        THREE.MathUtils.smoothstep(outsideSite(x, z), 60, 130) * (cell.edge < 1.2 ? -0.37 : (cell.r - 0.5) * 1.06);
      if (rand() > 0.12 || Math.hypot(x, z + 165) > 900) continue;
      const px = x + 3 * rand(),
        pz = z + 3 * rand(),
        y = meshHeight(px, pz);
      if (pondAt(px, pz) || padDist(px, pz) < 4 || pathEdge(paths, px, pz) < 2.8 || y < level + 0.15) continue;
      groves.push([px, y, pz]);
    }
  await writeFile(resolve(out, "fields.f32"), Buffer.from(fields.buffer));
  await writeFile(resolve(out, "terrain.f32"), Buffer.from(grid.buffer));
  const manifest = { ...film, groves, grid: { n, spacing, x0, z0 } };
  await writeFile(resolve(out, "film.json"), JSON.stringify(manifest));
  return manifest;
}
