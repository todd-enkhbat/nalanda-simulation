import { useState } from "react";
import { captureView, recall } from "../scene/FieldVisit";
import { useVisit } from "../sim/visit";

export function Presentation() {
  const marks = useVisit((s) => s.bookmarks);
  const [name, setName] = useState(""),
    [status, setStatus] = useState("");
  return (
    <details className="field-source">
      <summary>Presentation stops · {marks.length}</summary>
      <p>
        Save named views in the order you want to show them. Opening a stop
        restores the year, date interpretation, position and time, then clears
        the workspace.
      </p>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          const v = captureView(),
            label = name.trim();
          if (!v || !label) return;
          useVisit.setState((s) => ({
            bookmarks: [...s.bookmarks, { name: label, view: v }],
          }));
          setName("");
          setStatus("Presentation stop saved.");
        }}
      >
        <label>
          Stop name{" "}
          <input
            required
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button disabled={!name.trim() || marks.length >= 24}>Save stop</button>
      </form>
      <ol>
        {marks.map((b, i) => (
          <li key={i}>
            <button
              onClick={() => {
                recall(b.view);
                useVisit.setState({ panel: null });
              }}
            >
              {b.name} · {b.view.year} CE
            </button>{" "}
            <button
              aria-label={"Remove " + b.name}
              onClick={() =>
                useVisit.setState((s) => ({
                  bookmarks: s.bookmarks.filter((_, index) => index !== i),
                }))
              }
            >
              Remove
            </button>
          </li>
        ))}
      </ol>
      <output>{status}</output>
    </details>
  );
}
