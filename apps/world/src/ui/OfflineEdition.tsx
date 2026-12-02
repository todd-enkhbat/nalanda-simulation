import { useEffect, useState } from "react";

export function OfflineEdition() {
  const [state, setState] = useState<"idle" | "saving" | "ready" | "error">(
    "idle",
  );
  const [manifest, setManifest] = useState<{
    revision: string;
    bytes: number;
  }>();
  useEffect(() => {
    if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
    let alive = true;
    void fetch(import.meta.env.BASE_URL + "edition.json", { cache: "no-store" })
      .then((r) => r.json())
      .then(async (m) => {
        if (!alive) return;
        setManifest(m);
        const reg = await navigator.serviceWorker.getRegistration();
        const key =
          "nalanda:" +
          new URL(import.meta.env.BASE_URL, location.href).pathname +
          ":" +
          m.revision;
        if (reg?.active && (await caches.has(key))) {
          const cached = await (
            await caches.open(key)
          ).match(import.meta.env.BASE_URL + "edition.json");
          if (alive && cached && (await cached.json()).revision === m.revision)
            setState("ready");
        }
      })
      .catch(() => {
        if (alive) setState("error");
      });
    return () => {
      alive = false;
    };
  }, []);
  async function install() {
    setState("saving");
    try {
      const registration = await navigator.serviceWorker.register(
        import.meta.env.BASE_URL + "edition-worker.js",
      );
      if (
        registration.active &&
        !registration.installing &&
        !registration.waiting
      )
        await registration.update();
      const worker = registration.installing ?? registration.waiting;
      if (worker && worker.state !== "activated")
        await new Promise<void>((resolve, reject) => {
          const check = () => {
            if (worker.state === "activated" || worker.state === "redundant") {
              worker.removeEventListener("statechange", check);
              if (worker.state === "activated") resolve();
              else reject(new Error("Download interrupted"));
            }
          };
          worker.addEventListener("statechange", check);
          check();
        });
      const key =
        "nalanda:" +
        new URL(import.meta.env.BASE_URL, location.href).pathname +
        ":" +
        manifest!.revision;
      if (
        !(await caches.has(key)) ||
        !(await (
          await caches.open(key)
        ).match(import.meta.env.BASE_URL + "edition.json"))
      )
        throw new Error("Edition changed during download");
      setState("ready");
    } catch {
      setState("error");
    }
  }
  if (!import.meta.env.PROD) return null;
  return (
    <details className="field-source">
      <summary>Offline presentation</summary>
      <p>
        Save this edition’s world, manuscript and teaching materials on this
        device. External publication links require internet access.
      </p>
      <button
        onClick={install}
        disabled={!manifest || state === "ready" || state === "saving"}
      >
        {state === "ready"
          ? "Edition saved offline"
          : state === "saving"
            ? "Saving edition…"
            : "Save offline edition"}
      </button>
      <output>
        {state === "error"
          ? "Download unavailable. Check the connection and available storage."
          : manifest
            ? (manifest.bytes / 1e6).toFixed(1) +
              " MB · edition " +
              manifest.revision
            : "Checking edition…"}
      </output>
    </details>
  );
}
