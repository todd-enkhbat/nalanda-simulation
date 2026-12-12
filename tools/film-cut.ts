/** Shared edit and file naming. Images are numbered from 1 within each shot. */
import shots from "./blender/film/shots.json" with { type: "json" };

export const frameName = (shot: number, frame: number) => shot + "-" + String(frame).padStart(4, "0") + ".png";

export function cut(preview: boolean) {
  const step = preview ? 6 : 1;
  const width = preview ? 512 : 3840;
  const folder = preview ? "animatic" : "master";
  const sequence = shots.map((shot, i) => {
    if (shot.frames % step || shot.still < 1 || shot.still > shot.frames) {
      throw new Error("Invalid edit for " + shot.name);
    }
    const frames = Array.from({ length: shot.frames / step }, (_, j) => frameName(i + 1, 1 + j * step));
    return { ...shot, number: i + 1, files: frames };
  });
  const expected = sequence.flatMap((shot) => shot.files);
  if (expected.length * step !== 30 * 24) throw new Error("Edit does not match the 30s soundtrack");
  return { step, width, folder, sequence, expected };
}

/** All scene inputs must match before reusing even one finished frame. */
export function renderQueue(preview: boolean, files: Set<string>, stamp: string | undefined, hash: string) {
  const { sequence, expected } = cut(preview);
  const names = new Set(expected);
  for (const file of files) {
    if (!file.endsWith(".png") || file.endsWith(".working.png")) continue;
    if (stamp !== hash || !names.has(file))
      throw new Error("Scene changed. Move the previous frame directory before rendering again.");
  }
  return sequence.filter((shot) => shot.files.some((file) => !files.has(file)));
}
