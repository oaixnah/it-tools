import type { QrCodeGenerationResult, QrErrorCorrectionLevel } from "./types";

export type WifiAuthentication = "nopass" | "WPA" | "WEP";

export interface WifiQrGenerationInput {
  version: 1;
  ssid: string;
  authentication: WifiAuthentication;
  password: string;
  hidden: boolean;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

export interface WifiQrGenerationResult {
  input: WifiQrGenerationInput;
  payload: string;
  qrCode: QrCodeGenerationResult;
}
