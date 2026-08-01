import type { QrCodeGenerationResult, QrErrorCorrectionLevel } from "./types";

export interface PhoneQrGenerationInput {
  version: 1;
  phoneNumber: string;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

export interface PhoneQrGenerationResult {
  input: PhoneQrGenerationInput;
  normalizedPhoneNumber: string;
  payload: string;
  qrCode: QrCodeGenerationResult;
}
