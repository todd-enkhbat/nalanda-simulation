/** Score and encode a 24 fps browser capture of the live journey.
 * Usage: npx tsx tools/finish-journey.ts input.mp4 output.mp4 [leading seconds]
 * The score is original synthesis for the screen version, not historical audio. */
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { offlineWorld } from "./offline-world";

const [input, output, lead = "0.2"] = process.argv.slice(2);
if (!input || !output) throw Error("Supply input and output movie paths");
const server = await offlineWorld();
try {
  const { journeyPath, duration } = (await server.ssrLoadModule(
    "/src/sim/journey.ts",
  )) as typeof import("../apps/world/src/sim/journey");
  const route = journeyPath(),
    rate = 48000;
  const samples = new Float32Array(duration * rate * 2);
  let state = 937165;
  const noise = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 2147483648 - 1;
  const { sin, cos, PI, exp, floor } = Math,
    tau = 2 * PI;
  function pan(start: number, span: number, where: number, mix: (t: number) => number) {
    const left = Math.sqrt((1 - where) * 0.5),
      right = Math.sqrt((1 + where) * 0.5);
    const begin = floor(start * rate),
      end = Math.min(floor((start + span) * rate), duration * rate);
    for (let i = begin; i < end; i++) {
      const v = mix((i - begin) / rate);
      samples[i * 2] += v * left;
      samples[i * 2 + 1] += v * right;
    }
  }
  // Slow beating partials and a different rise time on each note.
  for (const [i, hz] of [73.416, 110.16, 146.83, 147.12, 220.15, 293.66, 440.32].entries()) {
    pan(0, duration, cos(i * 1.8) * 0.67, (t) => {
      const fade = 0.57 + 0.26 * cos(0.245 * t + i * 2.8) + 0.13 * sin(0.65 * t + i);
      return (0.056 / (1 + i * 0.39)) * fade * sin(tau * hz * t + 0.51 * sin(0.78 * t + i));
    });
  }
  function bell(start: number, hz: number, gain: number, pos: number) {
    for (const [j, r] of [1, 2.004, 2.96, 4.13, 5.44, 7.19].entries()) {
      pan(
        start,
        11,
        pos,
        (t) =>
          (gain *
            exp(-t * (0.47 + 0.21 * j)) *
            (1 - exp(-85 * t)) *
            (0.89 + 0.11 * cos(4.3 * t)) *
            sin(tau * hz * r * t + 0.155 * sin(2.02 * t))) /
          (1 + j * 1.34),
      );
    }
  }
  for (const [i, t] of [
    0.45, 4.45, 10.13, 13.78, 18.8, 21.42, 26.28, 33.42, 36.86, 42.64, 46.22, 49.9, 55.7, 60.93, 66.2, 69.53,
  ].entries()) {
    bell(
      t,
      [293.66, 440, 659.25, 587.33, 329.63, 440, 220, 293.66, 440, 293.66, 392, 440, 220, 293.66, 329.63, 440][
        i
      ],
      i % 3 === 0 ? 0.079 : 0.046,
      0.42 * sin(i * 4.1),
    );
  }
  // Air, leaves, distant calls. The upper frequencies fall away under the roof.
  for (const side of [-0.81, 0.81]) {
    let low = 0,
      high = 0;
    pan(0, duration, side, (t) => {
      low += 0.022 * (noise() - low);
      high += 0.13 * (noise() - high);
      const flutter = 0.74 + 0.18 * sin(0.91 * t + 2.1 * side) + 0.08 * cos(2.9 * t);
      return (0.068 * low + 0.029 * high) * flutter * (1 - 0.59 / (1 + exp(38 - t)));
    });
  }
  for (let i = 0; i < 26; i++) {
    const offset = 0.66 + i * 1.46 + noise() * 0.6,
      pitch = 1780 + noise() * 420;
    if (i % 5 === 3) continue;
    for (let k = 0; k < 2; k++)
      pan(
        offset + 0.176 * k,
        0.14,
        sin(i * 6.98) * 0.82,
        (t) =>
          sin((t * PI) / 0.14) ** 2 * 0.009 * sin(tau * (pitch + 131 * k + 1510 * t) * t + 0.8 * sin(91 * t)),
      );
  }
  function rustle(start: number, length: number, position: number, gain: number, hard = false) {
    let low = 0;
    pan(start, length, position, (t) => {
      low += (hard ? 0.28 : 0.095) * (noise() - low);
      return (
        gain *
        (1 - exp(-260 * t)) *
        exp((-t * 6) / length) *
        (low + 0.21 * sin(tau * (hard ? 201 : 127) * t * (1 - 0.91 * t)))
      );
    });
  }
  let beat = 0;
  for (let f = 1; f < duration * 60; f++) {
    const t = f / 60,
      { phase, d, walk } = route.pose(t);
    if (floor(phase * 2) === beat) continue;
    beat = floor(phase * 2);
    if (walk > 0.25) {
      rustle(t, 0.32, beat % 2 ? 0.19 : -0.19, 0.114 * walk, d > route.threshold);
      rustle(t + 0.115, 0.22, 0.1, 0.032 * walk);
    }
  }
  for (let t = 29; t < 34.7; t += 0.54) rustle(t, 0.25, -0.63, 0.068);
  rustle(58.45, 0.81, 0.15, 0.056);
  rustle(62.83, 0.19, -0.08, 0.135, true);
  rustle(63.62, 0.54, -0.12, 0.05, true);
  rustle(64.96, 0.76, -0.45, 0.06, true);
  rustle(66.67, 0.55, 0.22, 0.055, true);
  rustle(69.02, 0.18, 0.19, 0.136, true);
  for (const t of [71.12, 71.49, 71.82, 72.6]) rustle(t, 0.28, 0.41, 0.034, true);

  // Short early reflections. Avoid a cut at either end.
  for (let i = 0; i < samples.length; i++) {
    const t = i / (rate * 2);
    let a = samples[i];
    const strength = t < 37 ? 0.07 : 0.17;
    if (i > 10935) a += strength * (samples[i - 5031] + 0.65 * samples[i - 10935]);
    samples[i] = Math.tanh(a * 2.8) * Math.min(1, t / 0.55, (duration - t) / 1.74);
  }
  const track = "assets/dist/Journey-stereo.f32";
  writeFileSync(track, Buffer.from(samples.buffer));
  const run = spawnSync(
    "ffmpeg",
    [
      "-nostdin",
      "-loglevel",
      "error",
      "-n",
      "-ss",
      lead,
      "-i",
      input,
      "-f",
      "f32le",
      "-ar",
      String(rate),
      "-ac",
      "2",
      "-i",
      track,
      "-map",
      "0:v:0",
      "-map",
      "1:a:0",
      "-vf",
      "setpts=PTS-STARTPTS,fps=24,trim=duration=73.2,tpad=stop_mode=clone:stop_duration=1.1,scale=1920:1080:flags=lanczos,setsar=1,eq=contrast=1.045:saturation=0.96,fade=in:d=0.6,fade=out:st=72.6:d=1.4",
      "-t",
      String(duration),
      "-c:v",
      "libx264",
      "-preset",
      "fast",
      "-crf",
      "17",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      "-metadata",
      "title=Walk Nālandā — The Manuscript",
      "-metadata",
      "comment=Imagined scene. Later comparison: The Met, 2001.445c. CMU Graphics Lab Motion Capture Database. See ATTRIBUTION.md.",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      output,
    ],
    { stdio: "inherit" },
  );
  if (run.status !== 0) throw Error("Could not encode the journey");
} finally {
  await server.close();
}
