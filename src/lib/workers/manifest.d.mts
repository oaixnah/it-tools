export type WorkerPwaCaching = "critical" | "on-demand";

export type WorkerProfileName =
  | "certificate-inspection"
  | "csr-inspection"
  | "csr-generation"
  | "certificate-generation"
  | "pem-der-conversion"
  | "codegen"
  | "checksum"
  | "code-format"
  | "compression"
  | "data-diff"
  | "delimited-data"
  | "expression"
  | "markdown"
  | "merge-conflict"
  | "password-strength"
  | "regex"
  | "schema"
  | "serialization"
  | "text-generator"
  | "text-diff"
  | "unicode"
  | "llm-tokenizer"
  | "prompt-diff"
  | "barcode-linear"
  | "barcode-retail"
  | "barcode-matrix"
  | "data-transform"
  | "encoding"
  | "file-inspection"
  | "archive-creation"
  | "archive-extraction"
  | "hash-calculation"
  | "sri-integrity"
  | "digital-signature"
  | "jws-signing"
  | "jws-verification"
  | "aes-gcm"
  | "image-transformation"
  | "pdf-processing"
  | "pdf-metadata-inspection"
  | "pdf-metadata-removal"
  | "pdf-text-watermarking"
  | "tabular"
  | "text";

export interface WorkerManifestEntry {
  name: WorkerProfileName;
  source: string;
  url: string;
  timeoutMs: number | null;
  label: string;
  pwa: WorkerPwaCaching;
  handler: string;
}

export interface WorkerSourceEntry {
  name: string;
  source: string;
  url: string;
  pwa: WorkerPwaCaching;
  handler: string;
}

export const workerManifest: readonly WorkerManifestEntry[];
export const workerManifestByName: Readonly<
  Record<WorkerProfileName, WorkerManifestEntry>
>;
export function getWorkerManifestEntry(
  name: WorkerProfileName,
): WorkerManifestEntry;
export function listWorkerSources(): readonly WorkerSourceEntry[];
export function listCriticalWorkerUrls(): readonly string[];
export function listOnDemandWorkerUrls(): readonly string[];
