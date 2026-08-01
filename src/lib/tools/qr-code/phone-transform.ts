import type { ToolExecutionResult } from "@/lib/tools/types";

import type {
  PhoneQrGenerationInput,
  PhoneQrGenerationResult,
} from "./phone-types";
import { qrFailure, remapQrPayloadCapacityFailure } from "./shared";
import { generateQrCode } from "./transform";
import type { QrCodeRenderer } from "./types";

export const maximumPhoneInputCharacters = 64;
export const minimumE164Digits = 8;
export const maximumE164Digits = 15;

const allowedPhonePattern = /^\+[0-9 ().-]+$/u;
const visualSeparatorPattern = /[ ().-]/gu;

function hasControlCharacter(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0)!;
    return codePoint <= 0x1f || codePoint === 0x7f;
  });
}

export function normalizeGlobalPhoneNumber(
  value: unknown,
): ToolExecutionResult<string> {
  if (typeof value !== "string")
    return qrFailure(
      "INVALID_INPUT",
      "Phone number must be text.",
      "phoneNumber",
    );
  if (hasControlCharacter(value))
    return qrFailure(
      "INVALID_INPUT",
      "Phone number must not contain control characters.",
      "phoneNumber",
    );
  if ([...value].length > maximumPhoneInputCharacters)
    return qrFailure(
      "LIMIT_EXCEEDED",
      `Phone number must not exceed ${maximumPhoneInputCharacters} characters.`,
      "phoneNumber",
    );
  const trimmed = value.trim();
  if (!trimmed)
    return qrFailure(
      "EMPTY_INPUT",
      "Enter a global phone number.",
      "phoneNumber",
    );
  if (!allowedPhonePattern.test(trimmed))
    return qrFailure(
      "INVALID_INPUT",
      "Use a leading plus sign, digits, and optional spaces, hyphens, dots, or parentheses.",
      "phoneNumber",
    );
  const digits = trimmed.slice(1).replace(visualSeparatorPattern, "");
  if (
    digits.length < minimumE164Digits ||
    digits.length > maximumE164Digits ||
    digits[0] === "0"
  )
    return qrFailure(
      "INVALID_INPUT",
      `Global E.164 numbers require ${minimumE164Digits} to ${maximumE164Digits} digits and a non-zero country code.`,
      "phoneNumber",
    );
  return { ok: true, value: `+${digits}` };
}

export function serializePhoneTel(phoneNumber: string) {
  return `tel:${phoneNumber}`;
}

export async function generatePhoneQrCode(
  input: PhoneQrGenerationInput,
  renderer?: QrCodeRenderer,
): Promise<ToolExecutionResult<PhoneQrGenerationResult>> {
  if (!input || typeof input !== "object")
    return qrFailure(
      "INVALID_INPUT",
      "The phone QR input is invalid.",
      "input",
    );
  if (input.version !== 1)
    return qrFailure(
      "UNSUPPORTED_VALUE",
      "Only phone QR input version 1 is supported.",
      "version",
    );
  const normalized = normalizeGlobalPhoneNumber(input.phoneNumber);
  if (!normalized.ok) return normalized;
  const canonicalInput = { ...input, phoneNumber: normalized.value };
  const payload = serializePhoneTel(normalized.value);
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
      normalizedPhoneNumber: normalized.value,
      payload,
      qrCode: payloadResult.value,
    },
  };
}
