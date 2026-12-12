/** Offline film and publicity assets. Run from the repository root. */
import { execFileSync } from "node:child_process";
import { copyFile, mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { cut, frameName } from "./film-cut";
import type { exportScene } from "./film-scene";

const root = resolve("assets/dist/film");

const delivery = resolve(root, "delivery");
const preview = process.argv.includes("--preview");
const { folder, expected, step, width, sequence } = cut(preview);
const source = resolve(root, folder);
const { year, buildings, evidence, citations }: Awaited<ReturnType<typeof exportScene>> = JSON.parse(
  await readFile(resolve(source, "film.json"), "utf8"),
);
const { names } = JSON.parse(await readFile("content/places/nalanda-site.json", "utf8"));
const site = names.iast.split(" ")[0];
const title = site.toUpperCase();
const all = (await readdir(source)).filter((s) => s.endsWith(".png")).sort();
if (all.join() !== expected.join())
  throw Error("Unexpected or missing frames. Resume the render before finishing.");
for (const file of expected) {
  const m = await sharp(resolve(source, file)).metadata();
  if (m.width !== width || m.height !== (width * 9) / 16) throw Error("Wrong frame size " + file);
}
await mkdir(delivery, { recursive: true });

const credit = "Map © OpenStreetMap contributors  ·  openstreetmap.org/copyright";
const description = "An imagined morning, " + year + " CE";
async function lettering(text: string, size: number, italic = false) {
  const fontfile = resolve("apps/world/public/fonts/EBGaramond" + (italic ? "-Italic" : "") + ".ttf");
  const pixels = execFileSync("hb-view", [
    fontfile,
    "--text=" + text,
    "--font-size=" + size,
    "--output-format=png",
    "--background=none",
    "--foreground=fff3d8",
  ]);
  return sharp(pixels).trim().png().toBuffer({ resolveWithObject: true });
}
const type = [
  await lettering([...title].join("\u2009"), 270),
  await lettering(description, 98, true),
  await lettering("Unofficial student reconstruction   ·   " + credit, 49),
];
const darken = Buffer.from(
  '<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160"><defs><linearGradient id="veil" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#160e09" stop-opacity=".33"/><stop offset=".55" stop-color="#100e0d" stop-opacity=".66"/><stop offset="1" stop-color="#0c0907" stop-opacity=".84"/></linearGradient></defs><rect fill="url(#veil)" width="3840" height="2160"/></svg>',
);
const card = resolve(root, "title.png");
function lines(centers: number[]) {
  return type.map(({ data, info }, i) => ({
    input: data,
    left: Math.round((3840 - info.width) / 2),
    top: Math.round(centers[i] - info.height / 2),
  }));
}
await sharp(darken)
  .composite(lines([960, 1215, 2025]))
  .png()
  .toFile(card);

function run(...args: string[]) {
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-xerror", "-y", ...args], { stdio: "inherit" });
}
// Lift the blue channel in the shadows, roll off the warm highlights, then
// bleed only bright edges into adjacent pixels. Preserve small surface detail.
const grade =
  "format=gbrp,curves=r='0/0.012 .20/.187 .64/.684 1/.998':g='0/.023 .3/.305 .72/.738 1/.98':b='0/.037 .28/.317 .72/.698 1/.92',vignette=angle=PI/6.8";
// Screen must blend RGB channels. Letting the encoder negotiate YUV here tints the shadows magenta.
const glow =
  "split[clean][light];[light]curves=all='0/0 .6/0 .88/.36 1/.88',gblur=sigma=" +
  (preview ? 3 : 21) +
  "[halo];[clean][halo]blend=all_mode=screen:all_opacity=.14,format=gbrp";
const output = preview ? resolve(root, "Animatic.mp4") : resolve(delivery, "Nalanda-4K.mp4");
const filter =
  "[0:v]fps=24," +
  grade +
  "," +
  glow +
  "[graded];[1:v]scale=" +
  width +
  ":-1,format=rgba,fade=t=in:st=27.56:d=0.64:alpha=1[card];" +
  "[graded][card]overlay=shortest=1:format=rgb,fade=in:d=0.42,fade=out:st=29.62:d=0.38,scale=out_color_matrix=bt709:out_range=tv,format=yuv420p[out]";
const color = ["-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709"];
run(
  "-framerate",
  String(24 / step),
  "-pattern_type",
  "glob",
  "-i",
  source + "/*.png",
  "-loop",
  "1",
  "-framerate",
  "24",
  "-i",
  card,
  "-i",
  resolve(root, "Morning.wav"),
  "-filter_complex",
  filter,
  "-map",
  "[out]",
  "-map",
  "2:a",
  "-t",
  "30",
  "-c:v",
  "libx264",
  "-preset",
  "fast",
  "-crf",
  "15",
  ...color,
  "-af",
  "loudnorm=I=-17:TP=-1.5:LRA=12",
  "-ar",
  "48000",
  "-c:a",
  "aac",
  "-b:a",
  "256k",
  "-metadata",
  "title=" + site + " — " + description,
  "-metadata",
  "comment=Unofficial student reconstruction. " + credit,
  "-movflags",
  "+faststart",
  output,
);
function check(path: string, w: number) {
  const info = JSON.parse(
    execFileSync("ffprobe", ["-v", "error", "-show_streams", "-of", "json", path], { encoding: "utf8" }),
  );
  const [video, audio] = info.streams;
  if (
    video.width !== w ||
    video.height !== (w * 9) / 16 ||
    video.codec_name !== "h264" ||
    video.nb_frames !== "720" ||
    Number(video.duration) !== 30 ||
    audio.codec_name !== "aac" ||
    audio.sample_rate !== "48000" ||
    video.r_frame_rate !== "24/1" ||
    audio.channels !== 2 ||
    Math.abs(Number(audio.duration) - 30) > 0.03
  )
    throw Error("Invalid delivery " + path);
  console.log("Verified", path, video.width, video.height, video.nb_frames, audio.duration);
}
check(output, width);
if (!preview) {
  const small = resolve(delivery, "Nalanda-1080p.mp4");
  run(
    "-i",
    output,
    "-vf",
    "scale=1920:1080:flags=lanczos",
    "-c:v",
    "libx264",
    "-preset",
    "slow",
    "-crf",
    "17",
    ...color,
    "-pix_fmt",
    "yuv420p",
    "-c:a",
    "copy",
    "-movflags",
    "+faststart",
    small,
  );
  check(small, 1920);
  const clean = resolve(delivery, "Nalanda-4K-clean.mp4");
  run("-framerate","24","-pattern_type","glob","-i",source + "/*.png","-i",resolve(root,"Morning.wav"),
    "-filter_complex",grade+","+glow+",scale=out_color_matrix=bt709:out_range=tv,format=yuv420p",
    "-t","30","-c:v","libx264","-preset","fast","-crf","15",...color,
    "-af","loudnorm=I=-17:TP=-1.5:LRA=12","-ar","48000","-c:a","aac","-b:a","256k",
    "-metadata","comment=Unofficial student reconstruction. "+credit,"-movflags","+faststart",clean);
  check(clean,3840);
  run("-ss","9","-i",clean,"-t","5","-c:v","libx264","-crf","15","-movflags","+faststart",
    resolve(delivery,"Grove-walk.mp4"));
  const secondFrames = [75,98,10,108,12,146];
  for (const { number, still } of sequence) {
    run("-i",resolve(source,frameName(number,secondFrames[number-1])),"-filter_complex",
      grade + "," + glow,"-frames:v","1",resolve(delivery,"Still-"+(number+6)+".png"));
    run(
      "-i",
      resolve(source, frameName(number, still)),
      "-filter_complex",
      grade + "," + glow,
      "-frames:v",
      "1",
      resolve(delivery, "Still-" + number + ".png"),
    );
  }
  // Keep the architecture clear above the lettering at the water line.
  const shade = Buffer.from(
    '<svg xmlns="http://www.w3.org/2000/svg" width="3840" height="2160"><defs><linearGradient id="water" x1="0" y1="0" x2="0" y2="1"><stop offset=".38" stop-color="#120f0c" stop-opacity="0"/><stop offset=".73" stop-color="#100e0d" stop-opacity=".62"/><stop offset="1" stop-color="#0c0907" stop-opacity=".87"/></linearGradient></defs><rect fill="url(#water)" width="3840" height="2160"/></svg>',
  );
  await sharp(resolve(delivery, "Still-2.png"))
    .composite([{ input: shade }, ...lines([1500, 1730, 2040])])
    .jpeg({ quality: 96, chromaSubsampling: "4:4:4" })
    .toFile(resolve(delivery, "Poster.jpg"));
  run(
    "-i",
    resolve(root, "panorama.png"),
    "-filter_complex",
    grade + "," + glow,
    "-frames:v",
    "1",
    "-q:v",
    "1",
    "-pix_fmt",
    "yuvj444p",
    resolve(delivery, "Panorama.jpg"),
  );
  await copyFile(resolve(root, "Morning.wav"), resolve(delivery, "Morning.wav"));
  const scope =
    "An artistic interpretation. Planting, weather, lighting, individual people, props, motion and sound are staged. Some source records concern other periods.";
  const index = {
    title: site,
    year,
    scope,
    coverage:
      "Selected evidence used by the model. Empty lists indicate no direct building claims in this export. Activity references include the wider simulated day.",
    buildings: buildings.map(({ id, state, uncertainDate, usedClaims }) => ({
      id,
      state,
      uncertainDate,
      usedClaims,
    })),
    claims: evidence.map(({ id, subject, property, valid, certainty, status, review, evidence }) => ({
      id,
      subject,
      property,
      valid,
      certainty,
      status,
      review: review?.state,
      evidence,
    })),
    citations,
  };
  await writeFile(resolve(delivery, "Evidence.json"), JSON.stringify(index, null, 2) + "\n");
  await writeFile(
    resolve(delivery, "Credits.txt"),
    [
      site,
      "",
      description,
      "Unofficial student reconstruction. See Evidence.json for sources, certainty and review status.",
      scope,
      "The open leaf in the lesson is a later regional comparison, Met 2001.445c. Clothing, well depth and lifting apparatus are conjectural.",
      "Original synthesized audio. No field recordings or sampled music.",
      credit,
      "",
      await readFile("ATTRIBUTION.md", "utf8"),
    ].join("\n"),
  );
}
