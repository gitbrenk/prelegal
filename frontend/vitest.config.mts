import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Same alias as tsconfig.json, for components that import "@/lib/...".
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    // Component tests opt in to a browser-like DOM with `@vitest-environment jsdom`.
    environment: "node",
  },
});
