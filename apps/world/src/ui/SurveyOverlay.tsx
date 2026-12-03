import trace from "../../../../data/geo/plates/ar-1922-23-traces.json";
import { useEffect, useState } from "react";
import { db } from "../content";
import worldFile from "../../../../data/geo/plates/ar-1922-23_p336.jgw?raw";
import { useStore } from "../store";
import { useVisit } from "../sim/visit";

const [a, d, b, e, c, f] = worldFile.trim().split(/\s+/).map(Number);
const determinant = a * e - b * d;
const ky = 111320,
  kx = ky * Math.cos((db.layout.origin.lat * Math.PI) / 180);
// ESRI world files locate the centre of the upper-left pixel.
function onPlate(x: number, z: number) {
  const lon = db.layout.origin.lon + x / kx - c,
    lat = db.layout.origin.lat - z / ky - f;
  return [
    (e * lon - b * lat) / determinant + 0.5,
    (a * lat - d * lon) / determinant + 0.5,
  ];
}
const width = 1764,
  height = 2770;
const points = [
  { place: "place:monastery-1a", x: 852, y: 2188 },
  { place: "place:monastery-1b", x: 462, y: 2075 },
  { place: "place:monastery-1", x: 1270, y: 1525 },
];
export function SurveyOverlay() {
  const [plate, setPlate] = useState<File | null>(null);
  const [image, setImage] = useState("");
  const [message, setMessage] = useState("");
  const [opacity, setOpacity] = useState(0.75);
  useEffect(() => {
    setImage("");
    if (!plate) return;
    const url = URL.createObjectURL(plate),
      img = new Image();
    img.onload = () => {
      if (img.width === width && img.height === height) {
        setImage(url);
        setMessage("");
      } else
        setMessage(
          "This registration uses the original 1764 × 2770 pixel plate.",
        );
    };
    img.onerror = () => setMessage("This image could not be read.");
    img.src = url;
    return () => {
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(url);
    };
  }, [plate]);
  const inspect = (id: string) => {
    useVisit.setState({ panel: null });
    useStore.setState({ selected: id });
  };
  return (
    <details className="field-source">
      <summary>Align the 1922–23 excavation plan</summary>
      <p>
        ASI Plate XVIII and the mapped ruin outlines share this coordinate
        frame. The two southern monasteries establish the fit. The independent
        Monastery 1 check misses by 11.6 m.
      </p>
      <svg
        viewBox="0 1000 1764 1700"
        role="img"
        aria-label="Registered archaeological control points and mapped footprints"
        style={{ width: "100%", background: "#e4dcc7" }}
      >
        {image && (
          <image href={image} width={width} height={height} opacity={opacity} />
        )}
        {db.footprints.map((row) => (
          <polygon
            key={row.osm}
            points={row.points
              .map(([x, z]) => onPlate(x, z).join(","))
              .join(" ")}
            fill="#b5643533"
            stroke="#9c5837"
            strokeWidth={10}
          />
        ))}
        {trace.features.map(row=><polygon key={row.place} fill="none" stroke="#204e44" strokeWidth={9}
          strokeDasharray={row.partial?"24 15":undefined}
          points={row.pixels.map(([x,y])=>[x*width/trace.pixelFrame[0],y*height/trace.pixelFrame[1]].join(",")).join(" ")}>
          <title>{row.place.replace("place:","")} · ASI plate trace{row.partial?" (partial)":""}</title>
        </polygon>)}
        {points.map((p) => (
          <g key={p.place}>
            <circle cx={p.x} cy={p.y} r={24} fill="#3b5549" />
            <text x={p.x + 30} y={p.y - 12} fontSize={65} fill="#23372f">
              {p.place.split("-").at(-1)?.toUpperCase()}
            </text>
          </g>
        ))}
      </svg>
      <p>Green follows the excavation plate. Dashes mark the partly exposed range at Monastery 4. Ochre follows the modern mapped outlines.</p>
      <label>
        Load your local Plate XVIII scan{" "}
        <input
          type="file"
          accept="image/*"
          onChange={(e) => setPlate(e.target.files?.[0] ?? null)}
        />
      </label>
      {image && (
        <label>
          Plate opacity
          <input
            type="range"
            min="0"
            max="1"
            step=".05"
            value={opacity}
            onChange={(e) => setOpacity(+e.target.value)}
          />
        </label>
      )}
      <output>{message}</output>
      <div className="field-actions">
        {points.map((p) => (
          <button key={p.place} onClick={() => inspect(p.place)}>
            Monastery {p.place.split("-").at(-1)?.toUpperCase()}
          </button>
        ))}
      </div>
      <a
        href="https://archive.org/details/in.ernet.dli.2015.35512"
        target="_blank"
        rel="noreferrer"
      >
        ASI annual report, Plate XVIII ↗
      </a>
    </details>
  );
}
