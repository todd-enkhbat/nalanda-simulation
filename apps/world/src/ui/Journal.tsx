import { PATHS } from "../sim/studyPaths";
import { useReview } from "../sim/review";
import { EvidencePath } from "./EvidencePath";
import { StudentDay } from "./StudentDay";

/** The journal panel: one tab per study path. */
export function Journal() {
  const path = useReview((s) => s.path);
  return (
    <>
      <div className="path-tabs" role="tablist" aria-label="Study paths">
        {PATHS.map((p) => (
          <button key={p.id} role="tab" aria-selected={p.id === path} onClick={() => useReview.setState({ path: p.id })}>{p.title}</button>
        ))}
      </div>
      {path === "path:evidence" ? <EvidencePath /> : <StudentDay />}
    </>
  );
}
