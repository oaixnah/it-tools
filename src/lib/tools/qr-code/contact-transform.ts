import type { ToolExecutionResult } from "@/lib/tools/types";

import {
  foldStructuredContentLine,
  normalizeStructuredText,
  qrFailure,
  remapQrPayloadCapacityFailure,
} from "./shared";
import { generateQrCode } from "./transform";
import type {
  ContactAddress,
  ContactQrGenerationInput,
  ContactQrGenerationResult,
} from "./contact-types";
import type { QrCodeRenderer } from "./types";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
function isContactAddress(value: unknown): value is ContactAddress {
  if (!value || typeof value !== "object") return false;
  const address = value as Partial<ContactAddress>;
  return (
    typeof address.street === "string" &&
    typeof address.locality === "string" &&
    typeof address.region === "string" &&
    typeof address.postalCode === "string" &&
    typeof address.country === "string"
  );
}

function hasControlCharacter(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0)!;
    return codePoint <= 0x1f || codePoint === 0x7f;
  });
}

export function escapeVcardText(value: string) {
  return normalizeStructuredText(value)
    .replace(/\\/gu, "\\\\")
    .replace(/\n/gu, "\\n")
    .replace(/;/gu, "\\;")
    .replace(/,/gu, "\\,");
}

export function foldVcardLine(line: string) {
  return foldStructuredContentLine(line);
}

function hasAddress(address: ContactAddress) {
  return Object.values(address).some((value) => value.trim() !== "");
}

export function serializeContactVcard(input: ContactQrGenerationInput) {
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${escapeVcardText(input.familyName)};${escapeVcardText(input.givenName)};;;`,
    `FN:${escapeVcardText(input.displayName)}`,
  ];

  if (input.organization.trim()) {
    lines.push(`ORG:${escapeVcardText(input.organization)}`);
  }
  if (input.phone.trim()) {
    lines.push(`TEL:${normalizeStructuredText(input.phone)}`);
  }
  if (input.email.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET:${normalizeStructuredText(input.email)}`);
  }
  if (hasAddress(input.address)) {
    lines.push(
      `ADR:;;${escapeVcardText(input.address.street)};${escapeVcardText(input.address.locality)};${escapeVcardText(input.address.region)};${escapeVcardText(input.address.postalCode)};${escapeVcardText(input.address.country)}`,
    );
  }
  if (input.url.trim()) {
    lines.push(`URL:${normalizeStructuredText(input.url)}`);
  }
  lines.push("END:VCARD");
  return `${lines.map(foldVcardLine).join("\r\n")}\r\n`;
}

function validateContactInput(
  input: ContactQrGenerationInput,
): ToolExecutionResult<ContactQrGenerationInput> {
  if (input.version !== 1) {
    return qrFailure(
      "UNSUPPORTED_VALUE",
      "Only contact QR input version 1 is supported.",
      "version",
    );
  }
  const textFields: Array<[keyof ContactQrGenerationInput, unknown]> = [
    ["displayName", input.displayName],
    ["familyName", input.familyName],
    ["givenName", input.givenName],
    ["organization", input.organization],
    ["phone", input.phone],
    ["email", input.email],
    ["url", input.url],
  ];
  for (const [path, value] of textFields) {
    if (typeof value !== "string") {
      return qrFailure("INVALID_INPUT", "Contact fields must be text.", path);
    }
  }
  if (!isContactAddress(input.address)) {
    return qrFailure(
      "INVALID_INPUT",
      "Address fields must be text.",
      "address",
    );
  }
  if (input.displayName.trim() === "") {
    return qrFailure("EMPTY_INPUT", "Enter a display name.", "displayName");
  }
  if (input.phone.trim() && hasControlCharacter(input.phone)) {
    return qrFailure(
      "INVALID_INPUT",
      "Phone number must not contain control characters.",
      "phone",
    );
  }
  if (input.email.trim() && !emailPattern.test(input.email.trim())) {
    return qrFailure("INVALID_INPUT", "Enter a valid email address.", "email");
  }
  if (input.url.trim()) {
    if (hasControlCharacter(input.url)) {
      return qrFailure(
        "INVALID_INPUT",
        "Enter an absolute HTTP(S) URL.",
        "url",
      );
    }
    try {
      const parsed = new URL(input.url.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("Unsupported protocol");
      }
    } catch {
      return qrFailure(
        "INVALID_INPUT",
        "Enter an absolute HTTP(S) URL.",
        "url",
      );
    }
  }
  return { ok: true, value: input };
}

export async function generateContactQrCode(
  input: ContactQrGenerationInput,
  renderer?: QrCodeRenderer,
): Promise<ToolExecutionResult<ContactQrGenerationResult>> {
  const validated = validateContactInput(input);
  if (!validated.ok) return validated;

  const payload = serializeContactVcard(input);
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
    value: { input, payload, qrCode: payloadResult.value },
  };
}
