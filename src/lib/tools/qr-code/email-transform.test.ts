import { describe, expect, it, vi } from "vitest";

import type { EmailQrGenerationInput } from "./email-types";
import {
  generateEmailQrCode,
  maximumEmailBodyBytes,
  maximumEmailRecipientBytes,
  maximumEmailSubjectBytes,
  serializeEmailMailto,
} from "./email-transform";
import { defaultQrCodeOptions } from "./transform";
import type { QrCodeRenderer } from "./types";

function input(
  overrides: Partial<EmailQrGenerationInput> = {},
): EmailQrGenerationInput {
  return {
    version: 1,
    recipient: "ada@example.com",
    subject: "Project update",
    body: "Please review section 2.",
    ...defaultQrCodeOptions,
    ...overrides,
  };
}

function renderer(): QrCodeRenderer & {
  inspect: ReturnType<typeof vi.fn>;
  renderSvg: ReturnType<typeof vi.fn>;
  renderPngDataUrl: ReturnType<typeof vi.fn>;
} {
  return {
    inspect: vi.fn(() => ({ version: 5, moduleCount: 37 })),
    renderSvg: vi.fn(async () => "<svg>email</svg>"),
    renderPngDataUrl: vi.fn(async () => "data:image/png;base64,ZW1haWw="),
  };
}

describe("Email QR mailto payloads", () => {
  it("serializes a deterministic mailto URI with fixed query order", () => {
    expect(serializeEmailMailto(input())).toBe(
      "mailto:ada@example.com?subject=Project%20update&body=Please%20review%20section%202.",
    );
    expect(
      serializeEmailMailto(
        input({
          recipient: "用户@例子.公司",
          subject: "状态 & 计划",
          body: "查看? #2",
        }),
      ),
    ).toBe(
      "mailto:%E7%94%A8%E6%88%B7@%E4%BE%8B%E5%AD%90.%E5%85%AC%E5%8F%B8?subject=%E7%8A%B6%E6%80%81%20%26%20%E8%AE%A1%E5%88%92&body=%E6%9F%A5%E7%9C%8B%3F%20%232",
    );
  });

  it("omits empty optional fields without leaving query separators", () => {
    expect(serializeEmailMailto(input({ subject: "", body: "" }))).toBe(
      "mailto:ada@example.com",
    );
    expect(serializeEmailMailto(input({ subject: "", body: "Hello" }))).toBe(
      "mailto:ada@example.com?body=Hello",
    );
  });

  it.each([
    [{ version: 2 }, "version", "UNSUPPORTED_VALUE"],
    [{ recipient: " " }, "recipient", "EMPTY_INPUT"],
    [{ recipient: "ada.example.com" }, "recipient", "INVALID_INPUT"],
    [
      { recipient: "a@example.com,b@example.com" },
      "recipient",
      "INVALID_INPUT",
    ],
    [
      { recipient: "a@example.com\nBcc:b@example.com" },
      "recipient",
      "INVALID_INPUT",
    ],
    [{ subject: "hello\rworld" }, "subject", "INVALID_INPUT"],
    [{ body: "hello\0world" }, "body", "INVALID_INPUT"],
    [
      { recipient: `a@${"x".repeat(maximumEmailRecipientBytes)}.com` },
      "recipient",
      "LIMIT_EXCEEDED",
    ],
    [
      { subject: "界".repeat(maximumEmailSubjectBytes) },
      "subject",
      "LIMIT_EXCEEDED",
    ],
    [{ body: "界".repeat(maximumEmailBodyBytes) }, "body", "LIMIT_EXCEEDED"],
  ])(
    "returns stable errors for invalid input %#",
    async (overrides, path, code) => {
      await expect(
        generateEmailQrCode(
          input(overrides as Partial<EmailQrGenerationInput>),
          renderer(),
        ),
      ).resolves.toMatchObject({ ok: false, error: { path, code } });
    },
  );

  it("trims the recipient and passes the canonical payload to the renderer", async () => {
    const adapter = renderer();
    const result = await generateEmailQrCode(
      input({ recipient: "  ada@example.com  " }),
      adapter,
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        input: { recipient: "ada@example.com" },
        qrCode: { qrVersion: 5, moduleCount: 37 },
      },
    });
    expect(adapter.renderSvg).toHaveBeenCalledWith(
      "mailto:ada@example.com?subject=Project%20update&body=Please%20review%20section%202.",
      expect.objectContaining({ errorCorrectionLevel: "M", scale: 8 }),
    );
  });

  it("maps capacity and renderer failures to stable payload and output paths", async () => {
    const capacity = renderer();
    capacity.inspect.mockImplementation(() => {
      throw new Error("too large");
    });
    await expect(generateEmailQrCode(input(), capacity)).resolves.toMatchObject(
      { ok: false, error: { code: "LIMIT_EXCEEDED", path: "payload" } },
    );

    const failed = renderer();
    failed.renderSvg.mockRejectedValue(new Error("render failed"));
    await expect(generateEmailQrCode(input(), failed)).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "output" },
    });
  });
});
