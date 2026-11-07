import type { QrCodeGenerationResult, QrErrorCorrectionLevel } from "./types";

export interface ContactAddress {
  street: string;
  locality: string;
  region: string;
  postalCode: string;
  country: string;
}

export interface ContactQrGenerationInput {
  version: 1;
  displayName: string;
  familyName: string;
  givenName: string;
  organization: string;
  phone: string;
  email: string;
  address: ContactAddress;
  url: string;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

export interface ContactQrGenerationResult {
  input: ContactQrGenerationInput;
  payload: string;
  qrCode: QrCodeGenerationResult;
}
