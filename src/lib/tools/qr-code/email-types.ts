import type { QrCodeGenerationResult, QrErrorCorrectionLevel } from "./types";

export interface EmailQrGenerationInput {
  version: 1;
  recipient: string;
  subject: string;
  body: string;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

export interface EmailQrGenerationResult {
  input: EmailQrGenerationInput;
  payload: string;
  qrCode: QrCodeGenerationResult;
}
