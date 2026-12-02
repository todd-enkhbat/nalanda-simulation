import { useMemo } from "react";
import { useFrame } from "@react-three/fiber";
import { buildStructures, stateAt } from "../generate/structures";
import { useStore } from "../store";
import { weatherAt } from "../sim/weather";
import { useVisit } from "../sim/visit";

/** A shallow film follows the court edge to the measured NE outlet.
 * Its extent and speed are visual interpretations; the excavation establishes the outlet.
 */
export function CourtDrain() {
  const home = useMemo(
    () => buildStructures().find((s) => s.id === "place:monastery-1")!,
    [],
  );
  const year = useStore((s) => s.year),
    dating = useStore((s) => s.dating);
  const rain = useStore((s) => weatherAt(s.dayOfYear, s.hour, s.weather).rain);
  const mode = useStore((s) => s.mode);
  const uniforms = useMemo(
    () => ({ clock: { value: 0 }, rain: { value: 0 } }),
    [],
  );
  useFrame((_, dt) => {
    uniforms.clock.value += dt;
    uniforms.rain.value = rain;
  });
  if (
    rain < 0.05 ||
    mode === "plan" ||
    stateAt(home, year, dating).state !== "standing"
  )
    return null;
  const p = home.plan!,
    length = Math.min(12, p.court.z);
  return (
    <group
      position={[home.x, 0, home.z]}
      rotation={[0, (home.rot * Math.PI) / 180, 0]}
    >
      <mesh
        position={[
          p.court.x - 0.35,
          p.COURT + 0.018,
          -p.court.z + length / 2 + 0.12,
        ]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={(e) => {
          e.stopPropagation();
          useVisit.setState({ panel: null });
          useStore.getState().select(home.id);
          requestAnimationFrame(() =>
            document
              .getElementById(
                "claim:monastery-1.drain-location-three-levels.asi-ar-1927-28",
              )
              ?.scrollIntoView({ block: "center" }),
          );
        }}
      >
        <planeGeometry args={[0.54, length]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          uniforms={uniforms}
          vertexShader={
            "varying vec2 v; void main(){v=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
          }
          fragmentShader={
            "varying vec2 v;uniform float clock;uniform float rain;void main(){float band=abs(v.x-.5+.07*sin(v.y*14.));float alpha=(1.-smoothstep(.06,.46,band))*rain;float waves=pow(.5+.5*cos(v.y*90.-clock*4.+v.x*9.),7.);gl_FragColor=vec4(mix(vec3(.13,.16,.14),vec3(.61,.67,.65),waves),alpha*.62);}"
          }
        />
      </mesh>
    </group>
  );
}
