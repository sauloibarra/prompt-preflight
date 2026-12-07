import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

/**
 * A separate config so the evals can never be picked up by `npm run test` or
 * by CI. They call the API and spend credits (SPEC 6.2).
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      "@rulebook": fileURLToPath(new URL("./rulebook", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["evals/**/*.eval.ts"],
    // One file, two long calls to the API. Running them together would double
    // the request rate for no gain.
    fileParallelism: false,
    testTimeout: 900_000,
    hookTimeout: 60_000,
  },
});
