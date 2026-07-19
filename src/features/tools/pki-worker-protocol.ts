import type { WorkerToolRequest } from "./worker-tool-executor";

export type PkiWorkerOperation =
  | "certificate"
  | "certificate-generate"
  | "csr"
  | "csr-generate"
  | "pem-der-convert";

export interface PkiWorkerRequest<Input> extends WorkerToolRequest<Input> {
  operation: PkiWorkerOperation;
}
