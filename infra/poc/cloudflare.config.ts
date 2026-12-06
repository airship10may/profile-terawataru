import { defineConfig } from "cf/config";
import { target } from "./targets.mjs";
export default defineConfig(({ mode }) => ({
  worker: {
    name: target(mode),
    compatibilityDate: "2026-12-06",
    entrypoint: "./worker.ts",
    workersDev: false,
    previewUrls: false,
    assets: { notFoundHandling: "none", runWorkerFirst: ["/api/*"] },
  },
}));
