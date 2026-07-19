import type { WorkerToolRequest } from "./worker-tool-executor";

export type PkiWorkerOperation = "certificate" | "csr";

export interface PkiWorkerRequest<Input> extends WorkerToolRequest<Input> {
  operation: PkiWorkerOperation;
}
