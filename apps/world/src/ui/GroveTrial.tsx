import { lazy, Suspense, useEffect, useState } from "react";

const GroveWorkbench = lazy(() => import("./GroveWorkbench"));

export function GroveTrial() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    window.dispatchEvent(new CustomEvent("nalanda:grove-preview", {detail:true}));
    return () => { window.dispatchEvent(new CustomEvent("nalanda:grove-preview", {detail:false})); };
  }, [open]);
  return <details className="field-source" onToggle={e => setOpen(e.currentTarget.open)}>
    <summary>Grove reconstruction trial</summary>
    {open && <Suspense fallback={<p role="status">Loading grove study…</p>}><GroveWorkbench /></Suspense>}
  </details>;
}
