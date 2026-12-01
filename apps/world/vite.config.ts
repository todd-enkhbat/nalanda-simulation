import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

const repoRoot = fileURLToPath(new URL("../..", import.meta.url));

export default defineConfig({
  plugins: [react()],
  // 5173 is often taken by other local tools; use a fixed, less common port.
  server: { port: 5199, strictPort: true, host: "127.0.0.1", fs: { allow: [repoRoot] } },
});
