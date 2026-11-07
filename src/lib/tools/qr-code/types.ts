export type QrErrorCorrectionLevel = "L" | "M" | "Q" | "H";

export interface QrCodeGenerationInput {
  version: 1;
  text: string;
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  foreground: string;
  background: string;
}

export interface QrCodeGenerationResult {
  input: QrCodeGenerationInput;
  svg: string;
  pngDataUrl: string;
  byteLength: number;
  qrVersion: number;
  moduleCount: number;
}

export interface QrCodeRendererOptions {
  errorCorrectionLevel: QrErrorCorrectionLevel;
  margin: number;
  scale: number;
  color: {
    dark: string;
    light: string;
  };
}

export interface QrCodeRenderer {
  inspect(
    text: string,
    errorCorrectionLevel: QrErrorCorrectionLevel,
  ): {
    version: number;
    moduleCount: number;
  };
  renderSvg(text: string, options: QrCodeRendererOptions): Promise<string>;
  renderPngDataUrl(
    text: string,
    options: QrCodeRendererOptions,
  ): Promise<string>;
}
