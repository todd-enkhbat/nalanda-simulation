import { useStore } from "../store";
import { ROLE_LABEL } from "../sim/routine";
import { siddham } from "./sa";

/** What the nearest person is saying, on a slip of palm leaf; Sanskrit (Siddham) or English with the toggle. */
export function Subtitle() {
  const sub = useStore((s) => s.subtitle);
  const lang = useStore((s) => s.lang);
  const labels = useStore((s) => s.labels);
  const card = useStore((s) => s.selected !== null || s.person !== null);
  if (!sub || labels || card) return null;
  const who = ROLE_LABEL[sub.who as keyof typeof ROLE_LABEL] ?? sub.who;
  return (
    <div className="subtitle" title={sub.src}>
      <span className="who">{who}</span>
      {lang === "sa" && sub.sa ? (
        <span className="sa"><span className="sid">{siddham(sub.sa)}</span><span className="iast">{sub.sa}</span></span>
      ) : (
        <span>“{sub.text}”</span>
      )}
    </div>
  );
}
