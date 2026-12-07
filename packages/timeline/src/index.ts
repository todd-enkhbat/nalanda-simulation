/**
 * Walk Nālandā — time engine.
 * Fuzzy spans, picking the best-supported value of a property for a given year,
 * and solar position for Nālandā. Pure functions; see docs/ARCHITECTURE.md §4.
 */
import type { Claim, TimeSpan, Certainty } from "@nalanda/schema";

export const NALANDA = { lat: 25.1357, lon: 85.4436 } as const;

/* ───────────── fuzzy spans ───────────── */

const ramp = (x: number, a: number, b: number) => (b <= a ? (x >= a ? 1 : 0) : Math.min(1, Math.max(0, (x - a) / (b - a))));

/**
 * How strongly `span` holds at `year`, 0..1.
 * Ramps up across start.earliest→start.latest, down across end.earliest→end.latest.
 * No end = still standing / ongoing.
 */
export function presence(span: TimeSpan | undefined, year: number): number {
  if (!span) return 1;
  const up = ramp(year, span.start.earliest, span.start.latest);
  if (!span.end) return up;
  const down = 1 - ramp(year, span.end.earliest, span.end.latest);
  return Math.min(up, down);
}

/** Midpoint year of a fuzzy bound — for labels. */
export const mid = (b: { earliest: number; latest: number }) => Math.round((b.earliest + b.latest) / 2);

export function formatSpan(span: TimeSpan): string {
  const f = (b: { earliest: number; latest: number }) =>
    b.earliest === b.latest ? `${b.earliest}` : `c. ${mid(b)} (${b.earliest}–${b.latest})`;
  return span.end ? `${f(span.start)} → ${f(span.end)}` : `${f(span.start)} →`;
}

/* ───────────── resolving claims ───────────── */

export const CERTAINTY_RANK: Record<Certainty, number> = { attested: 4, inferred: 3, analogy: 2, conjecture: 1 };
const STATUS_RANK = { accepted: 3, disputed: 2, legend: 1 } as const;

export interface Resolved<T = unknown> {
  value: T;
  claim: Claim;
  /** Other claims for the same subject+property, ordered best first. */
  others: Claim[];
  /** 0..1 temporal weight of the chosen claim at this year. */
  weight: number;
}

/** Index claims by `subject|property`. */
export function indexClaims(claims: Claim[]): Map<string, Claim[]> {
  const m = new Map<string, Claim[]>();
  for (const c of claims) {
    const k = `${c.subject}|${c.property}`;
    const list = m.get(k);
    if (list) list.push(c);
    else m.set(k, [c]);
  }
  return m;
}

/**
 * Best-supported value of `property` for `subject` at `year`.
 * Order: temporal presence > status (accepted > disputed > legend) > certainty.
 * Legend never wins over a non-legend claim.
 */
export function resolve<T = unknown>(
  index: Map<string, Claim[]>,
  subject: string,
  property: string,
  year?: number,
): Resolved<T> | undefined {
  const list = index.get(`${subject}|${property}`);
  if (!list?.length) return undefined;
  const scored = list
    .map((c) => ({ c, w: year === undefined ? 1 : presence(c.valid, year) }))
    .filter((s) => s.w > 0)
    .sort(
      (a, b) =>
        STATUS_RANK[b.c.status] - STATUS_RANK[a.c.status] ||
        CERTAINTY_RANK[b.c.certainty] - CERTAINTY_RANK[a.c.certainty] ||
        b.w - a.w,
    );
  if (!scored.length) return undefined;
  const [best, ...rest] = scored;
  return { value: best.c.value as T, claim: best.c, others: rest.map((s) => s.c), weight: best.w };
}

/** All claims about a subject, best first within each property. */
export function claimsAbout(index: Map<string, Claim[]>, subject: string): Claim[] {
  const out: Claim[] = [];
  for (const [k, list] of index) if (k.startsWith(`${subject}|`)) out.push(...list);
  return out.sort((a, b) => a.property.localeCompare(b.property) || CERTAINTY_RANK[b.certainty] - CERTAINTY_RANK[a.certainty]);
}

/* ───────────── units ───────────── */

/**
 * Parse an imperial measurement as written in the ASI reports into metres.
 * Accepts numbers (assumed feet), "203 ft", "6 ft 6 in", "6'6\"", "208'1\"", {feet, inches}, {value, unit}.
 */
export function toMetres(value: unknown, unit?: string): number | undefined {
  const FT = 0.3048, IN = 0.0254;
  if (typeof value === "number") {
    if (!unit || /ft|feet|foot/i.test(unit)) return value * FT;
    if (/^m$|metre|meter/i.test(unit)) return value;
    if (/in/i.test(unit)) return value * IN;
    return undefined;
  }
  if (typeof value === "string") {
    const s = value.replace(/[’′]/g, "'").replace(/[”″]/g, '"');
    const m = s.match(/(\d+(?:\.\d+)?)\s*(?:'|ft\.?|feet|foot)\s*(?:(\d+(?:\.\d+)?)\s*(?:"|in\.?|inches?))?/i);
    if (m) return Number(m[1]) * FT + (m[2] ? Number(m[2]) * IN : 0);
    const mm = s.match(/(\d+(?:\.\d+)?)\s*m\b/);
    if (mm) return Number(mm[1]);
    const n = Number(s);
    return Number.isFinite(n) ? toMetres(n, unit) : undefined;
  }
  if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    if (typeof o.feet === "number") return o.feet * FT + (typeof o.inches === "number" ? o.inches * IN : 0);
    if (typeof o.ft === "number") return o.ft * FT + (typeof o.in === "number" ? o.in * IN : 0);
    if ("value" in o) return toMetres(o.value, (o.unit as string) ?? unit);
    if (typeof o.metres === "number") return o.metres;
    if (typeof o.m === "number") return o.m;
  }
  return undefined;
}

/* ───────────── sun ───────────── */

const rad = Math.PI / 180;

/**
 * Solar altitude/azimuth (degrees; azimuth clockwise from north) at Nālandā for a
 * proleptic-Gregorian date and local apparent hour. Uses day-of-year declination and
 * hour angle — accurate to ~1° for lighting, ignores long-term orbital drift.
 */
export function sunPosition(dayOfYear: number, localSolarHour: number, lat: number = NALANDA.lat) {
  const g = (2 * Math.PI / 365) * (dayOfYear - 1 + (localSolarHour - 12) / 24);
  const decl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const ha = (localSolarHour - 12) * 15 * rad;
  const phi = lat * rad;
  const sinAlt = Math.sin(phi) * Math.sin(decl) + Math.cos(phi) * Math.cos(decl) * Math.cos(ha);
  const alt = Math.asin(sinAlt);
  const cosAz = (Math.sin(decl) - Math.sin(alt) * Math.sin(phi)) / (Math.cos(alt) * Math.cos(phi));
  let az = Math.acos(Math.min(1, Math.max(-1, cosAz)));
  if (ha > 0) az = 2 * Math.PI - az;
  return { altitude: alt / rad, azimuth: az / rad, declination: decl / rad };
}

/** Unit vector toward the sun in the world frame (+X east, +Y up, +Z south). */
export function sunVector(dayOfYear: number, localSolarHour: number) {
  const { altitude, azimuth } = sunPosition(dayOfYear, localSolarHour);
  const a = altitude * rad, z = azimuth * rad;
  return { x: Math.cos(a) * Math.sin(z), y: Math.sin(a), z: -Math.cos(a) * Math.cos(z) };
}
