/**
 * Weather at Nālandā (south Bihar) by day of year and hour — a climatological model, deterministic per day so a
 * given date always shows the same sky. Monthly rain days follow Patna/Gaya normals (IMD), rounded; dawn fog in
 * Dec–Jan and spring haze are typical of the Gangetic plain. This is atmosphere, not evidence about a particular day.
 */
export type WeatherKind = "auto" | "clear" | "mist" | "overcast" | "rain" | "storm";
export interface Weather { cloud: number; rain: number; fog: number; haze: number; storm: boolean; label: string }

const RAIN_DAYS = [1, 1, 1, 1, 3, 9, 15, 14, 10, 3, 0.5, 0.5]; // per ~30 days
const hash = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export function monthOf(day: number) { return Math.min(11, Math.floor(((day - 1) / 365) * 12)); }

export function weatherAt(day: number, hour: number, kind: WeatherKind = "auto"): Weather {
  const m = monthOf(day);
  const dawn = Math.max(0, 1 - Math.abs(hour - 6.5) / 3); // strongest just after sunrise
  if (kind !== "auto") {
    return {
      clear: { cloud: 0.1, rain: 0, fog: 0, haze: 0.1, storm: false, label: "Clear" },
      mist: { cloud: 0.25, rain: 0, fog: 0.85, haze: 0.2, storm: false, label: "Morning mist" },
      overcast: { cloud: 0.85, rain: 0, fog: 0.2, haze: 0.2, storm: false, label: "Overcast" },
      rain: { cloud: 0.95, rain: 0.7, fog: 0.35, haze: 0.2, storm: false, label: "Monsoon rain" },
      storm: { cloud: 1, rain: 1, fog: 0.45, haze: 0.2, storm: true, label: "Monsoon storm" },
    }[kind];
  }
  const p = RAIN_DAYS[m] / 30;
  const wet = hash(day) < p;
  const monsoon = m >= 5 && m <= 8;
  // monsoon showers build in the afternoon; otherwise light, any time
  const rainCurve = wet ? (monsoon ? Math.max(0, Math.sin(((hour - 11) / 10) * Math.PI)) : hash(day + 0.5) * Math.max(0, Math.sin(((hour - 13) / 6) * Math.PI))) : 0;
  const rain = Math.min(1, rainCurve * (0.5 + hash(day + 2)));
  const cloud = Math.min(1, (monsoon ? 0.55 : m === 4 || m === 9 ? 0.3 : 0.12) + rain * 0.6 + hash(day + 3) * 0.2);
  const winter = m === 11 || m <= 1;
  const fog = Math.min(1, (winter ? 0.8 * dawn * (0.5 + hash(day + 4)) : 0.15 * dawn) + rain * 0.3);
  const haze = m >= 2 && m <= 4 ? 0.55 : monsoon ? 0.15 : 0.2; // dusty hot season
  const storm = rain > 0.75 && monsoon && hash(day + 5) > 0.5;
  const label = storm ? "Monsoon storm" : rain > 0.15 ? (monsoon ? "Monsoon rain" : "Rain shower") : fog > 0.4 ? "Morning mist" : cloud > 0.6 ? "Overcast" : haze > 0.5 ? "Hot and hazy" : "Clear";
  return { cloud, rain, fog, haze, storm, label };
}
