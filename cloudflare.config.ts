import { defineConfig } from "cf/config";

export default defineConfig({
  worker: {
    name: "house-points-dashboard",
    compatibilityDate: "2026-12-15",
    workersDev: true,
    observability: {
      enabled: true,
      traces: { enabled: true }
    }
  }
});
