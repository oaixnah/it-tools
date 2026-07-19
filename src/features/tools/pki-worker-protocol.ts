import type { WorkerToolRequest } from "./worker-tool-executor";

export type PkiWorkerOperation =
  "certificate" | "certificate-generate" | "csr" | "csr-generate";

export interface PkiWorkerRequest<Input> extends WorkerToolRequest<Input> {
  operation: PkiWorkerOperation;
}
