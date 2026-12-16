export const workerManifest = Object.freeze([
  {
    name: "certificate-inspection",
    source: "src/workers/certificate.worker.ts",
    url: "/workers/certificate.worker.js",
    timeoutMs: 10_000,
    label: "Certificate inspection",
    pwa: "on-demand",
    handler: "certificate",
  },
  {
    name: "csr-inspection",
    source: "src/workers/certificate.worker.ts",
    url: "/workers/certificate.worker.js",
    timeoutMs: 10_000,
    label: "CSR inspection",
    pwa: "on-demand",
    handler: "certificate",
  },
  {
    name: "csr-generation",
    source: "src/workers/certificate.worker.ts",
    url: "/workers/certificate.worker.js",
    timeoutMs: 30_000,
    label: "CSR generation",
    pwa: "on-demand",
    handler: "certificate",
  },
  {
    name: "certificate-generation",
    source: "src/workers/certificate.worker.ts",
    url: "/workers/certificate.worker.js",
    timeoutMs: 30_000,
    label: "Certificate generation",
    pwa: "on-demand",
    handler: "certificate",
  },
  {
    name: "pem-der-conversion",
    source: "src/workers/certificate.worker.ts",
    url: "/workers/certificate.worker.js",
    timeoutMs: 10_000,
    label: "PEM / DER conversion",
    pwa: "on-demand",
    handler: "certificate",
  },
  {
    name: "codegen",
    source: "src/workers/codegen.worker.ts",
    url: "/workers/codegen.worker.js",
    timeoutMs: null,
    label: "Code generation",
    pwa: "on-demand",
    handler: "codegen",
  },
  {
    name: "checksum",
    source: "src/workers/checksum.worker.ts",
    url: "/workers/checksum.worker.js",
    timeoutMs: 30_000,
    label: "Hash calculation",
    pwa: "on-demand",
    handler: "checksum",
  },
  {
    name: "code-format",
    source: "src/workers/code-format.worker.ts",
    url: "/workers/code-format.worker.js",
    timeoutMs: 10_000,
    label: "Code formatting",
    pwa: "on-demand",
    handler: "code-format",
  },
  {
    name: "compression",
    source: "src/workers/compression.worker.ts",
    url: "/workers/compression.worker.js",
    timeoutMs: 30_000,
    label: "Compression",
    pwa: "on-demand",
    handler: "compression",
  },
  {
    name: "data-diff",
    source: "src/workers/data-diff.worker.ts",
    url: "/workers/data-diff.worker.js",
    timeoutMs: null,
    label: "Data diff",
    pwa: "on-demand",
    handler: "data-diff",
  },
  {
    name: "delimited-data",
    source: "src/workers/delimited-data.worker.ts",
    url: "/workers/delimited-data.worker.js",
    timeoutMs: null,
    label: "Delimited data processing",
    pwa: "on-demand",
    handler: "delimited-data",
  },
  {
    name: "expression",
    source: "src/workers/expression.worker.ts",
    url: "/workers/expression.worker.js",
    timeoutMs: null,
    label: "Expression evaluation",
    pwa: "on-demand",
    handler: "expression",
  },
  {
    name: "markdown",
    source: "src/workers/markdown.worker.ts",
    url: "/workers/markdown.worker.js",
    timeoutMs: 5_000,
    label: "Markdown processing",
    pwa: "on-demand",
    handler: "markdown",
  },
  {
    name: "merge-conflict",
    source: "src/workers/merge-conflict.worker.ts",
    url: "/workers/merge-conflict.worker.js",
    timeoutMs: 8_000,
    label: "Merge conflict resolution",
    pwa: "on-demand",
    handler: "merge-conflict",
  },
  {
    name: "password-strength",
    source: "src/workers/password-strength.worker.ts",
    url: "/workers/password-strength.worker.js",
    timeoutMs: 5_000,
    label: "Password strength analysis",
    pwa: "on-demand",
    handler: "password-strength",
  },
  {
    name: "regex",
    source: "src/workers/regex.worker.ts",
    url: "/workers/regex.worker.js",
    timeoutMs: 2_000,
    label: "Regex",
    pwa: "on-demand",
    handler: "regex",
  },
  {
    name: "schema",
    source: "src/workers/schema.worker.ts",
    url: "/workers/schema.worker.js",
    timeoutMs: null,
    label: "JSON schema processing",
    pwa: "on-demand",
    handler: "schema",
  },
  {
    name: "serialization",
    source: "src/workers/serialization.worker.ts",
    url: "/workers/serialization.worker.js",
    timeoutMs: 10_000,
    label: "Binary serialization",
    pwa: "on-demand",
    handler: "serialization",
  },
  {
    name: "text-generator",
    source: "src/workers/text-generator.worker.ts",
    url: "/workers/text-generator.worker.js",
    timeoutMs: 10_000,
    label: "Text generation",
    pwa: "on-demand",
    handler: "text-generator",
  },
  {
    name: "text-diff",
    source: "src/workers/text-diff.worker.ts",
    url: "/workers/text-diff.worker.js",
    timeoutMs: 5_000,
    label: "Text diff",
    pwa: "on-demand",
    handler: "text-diff",
  },
  {
    name: "unicode",
    source: "src/workers/unicode.worker.ts",
    url: "/workers/unicode.worker.js",
    timeoutMs: null,
    label: "Unicode inspection",
    pwa: "on-demand",
    handler: "unicode",
  },
  {
    name: "llm-tokenizer",
    source: "src/workers/ai-development.worker.ts",
    url: "/workers/ai-development.worker.js",
    timeoutMs: 30_000,
    label: "LLM token counting",
    pwa: "critical",
    handler: "ai-development",
  },
  {
    name: "prompt-diff",
    source: "src/workers/ai-development.worker.ts",
    url: "/workers/ai-development.worker.js",
    timeoutMs: 10_000,
    label: "Prompt diff",
    pwa: "critical",
    handler: "ai-development",
  },
  {
    name: "barcode-linear",
    source: "src/workers/barcode.worker.ts",
    url: "/workers/barcode.worker.js",
    timeoutMs: 30_000,
    label: "Barcode generation",
    pwa: "critical",
    handler: "barcode",
  },
  {
    name: "barcode-retail",
    source: "src/workers/barcode.worker.ts",
    url: "/workers/barcode.worker.js",
    timeoutMs: 30_000,
    label: "Retail barcode generation",
    pwa: "critical",
    handler: "barcode",
  },
  {
    name: "barcode-matrix",
    source: "src/workers/barcode.worker.ts",
    url: "/workers/barcode.worker.js",
    timeoutMs: 30_000,
    label: "Matrix barcode generation",
    pwa: "critical",
    handler: "barcode",
  },
  {
    name: "data-transform",
    source: "src/workers/data-transform.worker.ts",
    url: "/workers/data-transform.worker.js",
    timeoutMs: null,
    label: "Data transform",
    pwa: "critical",
    handler: "data-transform",
  },
  {
    name: "encoding",
    source: "src/workers/encoding.worker.ts",
    url: "/workers/encoding.worker.js",
    timeoutMs: 10_000,
    label: "Encoding conversion",
    pwa: "critical",
    handler: "encoding",
  },
  {
    name: "file-inspection",
    source: "src/workers/file-inspection.worker.ts",
    url: "/workers/file-inspection.worker.js",
    timeoutMs: 30_000,
    label: "File inspection",
    pwa: "critical",
    handler: "file-inspection",
  },
  {
    name: "archive-creation",
    source: "src/workers/file-inspection.worker.ts",
    url: "/workers/file-inspection.worker.js",
    timeoutMs: 60_000,
    label: "Archive creation",
    pwa: "critical",
    handler: "file-inspection",
  },
  {
    name: "archive-extraction",
    source: "src/workers/file-inspection.worker.ts",
    url: "/workers/file-inspection.worker.js",
    timeoutMs: 60_000,
    label: "Archive extraction",
    pwa: "critical",
    handler: "file-inspection",
  },
  {
    name: "hash-calculation",
    source: "src/workers/hash-hmac.worker.ts",
    url: "/workers/hash-hmac.worker.js",
    timeoutMs: 30_000,
    label: "Hash calculation",
    pwa: "critical",
    handler: "hash-hmac",
  },
  {
    name: "sri-integrity",
    source: "src/workers/hash-hmac.worker.ts",
    url: "/workers/hash-hmac.worker.js",
    timeoutMs: 30_000,
    label: "SRI calculation",
    pwa: "critical",
    handler: "hash-hmac",
  },
  {
    name: "digital-signature",
    source: "src/workers/hash-hmac.worker.ts",
    url: "/workers/hash-hmac.worker.js",
    timeoutMs: 30_000,
    label: "Signature operation",
    pwa: "critical",
    handler: "hash-hmac",
  },
  {
    name: "jws-signing",
    source: "src/workers/hash-hmac.worker.ts",
    url: "/workers/hash-hmac.worker.js",
    timeoutMs: 30_000,
    label: "JWS signing",
    pwa: "critical",
    handler: "hash-hmac",
  },
  {
    name: "jws-verification",
    source: "src/workers/hash-hmac.worker.ts",
    url: "/workers/hash-hmac.worker.js",
    timeoutMs: 30_000,
    label: "JWS verification",
    pwa: "critical",
    handler: "hash-hmac",
  },
  {
    name: "aes-gcm",
    source: "src/workers/hash-hmac.worker.ts",
    url: "/workers/hash-hmac.worker.js",
    timeoutMs: 30_000,
    label: "AES-GCM operation",
    pwa: "critical",
    handler: "hash-hmac",
  },
  {
    name: "image-transformation",
    source: "src/workers/image-transformation.worker.ts",
    url: "/workers/image-transformation.worker.js",
    timeoutMs: 30_000,
    label: "Image processing",
    pwa: "critical",
    handler: "image-transformation",
  },
  {
    name: "pdf-processing",
    source: "src/workers/pdf-pages.worker.ts",
    url: "/workers/pdf-pages.worker.js",
    timeoutMs: 60_000,
    label: "PDF processing",
    pwa: "critical",
    handler: "pdf-pages",
  },
  {
    name: "pdf-metadata-inspection",
    source: "src/workers/pdf-pages.worker.ts",
    url: "/workers/pdf-pages.worker.js",
    timeoutMs: 60_000,
    label: "PDF metadata inspection",
    pwa: "critical",
    handler: "pdf-pages",
  },
  {
    name: "pdf-metadata-removal",
    source: "src/workers/pdf-pages.worker.ts",
    url: "/workers/pdf-pages.worker.js",
    timeoutMs: 60_000,
    label: "PDF metadata removal",
    pwa: "critical",
    handler: "pdf-pages",
  },
  {
    name: "pdf-text-watermarking",
    source: "src/workers/pdf-pages.worker.ts",
    url: "/workers/pdf-pages.worker.js",
    timeoutMs: 60_000,
    label: "PDF text watermarking",
    pwa: "critical",
    handler: "pdf-pages",
  },
  {
    name: "tabular",
    source: "src/workers/tabular.worker.ts",
    url: "/workers/tabular.worker.js",
    timeoutMs: null,
    label: "Tabular data processing",
    pwa: "critical",
    handler: "tabular",
  },
  {
    name: "text",
    source: "src/workers/text.worker.ts",
    url: "/workers/text.worker.js",
    timeoutMs: 10_000,
    label: "The text worker",
    pwa: "critical",
    handler: "text",
  },
]);

