import {writtenLeaf,folioPacket,colouredSurface} from "../generate/furnishings";
import { useMemo, useEffect } from "react";
import * as THREE from "three";
import { folioStand } from "../generate/folioStand";
import { useFrame } from "@react-three/fiber";
import { meshHeight } from "./terrain";
import { toWorld } from "../generate/placement";
import { standingBounds, buildStructures, stateAt } from "../generate/structures";
import { FOLIOS } from "../sim/folios";
import { useStore } from "../store";

/**
 * Reading stands with a palm-leaf folio on each: a low wooden book-rest, the leaf bundle between painted boards,
 * a faint warm glint so they can be found. E or click picks one up (see ui/FolioCard).
 */
export function Folios() {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const found = useStore((s) => s.found);
  const placed = useMemo(() => {
    const ss = new Map(buildStructures().map((s) => [s.id, s]));
    return FOLIOS.flatMap((f) => {
      const s = ss.get(f.place);
      if (!s) return [];
      const st = stateAt(s, year, dating).state;
      if (st !== "standing") return [];
      let lx = 0, lz = 0, y = 0;
      if (s.plan) {
        const p = s.plan;
        if (f.at === "court") { lx = -p.court.x + 2.2; lz = p.court.z * 0.55; y = p.COURT; }
        else if (f.at === "verandah") { lx = p.ring.x * 0.4; lz = -p.ring.z - 0.2; y = p.L0; }
        else { lx = -p.hx - 2.6; lz = 2.4; y = p.L0; } // in the entrance hall
      } else {
        const bb = standingBounds(s);
        const d = { north: [0, (s.templeAccess?.northZ ?? bb.min.z) - 4], south: [0, bb.max.z + 4], east: [bb.max.x + 4, 3], west: [bb.min.x - 4, 3] } as const;
        [lx, lz] = d[f.at as keyof typeof d] ?? d.east;
      }
      const r = (s.rot * Math.PI) / 180;
      const position = toWorld(s, lx, lz);
      return [{ f, x: position.x, z: position.y, y: s.plan ? y : meshHeight(position.x, position.y), rot: r }];
    });
  }, [year, dating]);
  const mats = useMemo(() => ({
    wood: new THREE.MeshStandardMaterial({ color: "#5b3a20", roughness: 0.7 }),
    board: new THREE.MeshStandardMaterial({ color: "#8f2a16", roughness: 0.6 }),
    leaf: new THREE.MeshStandardMaterial({ color: "#d8b878", roughness: 0.8, emissive: new THREE.Color("#5a3a08"), emissiveIntensity: 0.6 }),
    glow: new THREE.MeshBasicMaterial({ color: "#ffcf7a", transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }),
  }), []);
  const geos = useMemo(()=>{
    const place=(g:THREE.BufferGeometry)=>g.translate(0,.02,0).rotateX(-.25).translate(0,.36,0);
    return {...folioStand(),packet:place(folioPacket(true)),leaf:place(writtenLeaf())};
  }, []);
  useEffect(()=>{
    const map=new THREE.TextureLoader().load(import.meta.env.BASE_URL+"manuscripts/met-2001-445c-table.webp");
    map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=8;
    mats.leaf.map=map;mats.leaf.needsUpdate=true;
    return ()=>{map.dispose();};
  },[mats]);
  // unfound leaves glint softly (emissive pulse), found ones are plain
  useFrame(({ clock }) => { mats.leaf.emissiveIntensity = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.2)); });
  if (mode === "plan") return null;
  return (
    <group>
      {placed.map(({ f, x, z, y, rot }) => (
        <group key={f.id} name={`folio:${f.id}`} position={[x, y, z]} rotation={[0, rot, 0]}>
          <mesh geometry={geos.legs} material={mats.wood} castShadow receiveShadow userData={{ folio: f.id }} />
          <mesh geometry={geos.top} material={mats.wood} castShadow userData={{ folio: f.id }} />
          <mesh geometry={geos.packet} material={colouredSurface} userData={{ folio: f.id }} />
          <mesh geometry={geos.leaf} material={mats.leaf} userData={{ folio: f.id }} />
        </group>
      ))}
    </group>
  );
}
