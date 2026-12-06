import { defineConfig } from "cf/config";
import { target } from "./targets.mjs";
export default defineConfig(({ mode }) => ({
  worker: {
    name: target(mode),
    // Pinned to the newest date supported by the tested workerd binary.
    compatibilityDate: "2026-11-26",
    entrypoint: "./worker.ts",
    workersDev: false,
    previewUrls: false,
    assets: { notFoundHandling: "none", runWorkerFirst: ["/api/*"] },
  },
}));
