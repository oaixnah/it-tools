import type { ToolExecutionResult } from "@/lib/tools/types";

import type {
  EmailQrGenerationInput,
  EmailQrGenerationResult,
} from "./email-types";
import {
  qrFailure,
  remapQrPayloadCapacityFailure,
  utf8ByteLength,
} from "./shared";
import { generateQrCode } from "./transform";
import type { QrCodeRenderer } from "./types";

export const maximumEmailRecipientBytes = 254;
export const maximumEmailSubjectBytes = 256;
export const maximumEmailBodyBytes = 2048;

const emailPattern = /^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/u;

function hasControlCharacter(value: string) {
  return [...value].some((character) => {
    const codePoint = character.codePointAt(0)!;
    return codePoint <= 0x1f || codePoint === 0x7f;
  });
}

function encodeRecipient(value: string) {
  return encodeURIComponent(value).replace(/%40/gu, "@");
}

export function serializeEmailMailto(
  input: Pick<EmailQrGenerationInput, "recipient" | "subject" | "body">,
) {
  const query: string[] = [];
  if (input.subject !== "")
    query.push(`subject=${encodeURIComponent(input.subject)}`);
  if (input.body !== "") query.push(`body=${encodeURIComponent(input.body)}`);
  return `mailto:${encodeRecipient(input.recipient)}${query.length ? `?${query.join("&")}` : ""}`;
}

function validateEmailInput(
  input: EmailQrGenerationInput,
): ToolExecutionResult<EmailQrGenerationInput> {
  if (!input || typeof input !== "object")
    return qrFailure(
      "INVALID_INPUT",
      "The email QR input is invalid.",
      "input",
    );
  if (input.version !== 1)
    return qrFailure(
      "UNSUPPORTED_VALUE",
      "Only email QR input version 1 is supported.",
      "version",
    );
  for (const [path, value] of [
    ["recipient", input.recipient],
    ["subject", input.subject],
    ["body", input.body],
  ] as const) {
    if (typeof value !== "string")
      return qrFailure("INVALID_INPUT", "Email fields must be text.", path);
    if (hasControlCharacter(value))
      return qrFailure(
        "INVALID_INPUT",
        "Email fields must not contain control characters.",
        path,
      );
  }

  const recipient = input.recipient.trim();
  if (!recipient)
    return qrFailure(
      "EMPTY_INPUT",
      "Enter a recipient email address.",
      "recipient",
    );
  if (utf8ByteLength(recipient) > maximumEmailRecipientBytes)
    return qrFailure(
      "LIMIT_EXCEEDED",
      `Recipient must not exceed ${maximumEmailRecipientBytes} UTF-8 bytes.`,
      "recipient",
    );
  if (!emailPattern.test(recipient))
    return qrFailure(
      "INVALID_INPUT",
      "Enter one valid recipient email address.",
      "recipient",
    );
  if (utf8ByteLength(input.subject) > maximumEmailSubjectBytes)
    return qrFailure(
      "LIMIT_EXCEEDED",
      `Subject must not exceed ${maximumEmailSubjectBytes} UTF-8 bytes.`,
      "subject",
    );
  if (utf8ByteLength(input.body) > maximumEmailBodyBytes)
    return qrFailure(
      "LIMIT_EXCEEDED",
      `Body must not exceed ${maximumEmailBodyBytes} UTF-8 bytes.`,
      "body",
    );
  return { ok: true, value: { ...input, recipient } };
}

export async function generateEmailQrCode(
  input: EmailQrGenerationInput,
  renderer?: QrCodeRenderer,
): Promise<ToolExecutionResult<EmailQrGenerationResult>> {
  const validated = validateEmailInput(input);
  if (!validated.ok) return validated;
  const payload = serializeEmailMailto(validated.value);
  const generated = await generateQrCode(
    {
      version: 1,
      text: payload,
      errorCorrectionLevel: validated.value.errorCorrectionLevel,
      margin: validated.value.margin,
      foreground: validated.value.foreground,
      background: validated.value.background,
    },
    renderer,
  );
  const payloadResult = remapQrPayloadCapacityFailure(generated);
  if (!payloadResult.ok) return payloadResult;
  return {
    ok: true,
    value: {
      input: validated.value,
      payload,
      qrCode: payloadResult.value,
    },
  };
}
