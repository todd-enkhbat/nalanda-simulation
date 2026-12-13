import {LeafReading} from "./LeafReading";
import { CellIndex } from "./CellIndex";
import { Film } from "./Film";
import { Wardrobe } from "./Wardrobe";
import { useLayoutEffect, useRef, useState } from "react";
import { db, cite } from "../content";
import { Scan } from "../ui/MuseumStudies";
import { useStore } from "../store";
import { roomIds, rooms, labels, type RoomId, type Specimen } from "./rooms";
import { accessions } from "./specimen";
import { closeStudy, enterRoom, useStudy, type Page } from "./state";
import type { StudyImage } from "./media";
import plates from "./collection.json";

const collection = plates as StudyImage[];
const byId = new Map(collection.map((r) => [r.id, r]));
const pages: Record<Page, string> = {
  rooms: "Rooms",
  object: "Objects",
  images: "Images",
  sources: "Sources",
  film: "Film",
};
const total = roomIds.length;
const number = (n: number) => String(n).padStart(2, "0");
const groups = ["All images", "Site", "Robes", "Sculpture", "Manuscripts", "Materials", "3D models", "Saved"];
const fold = (s: string) => s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "");
const href = (id: string) => "https://www.clevelandart.org/art/" + id;

function ImagePlate({ row, mini = false }: { row: StudyImage; mini?: boolean }) {
  const [state, set] = useState<"local" | "remote" | "failed">(import.meta.env.VITE_STUDY_CACHE ? "local" : "remote");
  if (state === "failed") return <span className="missing-plate">Image unavailable · {row.title}</span>;
  return (
    <img
      alt={row.title}
      loading={mini ? "lazy" : "eager"}
      decoding="async"
      referrerPolicy="no-referrer"
      src={state === "local" ? import.meta.env.BASE_URL + "study-cache/" + row.id + ".webp" : row.image}
      onError={() => set(state === "local" ? "remote" : "failed")}
    />
  );
}
function Credit({ row }: { row: StudyImage }) {
  return (
    <figcaption>
      <a href={row.page} target="_blank" rel="noreferrer">
        {row.title} ↗
      </a>
      <span>
        {row.author} ·{" "}
        <a href={row.rights} target="_blank" rel="noreferrer">
          {row.license}
        </a>
        {import.meta.env.VITE_STUDY_CACHE ? " · Resized WebP" : ""}
        {row.scan && (
          <>
            {" "}
            ·{" "}
            <a href={row.scan} target="_blank" rel="noreferrer">
              Museum 3D model ↗
            </a>
          </>
        )}
      </span>
    </figcaption>
  );
}
function Plates({ items }: { items: string[] }) {
  const [i, set] = useState(0),
    [pair, compare] = useState(false);
  return (
    <div className="plate-view">
      <div className={pair ? "diptych" : ""}>
        {(pair ? [i, (i + 1) % items.length] : [i]).map((n) => {
          const row = byId.get(items[n])!;
          return (
            <figure key={row.id} className={row.group === "Manuscripts" ? "folio-plate" : undefined}>
              <ImagePlate row={row} />
              <Credit row={row} />
            </figure>
          );
        })}
      </div>
      <div className="study-tools">
        <button aria-label="Previous photograph" onClick={() => set((i + items.length - 1) % items.length)}>
          ←
        </button>
        <span aria-live="polite">
          {i + 1} / {items.length}
        </span>
        <button aria-label="Next photograph" onClick={() => set((i + 1) % items.length)}>
          →
        </button>
        <button aria-pressed={pair} onClick={() => compare(!pair)}>
          Compare
        </button>
      </div>
    </div>
  );
}

type Reading = { context: string; question: string; choices: { word: string; meaning: string }[]; match: number };
function Translation({ reading }: { reading: Reading }) {
  const [answer, set] = useState<number>();
  return (
    <div>
      <p>{reading.context}</p>
      <p>{reading.question}</p>
      <div className="study-tools">
        {reading.choices.map((c, i) => (
          <button key={i} aria-pressed={answer === i} onClick={() => set(i)}>
            {c.word}
          </button>
        ))}
      </div>
      {answer !== undefined && (
        <p role="status">
          {answer === reading.match ? "Match. " : "Try again. "}
          {reading.choices[answer].meaning}
        </p>
      )}
    </div>
  );
}
function Evidence({ room }: { room: RoomId }) {
  return (
    <div className="study-evidence">
      {rooms[room].sources.map((id) => {
        const c = db.claimsById.get("claim:" + id)!;
        const reference = cite(c.evidence[0]);
        return (
          <article key={id}>
            <small>
              {c.certainty} · {c.review.state}
              {c.status === "legend" ? " · legend" : ""}
            </small>
            {c.property === "comparativeTranslationReading" ? (
              <Translation reading={c.value as Reading} />
            ) : typeof c.value === "string" ? (
              <p>{c.value}</p>
            ) : (
              <p>{reference.text}</p>
            )}
            {c.note && <p className="study-note">{c.note}</p>}
            <details>
              <summary>Read the evidence ({c.evidence.length})</summary>
              {c.evidence.map((e) => {
                const record = cite(e);
                return (
                  <p key={e}>
                    {record.text}
                    <br />
                    {record.url ? (
                      <a href={record.url} target="_blank" rel="noreferrer">
                        {record.label} ↗
                      </a>
                    ) : (
                      record.label
                    )}
                  </p>
                );
              })}
            </details>
          </article>
        );
      })}
    </div>
  );
}

