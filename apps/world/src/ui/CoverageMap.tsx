import { useId, useMemo } from "react";
import * as THREE from "three";
import { db } from "../content";
import { stateAt, type Structure } from "../generate/structures";
import type { Dating } from "../generate/chronology";
import { toWorld } from "../generate/placement";

type Point = [number, number];

function modelOutline(s: Structure): Point[] {
  const bounds = new THREE.Box3();
  for (const part of s.states.standing) {
    if (!part.geometry.boundingBox) part.geometry.computeBoundingBox();
    bounds.union(part.geometry.boundingBox!);
  }
  const { min, max } = bounds;
  return [[min.x,min.z],[max.x,min.z],[max.x,max.z],[min.x,max.z]].map(([x,z]) => {
    const p = toWorld(s,x,z);
    return [p.x,p.y];
  });
}

export function CoverageMap({ structures, year, dating, selected, choose }: {
  structures: Structure[];
  year: number;
  dating: Dating;
  selected: string;
  choose: (id: string) => void;
}) {
  const titleId = useId();
  const shapes = useMemo(() => structures.map(s => {
    const item = db.layout.structures.find(l => l.id === s.id)!;
    const mapped = db.footprints.find(f => f.osm === item.footprint?.osm);
    const points = item.surveyRing ?? mapped?.points ?? modelOutline(s);
    const short = s.id.replace("place:monastery-","M").replace("place:temple-","T").toUpperCase();
    return { s, mapped: Boolean(item.surveyRing || mapped), points: points.map(([x,z]) => `${z},${x}`).join(" "), short, certainty: item.identification.certainty };
  }), [structures]);
  const active = shapes.filter(({s}) => stateAt(s,year,dating).state !== "absent");
  const mapped = active.filter(p => p.mapped);
  const working = active.filter(p => !p.mapped);
  function identification(items: typeof active) {
    return [...new Set(items.map(p => p.certainty))].join(", ");
  }

  if (!active.length) return <p>No modeled building appears in {year} CE under this dating choice.</p>;
  return (
    <figure className="coverage-map">
      <svg viewBox="-615 -145 690 370" aria-labelledby={titleId} role="group">
        <title id={titleId}>Campus placement evidence in {year} CE. North points left.</title>
        <text x="-590" y="-110" fontSize="20">← N</text>
        <path d="M -490 -116 h 50 m -50 -4 v 8 m 50 -8 v 8" fill="none" stroke="currentColor" strokeWidth="2" />
        <text x="-428" y="-109" fontSize="17">50 m</text>
        {active.map(({s,mapped,points,short,certainty}) => {
          const label = `${s.name}, ${mapped ? "mapped footprint" : "working envelope"}, ${certainty} identification`;
          return <g key={s.id} role="button" tabIndex={0} aria-label={label} aria-pressed={s.id === selected}
            className={s.id === selected ? "selected" : undefined}
            onClick={() => choose(s.id)}
            onKeyDown={e => {
              if (e.key === "Enter" || e.key === " ") { e.preventDefault(); choose(s.id); }
            }}>
            <title>{label}</title>
            <polygon className={mapped ? "mapped" : "working"} points={points}/>
            <text x={s.z} y={s.x} textAnchor="middle" dominantBaseline="central">{short}</text>
          </g>;
        })}
      </svg>
      <figcaption>
        {mapped.length > 0 && <span><i/> {mapped.length} mapped footprints · {identification(mapped)} identification</span>}
        {working.length > 0 && <span><i className="working"/> {working.length} working envelopes · {identification(working)} identification</span>}
      </figcaption>
      <p>Labels identify monasteries (M) and temples (T). Select a footprint to inspect its identification and sources. {String(db.claimsById.get("claim:monastery-5.annexe-location.asi-ar-1930-34")!.value)} <a href="https://ignca.gov.in/Asi_data/21780.pdf#page=192" target="_blank" rel="noreferrer">Survey plate LXXI ↗</a> · <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">© OpenStreetMap contributors</a></p>
    </figure>
  );
}
