import type { ToolError, ToolExecutionResult } from "@/lib/tools/types";

import { generateQrCode } from "./transform";
import type {
  ContactAddress,
  ContactQrGenerationInput,
  ContactQrGenerationResult,
} from "./contact-types";
import type { QrCodeRenderer } from "./types";

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/u;
const maximumVcardPhysicalLineBytes = 75;

function failure(
  code: ToolError["code"],
  message: string,
  path: string,
): ToolExecutionResult<never> {
  return { ok: false, error: { code, message, path } };
}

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

function normalizeText(value: string) {
  return value.trim().replace(/\r\n?|\n/gu, "\n");
}

function hasControlCharacter(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0)!;
    return codePoint <= 0x1f || codePoint === 0x7f;
  });
}

export function escapeVcardText(value: string) {
  return normalizeText(value)
    .replace(/\\/gu, "\\\\")
    .replace(/\n/gu, "\\n")
    .replace(/;/gu, "\\;")
    .replace(/,/gu, "\\,");
}

function utf8ByteLength(value: string) {
  return new TextEncoder().encode(value).byteLength;
}

export function foldVcardLine(line: string) {
  if (utf8ByteLength(line) <= maximumVcardPhysicalLineBytes) return line;

  const chunks: string[] = [];
  let chunk = "";
  let limit = maximumVcardPhysicalLineBytes;
  for (const character of line) {
    if (chunk && utf8ByteLength(chunk + character) > limit) {
      chunks.push(chunk);
      chunk = character;
      limit = maximumVcardPhysicalLineBytes - 1;
    } else {
      chunk += character;
    }
  }
  if (chunk) chunks.push(chunk);
  return chunks.join("\r\n ");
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
    lines.push(`TEL:${normalizeText(input.phone)}`);
  }
  if (input.email.trim()) {
    lines.push(`EMAIL;TYPE=INTERNET:${normalizeText(input.email)}`);
  }
  if (hasAddress(input.address)) {
    lines.push(
      `ADR:;;${escapeVcardText(input.address.street)};${escapeVcardText(input.address.locality)};${escapeVcardText(input.address.region)};${escapeVcardText(input.address.postalCode)};${escapeVcardText(input.address.country)}`,
    );
  }
  if (input.url.trim()) {
    lines.push(`URL:${normalizeText(input.url)}`);
  }
  lines.push("END:VCARD");
  return `${lines.map(foldVcardLine).join("\r\n")}\r\n`;
}

function validateContactInput(
  input: ContactQrGenerationInput,
): ToolExecutionResult<ContactQrGenerationInput> {
  if (input.version !== 1) {
    return failure(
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
      return failure("INVALID_INPUT", "Contact fields must be text.", path);
    }
  }
  if (!isContactAddress(input.address)) {
    return failure("INVALID_INPUT", "Address fields must be text.", "address");
  }
  if (input.displayName.trim() === "") {
    return failure("EMPTY_INPUT", "Enter a display name.", "displayName");
  }
  if (input.phone.trim() && hasControlCharacter(input.phone)) {
    return failure(
      "INVALID_INPUT",
      "Phone number must not contain control characters.",
      "phone",
    );
  }
  if (input.email.trim() && !emailPattern.test(input.email.trim())) {
    return failure("INVALID_INPUT", "Enter a valid email address.", "email");
  }
  if (input.url.trim()) {
    if (hasControlCharacter(input.url)) {
      return failure("INVALID_INPUT", "Enter an absolute HTTP(S) URL.", "url");
    }
    try {
      const parsed = new URL(input.url.trim());
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        throw new Error("Unsupported protocol");
      }
    } catch {
      return failure("INVALID_INPUT", "Enter an absolute HTTP(S) URL.", "url");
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
  if (!generated.ok) {
    if (
      generated.error.code === "LIMIT_EXCEEDED" &&
      generated.error.path === "text"
    ) {
      return {
        ok: false,
        error: { ...generated.error, path: "payload" },
      };
    }
    return generated;
  }
  return {
    ok: true,
    value: { input, payload, qrCode: generated.value },
  };
}