function ObjectStudy({ room }: { room: RoomId }) {
  const options: Specimen[] = rooms[room].inspect;
  const preferred = useStudy((s) => s.specimen);
  const [id, set] = useState<Specimen>(preferred && options.includes(preferred) ? preferred : options[0]);
  const acc = Object.hasOwn(accessions, id) ? accessions[id as keyof typeof accessions] : undefined;
  return (
    <section className="study-model">
      <div className="study-tools">
        {options.map((k) => (
          <button key={k} aria-pressed={k === id} onClick={() => set(k)}>
            {labels[k]}
          </button>
        ))}
      </div>
      {id === "wrap" ? <Wardrobe /> : <Scan key={id} accession={id} title={labels[id]} />}
      <p>Drag to turn · Pinch or scroll to zoom</p>
      {acc ? (
        <a href={href(acc)} target="_blank" rel="noreferrer">
          Cleveland Museum of Art · {acc} · CC0 ↗
        </a>
      ) : (
        <span>
          Interpretive model
          {id === "open" && (
            <>
              {" "}
              ·{" "}
              <a href="https://www.metmuseum.org/art/collection/search/74903" target="_blank" rel="noreferrer">
                Leaf detail from The Met · Public domain ↗
              </a>
            </>
          )}
        </span>
      )}
      {room==="manuscript" && (id==="open" || id==="closed") ? <LeafReading/> :
        <details className="study-compare">
          <summary>Compare with the room photographs</summary>
          <p>These references include comparisons from other places and periods. Check the credit before drawing a conclusion.</p>
          <Plates key={room} items={rooms[room].plates}/>
        </details>}
    </section>
  );
}

function RoomReader({ room, page }: { room: RoomId; page: Page }) {
  const record = rooms[room],
    index = roomIds.indexOf(room);
  const plan = useStore((s) => s.mode === "plan");
  const pick = (room: RoomId) => useStudy.setState({ room, specimen: undefined });
  return (
    <div className="room-layout">
      <nav className="study-index" aria-label="Room directory">
        <div className="study-label">{number(total)} places to study</div>
        <select value={room} aria-label="Choose a room" onChange={(e) => pick(e.target.value as RoomId)}>
          {roomIds.map((id, i) => (
            <option value={id} key={id}>
              {number(i + 1)}　{rooms[id].name}
            </option>
          ))}
        </select>
        {roomIds.map((id, i) => (
          <button key={id} aria-current={id === room} onClick={() => pick(id)}>
            <small>{number(i + 1)}</small>
            {rooms[id].name}
          </button>
        ))}
      </nav>
      <div className="room-spread" key={room}>
        <div className="room-text">
          <div className="study-label">
            Study {number(index + 1)} / {total}
          </div>
          <h2>{record.name}</h2>
          <p className="study-question">{record.prompt}</p>
          <div className="study-tools">
            <button className="study-primary" disabled={plan} onClick={() => enterRoom(room)}>
              {room === "excavation" ? "Visit ruins" : "Enter scene"}　→
            </button>
            <button onClick={() => useStudy.setState({ page: page === "rooms" ? "object" : "rooms" })}>
              {page === "rooms" ? "Examine in 3D" : "See photographs"}
            </button>
          </div>
          <p className="study-note">
            {plan ? "Leave plan view to enter a scene. " : ""}Room uses and object placements are imagined. Photographs
            and scans include comparisons from other places and periods.
          </p>
          {room === "robe" && page === "rooms" && <CellIndex />}
        </div>
        {page === "rooms" ? <Plates items={record.plates} /> : <ObjectStudy room={room} />}
        <Evidence room={room} />
      </div>
    </div>
  );
}

