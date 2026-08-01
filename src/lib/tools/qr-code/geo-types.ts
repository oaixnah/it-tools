import type { QrCodeGenerationResult, QrErrorCorrectionLevel } from "./types";

export interface GeoQrGenerationInput {
  version: 1;
  latitude: string;
  longitude: string;
  label: string;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

export interface GeoQrGenerationResult {
  input: GeoQrGenerationInput;
  normalizedLatitude: string;
  normalizedLongitude: string;
  payload: string;
  qrCode: QrCodeGenerationResult;
}
