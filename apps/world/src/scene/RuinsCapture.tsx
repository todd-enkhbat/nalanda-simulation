import { lazy, Suspense, useEffect, useState } from "react";
import { useStore } from "../store";
import { Safe } from "./Safe";
import {useStudy} from "../study/state";

export interface SurveyCapture {
  surveyYear: number;
  source: string;
  license: string;
  url: string;
  position?: [number, number, number];
  rotationY?: number;
  scale?: number;
  gradeAnchor?: [number, number];
}

const SurveySplat = lazy(() => import("./Splats").then(({ SurveySplat }) => ({ default: SurveySplat })));

function isRegistered(v: Partial<SurveyCapture> | null): v is SurveyCapture {
  return !!v && Number.isInteger(v.surveyYear) && typeof v.source === "string" && !!v.source.trim() &&
    typeof v.license === "string" && !!v.license.trim() && typeof v.url === "string" && !!v.url &&
    (v.position === undefined || (Array.isArray(v.position) && v.position.length === 3 && v.position.every(Number.isFinite))) &&
    (v.rotationY === undefined || Number.isFinite(v.rotationY)) &&
    (v.scale === undefined || (Number.isFinite(v.scale) && v.scale > 0));
}

export function RuinsCapture() {
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const [capture, setCapture] = useState<SurveyCapture | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    fetch(`${import.meta.env.BASE_URL}splats/ruins-today.json`, { signal: abort.signal })
      .then((r) => r.ok && r.headers.get("content-type")?.includes("json") ? r.json() : null)
      .then((v) => { if (!abort.signal.aborted && isRegistered(v)) setCapture(v); })
      .catch(() => {});
    return () => abort.abort();
  }, []);
  const modelOnly=useStudy(s=>s.visiting==="excavation"&&!s.surveyCapture);
  if (modelOnly || !capture || capture.surveyYear !== year || mode !== "reconstruction") return null;
  return <Safe name="survey capture"><Suspense fallback={null}><SurveySplat capture={capture} /></Suspense></Safe>;
}