const bookmarks = "nalanda.study.shelf.1";
function readShelf(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem(bookmarks) ?? "[]");
    return Array.isArray(ids) ? ids.filter((id) => byId.has(id)) : [];
  } catch {
    return [];
  }
}
function Collection() {
  const [filter, set] = useState(groups[0]),
    [q, query] = useState(""),
    [id, select] = useState<string>();
  const [saved, save] = useState(readShelf),
    [warning, warn] = useState(false);
  const [pin, compare] = useState<string>();
  const results = collection.filter(
    (r) =>
      (filter === groups[0] ||
        filter === r.group ||
        (filter === "3D models" && r.scan) ||
        (filter === "Saved" && saved.includes(r.id))) &&
      fold(r.title + " " + r.author + " " + r.group + " " + r.license).includes(fold(q.trim())),
  );
  const current = results.find((r) => r.id === id) ?? results[0];
  function flip(id: string) {
    const next = saved.includes(id) ? saved.filter((i) => i !== id) : [...saved, id];
    save(next);
    try {
      localStorage.setItem(bookmarks, JSON.stringify(next));
    } catch {
      warn(true);
    }
  }
  const show = pin && current?.id !== pin ? [byId.get(pin)!, current] : [current];
  return (
    <div className="study-gallery">
      <div className="study-filter">
        <input
          type="search"
          aria-label="Search images"
          placeholder="Search images or makers"
          value={q}
          onChange={(e) => query(e.target.value)}
        />
        <select aria-label="Filter collection" value={filter} onChange={(e) => set(e.target.value)}>
          {groups.map((g) => (
            <option key={g}>{g}</option>
          ))}
        </select>
        <span role="status">
          {results.length} of {collection.length}
        </span>
      </div>
      {current ? (
        <>
          <div className="gallery-detail">
            <div className={show.length === 2 ? "diptych" : ""}>
              {show.map((row) => (
                <figure key={row.id}>
                  <ImagePlate row={row} />
                  <Credit row={row} />
                </figure>
              ))}
            </div>
            <div className="study-tools">
              <button onClick={() => flip(current.id)} aria-pressed={saved.includes(current.id)}>
                {saved.includes(current.id) ? "Saved" : "Save image"}
              </button>
              <button onClick={() => compare(pin ? undefined : current.id)}>
                {pin ? "Clear comparison" : "Pin for comparison"}
              </button>
            </div>
            {pin === current.id && <p role="status">Select another photograph to place it alongside this one.</p>}
            {warning && <p role="status">Storage is unavailable. Saved images last until you leave this view.</p>}
          </div>
          <div className="study-grid" key={filter + q}>
            {results.map((r) => (
              <button aria-pressed={current.id === r.id} key={r.id} onClick={() => select(r.id)}>
                <ImagePlate row={r} mini />
              </button>
            ))}
          </div>
        </>
      ) : (
        <p>
          No images here yet.{" "}
          <button
            onClick={() => {
              query("");
              set(groups[0]);
            }}
          >
            Show all images
          </button>
        </p>
      )}
    </div>
  );
}
function Bibliography() {
  const [q, query] = useState("");
  const results = Array.from(db.sources.values()).filter((s) =>
    fold(cite(s.id).label + " " + s.type + " " + s.id).includes(fold(q.trim())),
  );
  return (
    <section className="study-sources">
      <div className="study-filter">
        <input
          type="search"
          value={q}
          onChange={(e) => query(e.target.value)}
          aria-label="Search sources"
          placeholder="Search authors or titles"
        />
        <span role="status">
          {results.length} of {db.sources.size} sources
        </span>
      </div>
      {results.map((s) => {
        const c = cite(s.id);
        return (
          <article key={s.id}>
            <small>
              {s.type} · {s.reliability}
            </small>
            <h3>
              {c.url ? (
                <a href={c.url} target="_blank" rel="noreferrer">
                  {c.label} ↗
                </a>
              ) : (
                c.label
              )}
            </h3>
            {s.notes && <p>{s.notes}</p>}
          </article>
        );
      })}
      {!results.length && (
        <p>
          No sources match this search. <button onClick={() => query("")}>Clear search</button>
        </p>
      )}
    </section>
  );
}

export default function Study() {
  const dialog = useRef<HTMLDialogElement>(null);
  const { page, room } = useStudy();
  useLayoutEffect(() => {
    const modal = dialog.current!;
    const origin = document.activeElement as HTMLElement | null;
    modal.showModal();
    return () => {
      modal.close();
      if (origin?.isConnected) origin.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog
      aria-label="Study rooms"
      ref={dialog}
      className="study"
      onCancel={(e) => {
        e.preventDefault();
        closeStudy();
      }}
      onKeyDown={(e) => e.stopPropagation()}
    >
      <header>
        <h1>Study rooms</h1>
        <nav aria-label="Study views">
          {(Object.keys(pages) as Page[])
            .filter((p) => p !== "film" || import.meta.env.VITE_STUDY_FILM)
            .map((p) => (
              <button key={p} aria-pressed={page === p} onClick={() => useStudy.setState({ page: p })}>
                {pages[p]}
              </button>
            ))}
        </nav>
        <button className="study-close" aria-label="Close study" onClick={closeStudy}>
          ×
        </button>
      </header>
      <div className="study-content" key={page}>
        {page === "film" ? (
          <Film />
        ) : page === "images" ? (
          <Collection />
        ) : page === "sources" ? (
          <Bibliography />
        ) : (
          <RoomReader room={room} page={page} />
        )}
      </div>
    </dialog>
  );
}
