import { create } from "zustand";
import { persist } from "zustand/middleware";
import { isSavedQuestion, type SavedQuestion } from "./teacher";
import type { TempleSelection } from "../generate/templeSection";
import type { TreePosition } from "./plants";

export const stops = [
  "cell",
  "water",
  "lesson",
  "meal",
  "reading",
  "evening",
] as const;
export type Stop = (typeof stops)[number];
export type Response = "accept" | "definition" | "objection";
export type Panel = "day" | "research" | "settings" | null;
export type Viewpoint = {
  eye: [number, number, number];
  cameraEye?: [number, number, number];
  seated?: boolean;
  angles: [number, number];
  year: number;
  hour: number;
  day: number;
  place: string | null;
  dating?: "earliest" | "latest";
  claim?: string;
};
export function validView(v: unknown): v is Viewpoint {
  if (!v || typeof v !== "object") return false;
  const p = v as Partial<Viewpoint>;
  const tuple = (a: unknown, n: number, limit: number) =>
    Array.isArray(a) &&
    a.length === n &&
    a.every((x) => Number.isFinite(x) && Math.abs(x) <= limit);
  return (
    tuple(p.eye, 3, 40000) &&
    (p.cameraEye === undefined || tuple(p.cameraEye, 3, 40000)) &&
    (p.seated === undefined || typeof p.seated === "boolean") &&
    tuple(p.angles, 2, Math.PI * 2) &&
    Number.isInteger(p.year) &&
    p.year! >= 380 &&
    p.year! <= 2026 &&
    Number.isFinite(p.hour) &&
    p.hour! >= 0 &&
    p.hour! < 24 &&
    Number.isInteger(p.day) &&
    p.day! >= 1 &&
    p.day! <= 365 &&
    (p.dating === undefined ||
      p.dating === "earliest" ||
      p.dating === "latest") &&
    (p.claim === undefined ||
      (typeof p.claim === "string" && /^claim:[a-z0-9.:-]+$/.test(p.claim))) &&
    (p.place === null ||
      (typeof p.place === "string" && /^place:[a-z0-9-]+$/.test(p.place)))
  );
}
/**
 * Readable view links: `#y=680&t=12:37&d=46&at=48,2.1,-39&look=1.7,74.5&place=temple-3&claim=…`.
 * Positions in metres (0.1 m), look as pitch and yaw in degrees, time as hh:mm. Older `#view={json}` links still open.
 */
