import type { ToolExecutionResult } from "@/lib/tools/types";

import type { GeoQrGenerationInput, GeoQrGenerationResult } from "./geo-types";
import {
  qrFailure,
  remapQrPayloadCapacityFailure,
  utf8ByteLength,
} from "./shared";
import { generateQrCode } from "./transform";
import type { QrCodeRenderer } from "./types";

export const maximumGeoCoordinateCharacters = 32;
export const maximumGeoCoordinateFractionDigits = 6;
export const maximumGeoLabelBytes = 128;

const coordinatePattern = /^[+-]?(?:0|[1-9]\d*)(?:\.\d{1,6})?$/u;

function hasControlCharacter(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0)!;
    return codePoint <= 0x1f || codePoint === 0x7f;
  });
}

function fixedEncodeURIComponent(value: string) {
  return encodeURIComponent(value).replace(
    /[!'()*]/gu,
    (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

export function normalizeGeoCoordinate(
  value: unknown,
  kind: "latitude" | "longitude",
): ToolExecutionResult<string> {
  if (typeof value !== "string")
    return qrFailure("INVALID_INPUT", "Coordinate must be text.", kind);
  if (hasControlCharacter(value))
    return qrFailure(
      "INVALID_INPUT",
      "Coordinate must not contain control characters.",
      kind,
    );
  if ([...value].length > maximumGeoCoordinateCharacters)
    return qrFailure(
      "LIMIT_EXCEEDED",
      `Coordinate must not exceed ${maximumGeoCoordinateCharacters} characters.`,
      kind,
    );
  const trimmed = value.trim();
  if (!trimmed) return qrFailure("EMPTY_INPUT", `Enter a ${kind}.`, kind);
  if (!coordinatePattern.test(trimmed))
    return qrFailure(
      "INVALID_INPUT",
      `Enter a decimal ${kind} with at most ${maximumGeoCoordinateFractionDigits} fractional digits.`,
      kind,
    );
  const numeric = Number(trimmed);
  const limit = kind === "latitude" ? 90 : 180;
  if (!Number.isFinite(numeric) || numeric < -limit || numeric > limit)
    return qrFailure(
      "INVALID_INPUT",
      `${kind === "latitude" ? "Latitude" : "Longitude"} must be between ${-limit} and ${limit}.`,
      kind,
    );
  if (Object.is(numeric, -0) || numeric === 0) return { ok: true, value: "0" };
  const unsigned = trimmed.replace(/^[+-]/u, "");
  const normalized = unsigned.includes(".")
    ? unsigned.replace(/0+$/u, "").replace(/\.$/u, "")
    : unsigned;
  return { ok: true, value: numeric < 0 ? `-${normalized}` : normalized };
}

export function serializeGeoUri(
  latitude: string,
  longitude: string,
  label = "",
) {
  const base = `geo:${latitude},${longitude}`;
  if (!label) return base;
  return `${base}?q=${fixedEncodeURIComponent(`${latitude},${longitude}(${label})`)}`;
}

function validateGeoLabel(value: unknown): ToolExecutionResult<string> {
  if (typeof value !== "string")
    return qrFailure("INVALID_INPUT", "Label must be text.", "label");
  if (hasControlCharacter(value))
    return qrFailure(
      "INVALID_INPUT",
      "Label must not contain control characters.",
      "label",
    );
  const label = value.trim();
  if (utf8ByteLength(label) > maximumGeoLabelBytes)
    return qrFailure(
      "LIMIT_EXCEEDED",
      `Label must not exceed ${maximumGeoLabelBytes} UTF-8 bytes.`,
      "label",
    );
  return { ok: true, value: label };
}

export async function generateGeoQrCode(
  input: GeoQrGenerationInput,
  renderer?: QrCodeRenderer,
): Promise<ToolExecutionResult<GeoQrGenerationResult>> {
  if (!input || typeof input !== "object")
    return qrFailure("INVALID_INPUT", "The geo QR input is invalid.", "input");
  if (input.version !== 1)
    return qrFailure(
      "UNSUPPORTED_VALUE",
      "Only geo QR input version 1 is supported.",
      "version",
    );
  const latitude = normalizeGeoCoordinate(input.latitude, "latitude");
  if (!latitude.ok) return latitude;
  const longitude = normalizeGeoCoordinate(input.longitude, "longitude");
  if (!longitude.ok) return longitude;
  const label = validateGeoLabel(input.label);
  if (!label.ok) return label;
  const canonicalInput = {
    ...input,
    latitude: latitude.value,
    longitude: longitude.value,
    label: label.value,
  };
  const payload = serializeGeoUri(latitude.value, longitude.value, label.value);
  const generated = await generateQrCode(
    {
      version: 1,
      text: payload,
      errorCorrectionLevel: canonicalInput.errorCorrectionLevel,
      margin: canonicalInput.margin,
      foreground: canonicalInput.foreground,
      background: canonicalInput.background,
    },
    renderer,
  );
  const payloadResult = remapQrPayloadCapacityFailure(generated);
  if (!payloadResult.ok) return payloadResult;
  return {
    ok: true,
    value: {
      input: canonicalInput,
      normalizedLatitude: latitude.value,
      normalizedLongitude: longitude.value,
      payload,
      qrCode: payloadResult.value,
    },
  };
}
