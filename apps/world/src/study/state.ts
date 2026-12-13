import {endJourney,useJourney} from "../sim/journey";
import { create } from "zustand";
import { captureView, recall } from "../scene/FieldVisit";
import { useVisit, type Viewpoint } from "../sim/visit";
import { useEvening } from "../sim/evening";
import { useStore } from "../store";
import type { RoomId, Specimen } from "./rooms";
import { roomView, objectView, cellHouses, previewYear, type CellAddress } from "./views";
import { cellDesign } from "./cells";

type Return = {
  point: Viewpoint;
  settings: Pick<ReturnType<typeof useStore.getState>, "view" | "mode" | "weather" | "playing" | "flying">;
};
export type Page = "rooms" | "images" | "sources" | "object" | "film";
export const useStudy = create<{
  surveyCapture?: boolean;
  specimen?: Specimen;
  cell?: CellAddress & { title: string; object: Specimen };
  water: "empty" | "drawing" | "drawn";
  open: boolean;
  room: RoomId;
  page: Page;
  visiting: RoomId | null;
  before: Return | null;
}>(() => ({ water: "empty", open: false, room: "robe", page: "rooms", visiting: null, before: null }));

export function openStudy(
  room = useStudy.getState().visiting ?? useStudy.getState().room,
  page: Page = "rooms",
  specimen?: Specimen,
) {
  if (document.pointerLockElement) document.exitPointerLock();
  useStudy.setState({ open: true, room, page, specimen });
}
export function closeStudy() {
  useStudy.setState({ open: false });
}
export function visitCell(address: CellAddress) {
  if(useJourney.getState().active)endJourney();
  const { building, level, index } = address;
  const house = cellHouses()[building],
    { kind, title } = cellDesign(house.id, level, index);
  const room: RoomId = "acdsl".includes(kind)
    ? "manuscript"
    : kind === "f"
      ? "evening"
      : "bpwk".includes(kind)
        ? "water"
        : "robe";
  const model: Record<typeof kind, Specimen> = {
    a: "open",
    c: "open",
    d: "closed",
    s: "open",
    l: "desk",
    b: "bowl",
    p: "bowl",
    w: "bowl",
    h: "cloth",
    m: "mat",
    r: "roll",
    q: "mat",
    f: "flower",
    k: "jar",
  };
  const year = previewYear(house, useStore.getState().year);
  enterRoom(
    room,
    { ...objectView(house, level, index), year, day: 235, hour: 9, place: null, dating: "earliest" },
    { ...address, title, object: model[kind] },
  );
}
export function enterRoom(
  room: RoomId,
  viewpoint = roomView(room),
  cell?: CellAddress & { title: string; object: Specimen },
) {
  if(useJourney.getState().active)endJourney();
  const { view, mode, weather, playing, flying } = useStore.getState();
  const point = captureView();
  if (!point) return;
  const before = useStudy.getState().before ?? { point, settings: { view, mode, weather, playing, flying } };
  useStore.setState({
    map: false,
    guide: false,
    person: null,
    artifact: null,
    folio: null,
    journal: false,
    weather: room === "journey" || room === "architecture" ? "mist" : room === "history" ? "auto" : "clear",
  });
  useVisit.setState({ panel: null, treeInspection: null });
  useEvening.setState({ feature: null, index: null });
  recall(viewpoint);
  useStudy.setState({ surveyCapture:false, water: "empty", cell, room, visiting: room, open: false, page: "rooms", before });
}
export function returnFromRoom() {
  const { before } = useStudy.getState();
  if (before) {
    recall(before.point);
    useStore.setState(before.settings);
  }
  useStudy.setState({ water: "empty", cell: undefined, visiting: null, before: null, open: false, page: "rooms" });
}