export function encodeView(v: Viewpoint): string {
  const n = (x: number, d: number) => String(Math.round(x * 10 ** d) / 10 ** d);
  const deg = (r: number) => n((r * 180) / Math.PI, 1);
  const minutes = Math.min(24 * 60 - 1, Math.round(v.hour * 60));
  const q = new URLSearchParams();
  q.set("y", String(v.year));
  q.set("t", `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
  q.set("d", String(v.day));
  q.set("at", v.eye.map((x) => n(x, 1)).join(","));
  if (v.cameraEye && Math.hypot(...v.cameraEye.map((x, i) => x - v.eye[i])) > 0.05) q.set("cam", v.cameraEye.map((x) => n(x, 1)).join(","));
  q.set("look", v.angles.map(deg).join(","));
  if (v.place) q.set("place", v.place.replace(/^place:/, ""));
  if (v.claim) q.set("claim", v.claim.replace(/^claim:/, ""));
  if (v.dating === "latest") q.set("dating", "latest");
  if (v.seated) q.set("seated", "1");
  // keep commas and colons readable in the address bar
  return q.toString().replace(/%2C/g, ",").replace(/%3A/g, ":");
}

function numbers(s: string | null, count: number) {
  const a = (s ?? "").split(",").map(Number);
  return a.length === count && a.every(Number.isFinite) ? a : null;
}

export function decodeView(hash: string): Viewpoint | null {
  try {
    const q = new URLSearchParams(hash.replace(/^#/, ""));
    const raw = q.get("view");
    if (raw) {
      const value = JSON.parse(raw);
      return validView(value) ? value : null;
    }
    if (!q.has("at")) return null;
    const eye = numbers(q.get("at"), 3), look = numbers(q.get("look") ?? "0,0", 2), cam = q.has("cam") ? numbers(q.get("cam"), 3) : null;
    const t = q.get("t") ?? "";
    const hm = /^(\d{1,2}):(\d{2})$/.exec(t);
    const v: Viewpoint = {
      eye: eye as Viewpoint["eye"],
      angles: look ? (look.map((d) => (d * Math.PI) / 180) as Viewpoint["angles"]) : (null as never),
      year: Number(q.get("y")),
      hour: hm ? Number(hm[1]) + Number(hm[2]) / 60 : Number(t),
      day: Number(q.get("d") ?? 100),
      place: q.get("place") ? "place:" + q.get("place")!.replace(/^place:/, "") : null,
    };
    if (cam) v.cameraEye = cam as Viewpoint["cameraEye"];
    if (q.get("claim")) v.claim = "claim:" + q.get("claim")!.replace(/^claim:/, "");
    if (q.get("dating") === "latest") v.dating = "latest";
    if (q.get("seated") === "1") v.seated = true;
    return validView(v) ? v : null;
  } catch {
    return null;
  }
}

interface Progress {
  bookmarks: { name: string; view: Viewpoint }[];
  questions: SavedQuestion[];
  visited: Stop[];
  response: Response | null;
  reading: boolean;
  defended: boolean;
  cloth: boolean;
  residents: string[];
  pin: Viewpoint | null;
  saved: Viewpoint | null;
}
interface Visit extends Progress {
  groveAnchor: TreePosition | null;
  treeInspection: (TreePosition & { year: number }) | null;
  heldView: Viewpoint | null;
  surveyReturn: Viewpoint | null;
  seated: boolean;
  following: Stop | null;
  panel: Panel;
  stop: Stop;
  travel: { stop: Stop } | null;
  restore: Viewpoint | null;
  sectionDepth: number | null;
  templeSelection: TempleSelection | null;
  beforeTemple: Viewpoint | null;
  nearby: Stop | null;
  travelTo: (stop: Stop) => void;
  remember: (stop: Stop) => void;
}
const defaults: Progress = {
  bookmarks: [],
  questions: [],
  visited: [],
  response: null,
  reading: false,
  defended: false,
  cloth: false,
  residents: [],
  pin: null,
  saved: null,
};
export const useVisit = create<Visit>()(
  persist(
    (set) => ({
      ...defaults,
      groveAnchor: null,
      treeInspection: null,
      heldView: null,
      surveyReturn: null,
      seated: false,
      following: null,
      panel: null,
      stop: "cell",
      travel: null,
      restore: null,
      sectionDepth: null,
      templeSelection: null,
      beforeTemple: null,
      nearby: null,
      travelTo: (stop) =>
        set({
          travel: { stop },
          seated: stop === "lesson",
          heldView: null,
          surveyReturn: null,
          following: null,
          stop,
          restore: null,
          sectionDepth: null,
          templeSelection: null,
          beforeTemple: null,
        }),
      remember: (stop) =>
        set((s) => ({
          visited: s.visited.includes(stop) ? s.visited : [...s.visited, stop],
        })),
    }),
    {
      name: "nalanda.visit.1",
      partialize: ({
        bookmarks,
        questions,
        visited,
        response,
        reading,
        defended,
        cloth,
        residents,
        pin,
        saved,
        stop,
      }) => ({
        bookmarks,
        questions,
        visited,
        response,
        reading,
        defended,
        cloth,
        residents,
        pin,
        saved,
        stop,
      }),
      merge: (raw, state) => {
        const p = (raw ?? {}) as Partial<Visit>;
        return {
          ...state,
          bookmarks: Array.isArray(p.bookmarks)
            ? p.bookmarks
                .filter(
                  (b) => b && typeof b.name === "string" && validView(b.view),
                )
                .slice(0, 24)
            : [],
          stop: stops.includes(p.stop!) ? p.stop! : "cell",
          questions: Array.isArray(p.questions)
            ? p.questions.filter(isSavedQuestion).slice(-12)
            : [],
          visited: stops.filter(
            (s) => Array.isArray(p.visited) && p.visited.includes(s),
          ),
          response: ["accept", "definition", "objection"].includes(p.response!)
            ? p.response!
            : null,
          reading: p.reading === true,
          defended: p.defended === true,
          cloth: p.cloth === true,
          residents: Array.isArray(p.residents)
            ? p.residents.filter((x) => typeof x === "string")
            : [],
          pin: validView(p.pin) ? p.pin : null,
          saved: validView(p.saved) ? p.saved : null,
        };
      },
    },
  ),
);
