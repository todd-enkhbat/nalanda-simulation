import { useEffect, useState } from "react";
import { useStore } from "../store";
import { SIGNALS } from "../sim/audio";

const text = {
  gateDrum: "Gate drum",
  ghanti: "Bathing signal · bell strokes",
  hour1: "Water clock · drums and conch",
  noon: "Noon signal · the meal ends",
  hour: "Water clock · hour signal",
};
export function SignalCaption() {
  const [caption, setCaption] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const unsubscribe = useStore.subscribe((state, old) => {
      if (
        !state.playing ||
        state.year !== old.year ||
        state.hour === old.hour ||
        !(window as any).__people?.agents?.length
      )
        return;
      const delta = (state.hour - old.hour + 24) % 24;
      if (delta > 0.25) return;
      const signal = SIGNALS.find(
        (s) =>
          (s.h - old.hour + 24) % 24 > 0 && (s.h - old.hour + 24) % 24 <= delta,
      );
      if (!signal) return;
      setCaption(text[signal.what]);
      clearTimeout(timer);
      timer = setTimeout(() => setCaption(""), 5000);
    });
    return () => {
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);
  return caption ? (
    <div className="field-signal" role="status">
      {caption}
    </div>
  ) : null;
}
