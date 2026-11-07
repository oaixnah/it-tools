import QRCode from "qrcode";

import type { ToolExecutionResult } from "@/lib/tools/types";

import { qrFailure, utf8ByteLength } from "./shared";
import type {
  QrCodeGenerationInput,
  QrCodeGenerationResult,
  QrCodeRenderer,
  QrCodeRendererOptions,
  QrErrorCorrectionLevel,
} from "./types";

export const defaultQrCodeOptions = {
  errorCorrectionLevel: "M",
  margin: 4,
  foreground: "#000000",
  background: "#FFFFFF",
} as const satisfies Omit<QrCodeGenerationInput, "version" | "text">;

export const minimumQrCodeMargin = 0;
export const maximumQrCodeMargin = 16;
export const qrCodePngScale = 8;

const errorCorrectionLevels = ["L", "M", "Q", "H"] as const;
const colorPattern = /^#[0-9A-Fa-f]{6}$/u;

function isErrorCorrectionLevel(
  value: unknown,
): value is QrErrorCorrectionLevel {
  return errorCorrectionLevels.includes(value as QrErrorCorrectionLevel);
}

function validateInput(
  input: QrCodeGenerationInput,
): ToolExecutionResult<QrCodeGenerationInput> {
  if (input.version !== 1) {
    return qrFailure(
      "UNSUPPORTED_VALUE",
      "Only QR code input version 1 is supported.",
      "version",
    );
  }
  if (typeof input.text !== "string" || input.text.trim() === "") {
    return qrFailure("EMPTY_INPUT", "Enter text to encode.", "text");
  }
  if (!isErrorCorrectionLevel(input.errorCorrectionLevel)) {
    return qrFailure(
      "INVALID_INPUT",
      "Choose error correction level L, M, Q, or H.",
      "errorCorrectionLevel",
    );
  }
  if (
    !Number.isInteger(input.margin) ||
    input.margin < minimumQrCodeMargin ||
    input.margin > maximumQrCodeMargin
  ) {
    return qrFailure(
      "INVALID_INPUT",
      `Margin must be an integer from ${minimumQrCodeMargin} to ${maximumQrCodeMargin}.`,
      "margin",
    );
  }
  if (
    typeof input.foreground !== "string" ||
    !colorPattern.test(input.foreground)
  ) {
    return qrFailure(
      "INVALID_INPUT",
      "Foreground must be a six-digit hexadecimal color.",
      "foreground",
    );
  }
  if (
    typeof input.background !== "string" ||
    !colorPattern.test(input.background)
  ) {
    return qrFailure(
      "INVALID_INPUT",
      "Background must be a six-digit hexadecimal color.",
      "background",
    );
  }
  if (input.foreground.toLowerCase() === input.background.toLowerCase()) {
    return qrFailure(
      "INVALID_INPUT",
      "Foreground and background colors must be different.",
      "background",
    );
  }
  return { ok: true, value: input };
}

const defaultRenderer: QrCodeRenderer = {
  inspect(text, errorCorrectionLevel) {
    const code = QRCode.create(text, { errorCorrectionLevel });
    return { version: code.version, moduleCount: code.modules.size };
  },
  renderSvg(text, options) {
    return QRCode.toString(text, { ...options, type: "svg" });
  },
  renderPngDataUrl(text, options) {
    return QRCode.toDataURL(text, { ...options, type: "image/png" });
  },
};

export async function generateQrCode(
  input: QrCodeGenerationInput,
  renderer: QrCodeRenderer = defaultRenderer,
): Promise<ToolExecutionResult<QrCodeGenerationResult>> {
  const validated = validateInput(input);
  if (!validated.ok) return validated;

  let inspection: ReturnType<QrCodeRenderer["inspect"]>;
  try {
    inspection = renderer.inspect(input.text, input.errorCorrectionLevel);
  } catch {
    return qrFailure(
      "LIMIT_EXCEEDED",
      "The text exceeds QR code version 40 capacity for this error correction level.",
      "text",
    );
  }

  const options: QrCodeRendererOptions = {
    errorCorrectionLevel: input.errorCorrectionLevel,
    margin: input.margin,
    scale: qrCodePngScale,
    color: {
      dark: input.foreground,
      light: input.background,
    },
  };

  try {
    const [svg, pngDataUrl] = await Promise.all([
      renderer.renderSvg(input.text, options),
      renderer.renderPngDataUrl(input.text, options),
    ]);
    return {
      ok: true,
      value: {
        input,
        svg,
        pngDataUrl,
        byteLength: utf8ByteLength(input.text),
        qrVersion: inspection.version,
        moduleCount: inspection.moduleCount,
      },
    };
  } catch {
    return qrFailure(
      "INTERNAL_ERROR",
      "The QR code renderer could not create the requested output.",
      "output",
    );
  }
}
