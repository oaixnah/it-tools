import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const localMaxWorkers = process.env.CI ? undefined : 4;

export default defineConfig({
  resolve: {
    alias: {
      "@": resolve(import.meta.dirname, "./src"),
      "brotli-wasm": resolve(
        import.meta.dirname,
        "./node_modules/brotli-wasm/index.node.js",
      ),
    },
  },
  test: {
    exclude: ["e2e/**", "node_modules/**", ".next/**"],
    globals: true,
    maxWorkers: localMaxWorkers,
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: [
            "src/lib/**/*.test.ts",
            "src/workers/**/*.test.ts",
            "src/app/api/**/*.test.ts",
            "scripts/deployment/**/*.test.ts",
          ],
          exclude: ["src/lib/tools/code-format/transform.test.ts"],
          environment: "node",
          setupFiles: [],
        },
      },
      {
        extends: true,
        test: {
          name: "component",
          include: [
            "src/{components,features}/**/*.test.{ts,tsx}",
            // html-minifier-terser checks XMLHttpRequest support at import time.
            "src/lib/tools/code-format/transform.test.ts",
          ],
          environment: "jsdom",
          setupFiles: ["./src/test/setup.ts"],
        },
      },
    ],
    coverage: {
      processingConcurrency: localMaxWorkers,
      provider: "v8",
      reporter: ["text", "html"],
      thresholds: {
        statements: 70,
        branches: 60,
        functions: 66,
        lines: 71,
      },
    },
  },
});
