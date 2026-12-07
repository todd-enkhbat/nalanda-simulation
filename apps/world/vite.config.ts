import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const repoRoot = resolve(fileURLToPath(new URL("../..", import.meta.url)));

const galleries = {
  comparison: resolve(repoRoot, "docs/media/walk-comparison"),
  "temple-life": resolve(repoRoot, "docs/media/temple-life"),
};
const imageFiles = (dir: string) => readdirSync(dir).filter(name => /^(?:[a-z0-9-]+\.(?:jpg|json|mp4)|index\.html)$/.test(name));

export default defineConfig({
  plugins: [
    react(),
    {
      name: "archived-view-comparisons",
      configureServer(server) {
        server.middlewares.use((req, _res, next) => {
          const url = req.url?.split("?")[0];
          for (const [route, directory] of Object.entries(galleries)) {
            if (!url?.startsWith("/" + route + "/")) continue;
            const file = url.slice(route.length + 2) || "index.html";
            if (imageFiles(directory).includes(file)) req.url = "/@fs" + directory + "/" + file;
          }
          next();
        });
      },
      generateBundle() {
        for (const [route, directory] of Object.entries(galleries)) {
          for (const name of imageFiles(directory))
            this.emitFile({ type: "asset", fileName: route + "/" + name, source: readFileSync(resolve(directory, name)) });
        }
      },
    },
    {
      name: "watch-research-corpus",
      configureServer(server) {
        const corpus = repoRoot + "/content/";
        server.watcher.add(corpus);
        const refreshIndex = (file: string) => {
          if (!file.startsWith(corpus) || !file.endsWith(".json")) return;
          const index = server.moduleGraph.getModuleById(repoRoot + "/apps/world/src/content.ts");
          if (index) server.moduleGraph.invalidateModule(index);
          server.ws.send({ type: "full-reload" });
        };
        server.watcher.on("add", refreshIndex).on("unlink", refreshIndex);
      },
    },
  ],
  build: { target: "es2022" }, // the kit loader uses top-level await
  optimizeDeps: { rolldownOptions: { output: { target: "es2022" } } },
  // 5173 is often taken by other local tools; use a fixed, less common port.
  server: { port: 5199, strictPort: true, host: "127.0.0.1", fs: { allow: [repoRoot] } },
});
