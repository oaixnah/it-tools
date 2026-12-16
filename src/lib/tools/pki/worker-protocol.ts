export type PkiWorkerOperation =
  | "certificate"
  | "certificate-generate"
  | "csr"
  | "csr-generate"
  | "pem-der-convert";

export interface PkiWorkerRequest<Input> {
  id: string;
  operation: PkiWorkerOperation;
  input: Input;
}
