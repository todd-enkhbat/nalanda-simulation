import layout from "../../../../data/layout/site-local.json";
import water from "../../../../data/geo/osm-nalanda-water.geojson?raw";
import villages from "../../../../data/geo/osm-nalanda-villages.geojson?raw";

export type Point = [number, number];
export function localPoint(lon: number, lat: number): Point {
  const { origin } = layout;
  return [(lon - origin.lon) * 111320 * Math.cos(origin.lat * Math.PI / 180), -(lat - origin.lat) * 111320];
}
function polygons(raw: string) {
  type Feature = { properties: {osm_id: string}; geometry: { coordinates: Point[][] } };
  return new Map<string, Point[]>((JSON.parse(raw).features as Feature[]).map(f => {
    const ring = f.geometry.coordinates[0].slice(0, -1).map(([lon,lat]) => localPoint(lon,lat));
    // Positive signed area gives every edge the same inward normal.
    const cross = ring.reduce((sum,[x,z],i) => {
      const next = ring[(i+1)%ring.length];
      return sum + x*next[1] - z*next[0];
    },0);
    return [f.properties.osm_id, cross < 0 ? ring.reverse() : ring];
  }));
}
export const tanks = polygons(water);
export const settlements = polygons(villages);

export function bounds(points: Point[]) {
  const xs = points.map(p => p[0]), zs = points.map(p => p[1]);
  const w = Math.max(...xs)-Math.min(...xs), d = Math.max(...zs)-Math.min(...zs);
  return {x: Math.min(...xs)+w/2, z: Math.min(...zs)+d/2, w, d};
}
export function signedDistance(ring: Point[], x: number, z: number) {
  let inside = false, best = Infinity;
  for (let i=0,j=ring.length-1; i<ring.length; j=i++) {
    const [a,b]=ring[j], [c,d]=ring[i];
    if ((b>z)!==(d>z) && x < a+(c-a)*(z-b)/(d-b)) inside=!inside;
    const dx=c-a, dz=d-b;
    const t=Math.max(0,Math.min(1,((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz || 1)));
    best=Math.min(best,(x-a-t*dx)**2+(z-b-t*dz)**2);
  }
  return (inside?-1:1)*Math.sqrt(best);
}
export function shoreEdges(ring: Point[]) {
  return ring.map(([x,z],i) => {
    const [bx,bz]=ring[(i+1)%ring.length], dx=bx-x, dz=bz-z, length=Math.hypot(dx,dz);
    return {x,z,length,tx:dx/length,tz:dz/length};
  }).filter(e=>e.length>0);
}
export function nearestBank(ring: Point[], x: number, z: number) {
  let best=Infinity;
  let bank={x:0,z:0,nx:0,nz:0};
  for (const e of shoreEdges(ring)) {
    const t=Math.max(0,Math.min(e.length,(x-e.x)*e.tx+(z-e.z)*e.tz));
    const px=e.x+t*e.tx,pz=e.z+t*e.tz,dd=(px-x)**2+(pz-z)**2;
    if(dd<best){best=dd;bank={x:px,z:pz,nx:-e.tz,nz:e.tx};}
  }
  return bank;
}
export function marginPoint(ring: Point[], fraction: number, outward: number): Point {
  const edges=shoreEdges(ring);
  let at=fraction*edges.reduce((sum,e)=>sum+e.length,0);
  for(const e of edges){
    if(at<=e.length) return [e.x+e.tx*at+e.tz*outward,e.z+e.tz*at-e.tx*outward];
    at-=e.length;
  }
  return ring[0];
}

/** Keep the village node when it falls inside the mapped area. Otherwise use the
 * deepest interior grid sample as the working core. This is a staging decision. */
export function villageCore(id: string, x: number, z: number) {
  const outline=settlements.get("way/"+id)!;
  const b=bounds(outline);
  if (signedDistance(outline,x,z)>-12) {
    let clearance=0;
    for (let i=1;i<25;i++) for(let j=1;j<25;j++) {
      const px=b.x+(i/25-0.5)*b.w, pz=b.z+(j/25-0.5)*b.d;
      const depth=-signedDistance(outline,px,pz);
      if(depth>clearance){x=px;z=pz;clearance=depth;}
    }
  }
  const scale=Math.sqrt(0.4);
  const core: Point[]=outline.map(([px,pz])=>[x+(px-x)*scale,z+(pz-z)*scale]);
  return {x,z,core,outline};
}
