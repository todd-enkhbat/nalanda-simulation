import { useEffect, useState } from "react";
import { captureView } from "../scene/FieldVisit";
import { decodeView } from "../sim/visit";
export function ClaimLink({ claim, place }: { claim: string; place: string }) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    if (decodeView(location.hash)?.claim !== claim) return;
    const row = document.getElementById(claim);
    row?.querySelector("details")?.setAttribute("open", "");
    row?.scrollIntoView({ block: "center" });
  }, [claim]);
  return (
    <>
      <button
        className="linkish"
        onClick={() => {
          const view = captureView();
          if (!view) return;
          const link = new URL(location.href);
          link.hash = new URLSearchParams({
            view: JSON.stringify({ ...view, claim, place }),
          }).toString();
          setUrl(link.href);
        }}
      >
        Link to this claim
      </button>
      {url && (
        <input
          aria-label="Claim and viewpoint link"
          readOnly
          value={url}
          onFocus={(e) => e.target.select()}
        />
      )}
    </>
  );
}
