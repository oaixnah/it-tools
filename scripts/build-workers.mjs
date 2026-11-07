import { build } from "esbuild";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outputDirectory = resolve(root, "public/workers");
const require = createRequire(import.meta.url);

rmSync(outputDirectory, { recursive: true, force: true });
mkdirSync(outputDirectory, { recursive: true });

await build({
  absWorkingDir: root,
  entryPoints: {
    "ai-development.worker": "src/workers/ai-development.worker.ts",
    "barcode.worker": "src/workers/barcode.worker.ts",
    "certificate.worker": "src/workers/certificate.worker.ts",
    "code-format.worker": "src/workers/code-format.worker.ts",
    "codegen.worker": "src/workers/codegen.worker.ts",
    "checksum.worker": "src/workers/checksum.worker.ts",
    "compression.worker": "src/workers/compression.worker.ts",
    "data-diff.worker": "src/workers/data-diff.worker.ts",
    "data-transform.worker": "src/workers/data-transform.worker.ts",
    "delimited-data.worker": "src/workers/delimited-data.worker.ts",
    "encoding.worker": "src/workers/encoding.worker.ts",
    "expression.worker": "src/workers/expression.worker.ts",
    "file-inspection.worker": "src/workers/file-inspection.worker.ts",
    "hash-hmac.worker": "src/workers/hash-hmac.worker.ts",
    "image-transformation.worker": "src/workers/image-transformation.worker.ts",
    "markdown.worker": "src/workers/markdown.worker.ts",
    "merge-conflict.worker": "src/workers/merge-conflict.worker.ts",
    "password-strength.worker": "src/workers/password-strength.worker.ts",
    "pdf-pages.worker": "src/workers/pdf-pages.worker.ts",
    "schema.worker": "src/workers/schema.worker.ts",
    "tabular.worker": "src/workers/tabular.worker.ts",
    "text.worker": "src/workers/text.worker.ts",
    "regex.worker": "src/workers/regex.worker.ts",
    "serialization.worker": "src/workers/serialization.worker.ts",
    "text-diff.worker": "src/workers/text-diff.worker.ts",
    "text-generator.worker": "src/workers/text-generator.worker.ts",
    "unicode.worker": "src/workers/unicode.worker.ts",
  },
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
