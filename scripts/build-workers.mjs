import { build } from "esbuild";
import { copyFileSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = resolve(root, "public/workers");
const workersDirectory = resolve(root, "src/workers");
const require = createRequire(import.meta.url);

function collectWorkerEntries() {
  return Object.fromEntries(
    readdirSync(workersDirectory, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith(".worker.ts"))
      .map((entry) => entry.name)
      .sort()
      .map((name) => [name.slice(0, -".ts".length), `src/workers/${name}`]),
  );
}

rmSync(outputDirectory, { recursive: true, force: true });
mkdirSync(outputDirectory, { recursive: true });

await build({
  absWorkingDir: root,
  entryPoints: collectWorkerEntries(),
  outdir: outputDirectory,
  bundle: true,
  format: "esm",
  platform: "browser",
  conditions: ["worker"],
  target: ["es2022"],
  resolveExtensions: [".tsx", ".ts", ".jsx", ".js", ".mjs", ".json"],
  minify: true,
  legalComments: "none",
  sourcemap: false,
});

copyFileSync(
  resolve(
    dirname(require.resolve("brotli-wasm")),
    "pkg.web/brotli_wasm_bg.wasm",
  ),
  resolve(outputDirectory, "brotli_wasm_bg.wasm"),
);

copyFileSync(
  require.resolve("@dqbd/tiktoken/lite/tiktoken_bg.wasm"),
  resolve(outputDirectory, "tiktoken_bg.wasm"),
);
