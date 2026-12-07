import { useEffect, useRef, useState } from "react";
import { Canvas } from "@react-three/fiber";
import * as THREE from "three";
import { cite } from "../content";
import { useStore } from "../store";
import { useArchive, works, type Work, workLabels } from "./roomPlan";
import { LibraryScene, type RoomControls } from "./LibraryScene";
import { ReadingDesk } from "./ReadingDesk";
import "./archive.css";

const walkKeys = [
  "KeyW",
  "KeyA",
  "KeyS",
  "KeyD",
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
];
export default function Archive() {
  const dialog = useRef<HTMLDialogElement>(null),
    input = useRef<RoomControls>({
      keys: new Set(),
      step: null,
      go: null,
      blocked: false,
    });
  const [near, setNear] = useState<Work | null>(null),
    [book, read] = useState<Work | null>(null),
    [index, setIndex] = useState(false),
    [help, setHelp] = useState(false);
  const [roomState, setRoomState] = useState<"loading" | "ready" | "partial">(
    "loading",
  );
  const currentYear = useStore((s) => s.year);
  const close = () => useArchive.setState({ open: false });
  const toggle = (value: boolean) => {
    setIndex(value);
    read(null);
    setHelp(false);
  };
  const inspect = (w: Work) => {
    read(w);
    setIndex(false);
    setHelp(false);
  };
  function choose(w: Work) {
    input.current.go = w;
    inspect(w);
  }
  const overlay = !!book || index || help;
  input.current.blocked = overlay;
  useEffect(() => {
    input.current.keys.clear();
    if (overlay)
      dialog.current
        ?.querySelector<HTMLElement>(
          ".archive-record button,.archive-record summary",
        )
        ?.focus({ preventScroll: true });
  }, [overlay, book]);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    return () => {
      el.close();
    };
  }, []);
  function dismiss() {
    if (overlay) {
      setIndex(false);
      read(null);
      setHelp(false);
      dialog.current
        ?.querySelector<HTMLButtonElement>(".archive-browse")
        ?.focus({ preventScroll: true });
    } else close();
  }
  return (
    <dialog
      ref={dialog}
      className="archive-dialog"
      data-room-state={roomState}
      aria-labelledby="archive-title"
      onCancel={(e) => {
        e.preventDefault();
        dismiss();
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          dismiss();
          return;
        }
        if (overlay) return;
        if (walkKeys.includes(e.code)) {
          e.preventDefault();
          e.stopPropagation();
          input.current.keys.add(e.code);
        }
        if (e.code === "KeyE" && near) {
          e.preventDefault();
          e.stopPropagation();
          inspect(near);
        }
      }}
      onKeyUp={(e) => {
        input.current.keys.delete(e.code);
      }}
    >
      <div className="archive-world">
        <Canvas
          shadows={{ type: THREE.PCFSoftShadowMap }}
          camera={{ fov: 62, near: 0.045, far: 70 }}
          dpr={[1, 1.6]}
          gl={{
            antialias: true,
            toneMapping: THREE.ACESFilmicToneMapping,
            toneMappingExposure: 1.12,
          }}
        >
          <LibraryScene
            input={input}
            onNear={setNear}
            onInspect={inspect}
            onReady={setRoomState}
          />
        </Canvas>
      </div>
      {roomState !== "ready" && (
        <p role="status" className="archive-loading">
          {roomState === "loading"
            ? "Preparing the manuscript room…"
            : "Some surface images could not be loaded."}
        </p>
      )}
      <header className="archive-header">
        <div>
          <p>Unlocated library tradition</p>
          <h1 id="archive-title">Dharmagañja</h1>
        </div>
        <button onClick={close} aria-label="Return to campus">
          Return to campus <span aria-hidden="true">↗</span>
        </button>
      </header>
      {!overlay && (
        <>
          <div className="archive-navigation">
            <button className="archive-browse" onClick={() => toggle(true)}>
              Browse manuscripts <span aria-hidden="true">↗</span>
            </button>
            <button onClick={() => setHelp(true)}>Room notes</button>
          </div>
          {near && (
            <button className="archive-near" onClick={() => inspect(near)}>
              Inspect · {workLabels[near]} <kbd>E</kbd>
            </button>
          )}
          <div className="archive-move" aria-label="Walking controls">
            {[
              ["KeyW", "↑", "forward"],
              ["KeyA", "←", "left"],
              ["KeyS", "↓", "back"],
              ["KeyD", "→", "right"],
            ].map(([key, icon, title]) => (
              <button
                key={key}
                aria-label={"Walk " + title}
                onClick={(e) => {
                  if (e.detail === 0) input.current.step = key;
                }}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  input.current.keys.add(key);
                }}
                onPointerUp={() => input.current.keys.delete(key)}
                onPointerCancel={() => input.current.keys.delete(key)}
                onLostPointerCapture={() => input.current.keys.delete(key)}
              >
                {icon}
              </button>
            ))}
          </div>
          <p className="archive-hint">
            WASD to walk · Drag to look · E to inspect
          </p>
        </>
      )}
      {index && (
        <section className="archive-record">
          <button className="archive-back" onClick={() => toggle(false)}>
            ← Return to the room
          </button>
          <h2>Manuscript desks</h2>
          <p>
            Join a reader to turn a leaf, compare a translation or follow a
            Sanskrit argument.
          </p>
          <ol className="archive-index">
            {works.map((w) => (
              <li key={w}>
                <button onClick={() => choose(w)}>
                  {workLabels[w]} <span>→</span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}
      {book && (
        <ReadingDesk
          key={book}
          work={book}
          close={() => {
            read(null);
            dialog.current?.querySelector("canvas")?.focus();
          }}
        />
      )}
      {help && (
        <article className="archive-record">
          <button className="archive-back" onClick={() => setHelp(false)}>
            ← Return to the room
          </button>
          <h2>Reading this reconstruction</h2>
          <p>
            The room is an undated interpretation. Your campus visit remains at{" "}
            {currentYear} CE.
          </p>
          <p>{cite("excerpt:sastri-1942-epigraphy.02").text}</p>
          <p>
            The hall, its painted joinery and its readers at work are
            interpretive. The catalogue identifies the date and origin of each
            comparative witness.
          </p>
          <p className="archive-citation">
            <a
              href={cite("excerpt:sastri-1942-epigraphy.02").url}
              target="_blank"
              rel="noreferrer"
            >
              Sastri, introduction, pp. 7–8 ↗
            </a>
          </p>
          <h3>Writing books in the Pāla period</h3>
          <p>{cite("excerpt:sastri-1942-epigraphy.03").text}</p>
          <p className="archive-citation"><a href={cite("excerpt:sastri-1942-epigraphy.03").url} target="_blank" rel="noreferrer">{cite("excerpt:sastri-1942-epigraphy.03").label} ↗</a></p>
          <p>{cite("excerpt:met-37791.01").text}</p>
          <p className="archive-citation">
            <a
              href={cite("excerpt:met-37791.01").url}
              target="_blank"
              rel="noreferrer"
            >
              The Met, manuscript covers ↗
            </a>
          </p>
          <h3>Controls</h3>
          <p>
            Walk with WASD or the movement buttons. Drag to look, or use the
            arrow keys. Click a bundle from beside its desk or press E. Browse
            manuscripts also takes you directly to any desk.
          </p>
        </article>
      )}
    </dialog>
  );
}
