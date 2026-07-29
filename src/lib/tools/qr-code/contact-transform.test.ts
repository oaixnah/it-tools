import { describe, expect, it, vi } from "vitest";

import { defaultQrCodeOptions } from "./transform";
import {
  escapeVcardText,
  foldVcardLine,
  generateContactQrCode,
  serializeContactVcard,
} from "./contact-transform";
import type { ContactQrGenerationInput } from "./contact-types";
import type { QrCodeRenderer } from "./types";

function input(
  overrides: Partial<ContactQrGenerationInput> = {},
): ContactQrGenerationInput {
  return {
    version: 1,
    displayName: "Ada Lovelace",
    familyName: "Lovelace",
    givenName: "Ada",
    organization: "Analytical Engines",
    phone: "+44 20 7946 0958",
    email: "ada@example.com",
    address: {
      street: "12 St James's Square",
      locality: "London",
      region: "",
      postalCode: "SW1Y 4LB",
      country: "United Kingdom",
    },
    url: "https://example.com/ada",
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
    inspect: vi.fn(() => ({ version: 8, moduleCount: 49 })),
    renderSvg: vi.fn(async () => "<svg>contact</svg>"),
    renderPngDataUrl: vi.fn(async () => "data:image/png;base64,Y29udGFjdA=="),
  };
}

describe("Contact QR vCard payloads", () => {
  it("serializes all supported fields in deterministic vCard 3.0 order", () => {
    expect(serializeContactVcard(input())).toBe(
      [
        "BEGIN:VCARD",
        "VERSION:3.0",
        "N:Lovelace;Ada;;;",
        "FN:Ada Lovelace",
        "ORG:Analytical Engines",
        "TEL:+44 20 7946 0958",
        "EMAIL;TYPE=INTERNET:ada@example.com",
        "ADR:;;12 St James's Square;London;;SW1Y 4LB;United Kingdom",
        "URL:https://example.com/ada",
        "END:VCARD",
        "",
      ].join("\r\n"),
    );
  });

  it("trims and omits empty optional fields while preserving required N", () => {
    const payload = serializeContactVcard(
      input({
        displayName: "  单名  ",
        familyName: "",
        givenName: "",
        organization: " ",
        phone: "",
        email: " ",
        address: {
          street: "",
          locality: "",
          region: "",
          postalCode: "",
          country: "",
        },
        url: "",
      }),
    );
    expect(payload).toBe(
      "BEGIN:VCARD\r\nVERSION:3.0\r\nN:;;;;\r\nFN:单名\r\nEND:VCARD\r\n",
    );
  });

  it("escapes Unicode text, newlines, slashes, commas, and semicolons", () => {
    expect(escapeVcardText(" 研究\\实验室,\r\n上海;中国 ")).toBe(
      "研究\\\\实验室\\,\\n上海\\;中国",
    );
    expect(
      serializeContactVcard(
        input({
          displayName: "王,小明",
          organization: "研究院;实验室",
          address: {
            street: "一号路, 2号",
            locality: "上海",
            region: "",
            postalCode: "",
            country: "中国",
          },
        }),
      ),
    ).toContain("FN:王\\,小明\r\nORG:研究院\\;实验室");
  });

  it("folds long lines at UTF-8 character boundaries and 75-byte limits", () => {
    const line = `FN:${"界".repeat(30)}`;
    const folded = foldVcardLine(line);
    const physicalLines = folded.split("\r\n");
    expect(physicalLines).toHaveLength(2);
    expect(
      physicalLines.every(
        (part) => new TextEncoder().encode(part).byteLength <= 75,
      ),
    ).toBe(true);
    expect(folded.replace(/\r\n /gu, "")).toBe(line);
  });

  it.each([
    [{ version: 2 }, "version", "UNSUPPORTED_VALUE"],
    [{ displayName: " " }, "displayName", "EMPTY_INPUT"],
    [{ phone: "123\n456" }, "phone", "INVALID_INPUT"],
    [{ email: "not-an-email" }, "email", "INVALID_INPUT"],
    [{ url: "/relative" }, "url", "INVALID_INPUT"],
    [{ url: "mailto:ada@example.com" }, "url", "INVALID_INPUT"],
    [{ url: "https://example.com/\npath" }, "url", "INVALID_INPUT"],
    [{ address: null }, "address", "INVALID_INPUT"],
    [{ margin: 17 }, "margin", "INVALID_INPUT"],
  ])(
    "returns stable errors for invalid input %#",
    async (overrides, path, code) => {
      const result = await generateContactQrCode(
        input(overrides as Partial<ContactQrGenerationInput>),
        renderer(),
      );
      expect(result).toMatchObject({ ok: false, error: { path, code } });
    },
  );

  it("passes the vCard to the shared renderer and maps capacity failures", async () => {
    const adapter = renderer();
    const result = await generateContactQrCode(input(), adapter);
    expect(result).toMatchObject({
      ok: true,
      value: {
        qrCode: { qrVersion: 8, moduleCount: 49 },
      },
    });
    expect(adapter.renderSvg).toHaveBeenCalledWith(
      expect.stringContaining("VERSION:3.0\r\n"),
      expect.objectContaining({ errorCorrectionLevel: "M", scale: 8 }),
    );

    adapter.inspect.mockImplementation(() => {
      throw new Error("too large");
    });
    await expect(
      generateContactQrCode(input(), adapter),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "payload" },
    });
  });

  it("preserves renderer failures as output errors", async () => {
    const adapter = renderer();
    adapter.renderSvg.mockRejectedValue(new Error("render failed"));
    await expect(
      generateContactQrCode(input(), adapter),
    ).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "output" },
    });
  });
});
