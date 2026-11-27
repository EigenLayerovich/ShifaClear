import { defineConfig } from "vitest/config";
import path from "node:path";

// Runs the paid extraction evaluation: npm run eval:extract (needs ANTHROPIC_API_KEY).
export default defineConfig({
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "server-only": path.resolve(import.meta.dirname, "eval/server-only-stub.ts"),
    },
  },
  test: { include: ["eval/**/*.eval.ts"], testTimeout: 600_000 },
});