export const workerManifestByName = Object.freeze(
  Object.fromEntries(workerManifest.map((entry) => [entry.name, entry])),
);

export function getWorkerManifestEntry(name) {
  const entry = workerManifestByName[name];
  if (!entry) {
    throw new Error(`Unknown worker profile "${name}".`);
  }
  return entry;
}

export function listWorkerSources() {
  const sources = new Map();
  for (const entry of workerManifest) {
    const existing = sources.get(entry.source);
    if (existing) {
      if (
        existing.url !== entry.url ||
        existing.pwa !== entry.pwa ||
        existing.handler !== entry.handler
      ) {
        throw new Error(
          `Inconsistent worker manifest entry for "${entry.source}".`,
        );
      }
      continue;
    }
    const filename = entry.source.slice(entry.source.lastIndexOf("/") + 1);
    sources.set(
      entry.source,
      Object.freeze({
        name: filename.slice(0, -".worker.ts".length),
        source: entry.source,
        url: entry.url,
        pwa: entry.pwa,
        handler: entry.handler,
      }),
    );
  }
  return Object.freeze([...sources.values()]);
}

function listWorkerUrlsByCaching(caching) {
  return Object.freeze([
    ...new Set(
      workerManifest
        .filter((entry) => entry.pwa === caching)
        .map((entry) => entry.url),
    ),
  ]);
}

export function listCriticalWorkerUrls() {
  return listWorkerUrlsByCaching("critical");
}

export function listOnDemandWorkerUrls() {
  return listWorkerUrlsByCaching("on-demand");
}
