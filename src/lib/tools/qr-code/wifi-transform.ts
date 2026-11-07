import type { ToolExecutionResult } from "@/lib/tools/types";

import {
  qrFailure,
  remapQrPayloadCapacityFailure,
  utf8ByteLength,
} from "./shared";
import { generateQrCode } from "./transform";
import type { QrCodeRenderer } from "./types";
import type {
  WifiAuthentication,
  WifiQrGenerationInput,
  WifiQrGenerationResult,
} from "./wifi-types";

export const maximumWifiSsidByteLength = 32;

const wifiAuthentications = ["nopass", "WPA", "WEP"] as const;
const wifiEscapePattern = /[\\;,":]/gu;

function isWifiAuthentication(value: unknown): value is WifiAuthentication {
  return wifiAuthentications.includes(value as WifiAuthentication);
}

export function escapeWifiField(value: string) {
  return value.replace(wifiEscapePattern, "\\$&");
}

export function serializeWifiPayload(
  input: Pick<
    WifiQrGenerationInput,
    "ssid" | "authentication" | "password" | "hidden"
  >,
) {
  const password =
    input.authentication === "nopass"
      ? ""
      : `P:${escapeWifiField(input.password)};`;
  return `WIFI:T:${input.authentication};S:${escapeWifiField(input.ssid)};${password}H:${String(input.hidden)};;`;
}

function validateWifiInput(
  input: WifiQrGenerationInput,
): ToolExecutionResult<WifiQrGenerationInput> {
  if (input.version !== 1) {
    return qrFailure(
      "UNSUPPORTED_VALUE",
      "Only Wi-Fi QR input version 1 is supported.",
      "version",
    );
  }
  if (typeof input.ssid !== "string" || utf8ByteLength(input.ssid) === 0) {
    return qrFailure("EMPTY_INPUT", "Enter a network name.", "ssid");
  }
  if (utf8ByteLength(input.ssid) > maximumWifiSsidByteLength) {
    return qrFailure(
      "LIMIT_EXCEEDED",
      `Network name must not exceed ${maximumWifiSsidByteLength} UTF-8 bytes.`,
      "ssid",
    );
  }
  if (!isWifiAuthentication(input.authentication)) {
    return qrFailure(
      "INVALID_INPUT",
      "Choose an open, WPA/WPA2 Personal, or WEP network.",
      "authentication",
    );
  }
  if (typeof input.password !== "string") {
    return qrFailure("INVALID_INPUT", "Password must be text.", "password");
  }
  if (input.authentication === "nopass" && input.password !== "") {
    return qrFailure(
      "INVALID_INPUT",
      "Open networks must not include a password.",
      "password",
    );
  }
  if (input.authentication !== "nopass" && input.password.length === 0) {
    return qrFailure(
      "EMPTY_INPUT",
      "Enter the password for the protected network.",
      "password",
    );
  }
  if (typeof input.hidden !== "boolean") {
    return qrFailure(
      "INVALID_INPUT",
      "Hidden network must be true or false.",
      "hidden",
    );
  }
  return { ok: true, value: input };
}

export async function generateWifiQrCode(
  input: WifiQrGenerationInput,
  renderer?: QrCodeRenderer,
): Promise<ToolExecutionResult<WifiQrGenerationResult>> {
  const validated = validateWifiInput(input);
  if (!validated.ok) return validated;

  const payload = serializeWifiPayload(input);
  const generated = await generateQrCode(
    {
      version: 1,
      text: payload,
      errorCorrectionLevel: input.errorCorrectionLevel,
      margin: input.margin,
      foreground: input.foreground,
      background: input.background,
    },
    renderer,
  );
  const payloadResult = remapQrPayloadCapacityFailure(generated);
  if (!payloadResult.ok) return payloadResult;
  return {
    ok: true,
    value: {
      input,
      payload,
      qrCode: payloadResult.value,
    },
  };
}
