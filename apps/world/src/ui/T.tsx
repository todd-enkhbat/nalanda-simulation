import { useStore } from "../store";
import { SA, siddham } from "./sa";

/** A word or line in English, or in Sanskrit (Siddham script with IAST beneath) when the Sanskrit toggle is on. */
export function T({ en, sa, inline }: { en: string; sa?: string; inline?: boolean }) {
  const lang = useStore((s) => s.lang);
  const iast = sa ?? SA[en];
  if (lang !== "sa" || !iast) return <>{en}</>;
  return inline
    ? <span className="sa inline" title={`${iast} — ${en}`}><span className="sid">{siddham(iast)}</span></span>
    : <span className="sa" title={en}><span className="sid">{siddham(iast)}</span><span className="iast">{iast}</span></span>;
}

export function LangToggle() {
  const lang = useStore((s) => s.lang);
  return (
    <div className="lang" role="group" aria-label="Language">
      <button className={lang === "en" ? "on" : ""} onClick={() => useStore.setState({ lang: "en" })}>English</button>
      <button className={lang === "sa" ? "on" : ""} onClick={() => useStore.setState({ lang: "sa" })} title="Sanskrit in Siddham script">{siddham("saṃskṛtam")}</button>
    </div>
  );
}
