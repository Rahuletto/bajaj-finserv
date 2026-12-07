import { bindings, defineConfig, defineWorker } from "cf/config";

export default defineConfig({
  worker: defineWorker({
    name: "bajaj-finserv",
    entrypoint: "vinext/server/fetch-handler",
    compatibilityDate: "2026-12-07",
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      runWorkerFirst: ["/*", "!/_next/static/*", "!/*/_next/static/*"],
    },
    env: {
      ASSETS: bindings.assets(),
      // Server-only app secrets. Values are never stored in the repo or CI;
      // set them on the Worker (see MIGRATION_NOTES.md). Names only in .dev.vars.example.
      COLLEGE_ROLL: bindings.secret(),
      EMAIL_ID: bindings.secret(),
      USER_ID: bindings.secret(),
    },
  }),
});
