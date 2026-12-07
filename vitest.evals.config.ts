import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Vitest does not read .env files, and the evals need the key and the model
// ids. Node loads it natively, so there is no dependency to add. Missing file
// is fine: the evals then fail fast with a plain message about what is unset.
try {
  process.loadEnvFile(".env.local");
} catch {
  // No .env.local. The eval setup reports what is missing.
}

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
