import { describe, expect, it, vi } from "vitest";

import { defaultQrCodeOptions } from "./transform";
import type { QrCodeRenderer } from "./types";
import {
  escapeWifiField,
  generateWifiQrCode,
  maximumWifiSsidByteLength,
  serializeWifiPayload,
} from "./wifi-transform";
import type { WifiQrGenerationInput } from "./wifi-types";

function input(
  overrides: Partial<WifiQrGenerationInput> = {},
): WifiQrGenerationInput {
  return {
    version: 1,
    ssid: "Studio Wi-Fi",
    authentication: "WPA",
    password: "correct horse",
    hidden: false,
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
    inspect: vi.fn(() => ({ version: 4, moduleCount: 33 })),
    renderSvg: vi.fn(async () => "<svg>wifi</svg>"),
    renderPngDataUrl: vi.fn(async () => "data:image/png;base64,d2lmaQ=="),
  };
}

describe("Wi-Fi QR payloads", () => {
  it("serializes open, WPA/WPA2, WEP, and hidden networks deterministically", () => {
    expect(
      serializeWifiPayload(
        input({ authentication: "nopass", password: "", hidden: true }),
      ),
    ).toBe("WIFI:T:nopass;S:Studio Wi-Fi;H:true;;");
    expect(serializeWifiPayload(input())).toBe(
      "WIFI:T:WPA;S:Studio Wi-Fi;P:correct horse;H:false;;",
    );
    expect(
      serializeWifiPayload(input({ authentication: "WEP", password: "abc" })),
    ).toBe("WIFI:T:WEP;S:Studio Wi-Fi;P:abc;H:false;;");
  });

  it("escapes every reserved Wi-Fi field character", () => {
    expect(escapeWifiField('a\\b;c,d"e:f')).toBe('a\\\\b\\;c\\,d\\"e\\:f');
    expect(
      serializeWifiPayload(
        input({
          ssid: 's\\;,"s:',
          password: 'p\\;,"p:',
        }),
      ),
    ).toBe('WIFI:T:WPA;S:s\\\\\\;\\,\\"s\\:;P:p\\\\\\;\\,\\"p\\:;H:false;;');
  });

  it("preserves Unicode and accepts the exact 32-byte SSID boundary", async () => {
    const adapter = renderer();
    const ssid = `${"网".repeat(10)}ab`;
    const result = await generateWifiQrCode(input({ ssid }), adapter);
    expect(new TextEncoder().encode(ssid)).toHaveLength(
      maximumWifiSsidByteLength,
    );
    expect(result).toMatchObject({
      ok: true,
      value: {
        payload: `WIFI:T:WPA;S:${ssid};P:correct horse;H:false;;`,
        qrCode: {
          byteLength: new TextEncoder().encode(
            `WIFI:T:WPA;S:${ssid};P:correct horse;H:false;;`,
          ).byteLength,
          qrVersion: 4,
          moduleCount: 33,
        },
      },
    });
  });

  it.each([
    [{ version: 2 }, "version", "UNSUPPORTED_VALUE"],
    [{ ssid: "" }, "ssid", "EMPTY_INPUT"],
    [{ ssid: "x".repeat(33) }, "ssid", "LIMIT_EXCEEDED"],
    [{ authentication: "SAE" }, "authentication", "INVALID_INPUT"],
    [
      { authentication: "nopass", password: "unexpected" },
      "password",
      "INVALID_INPUT",
    ],
    [{ authentication: "WPA", password: "" }, "password", "EMPTY_INPUT"],
    [{ authentication: "WEP", password: "" }, "password", "EMPTY_INPUT"],
    [{ hidden: "yes" }, "hidden", "INVALID_INPUT"],
    [{ margin: -1 }, "margin", "INVALID_INPUT"],
    [{ foreground: "#fff" }, "foreground", "INVALID_INPUT"],
  ])(
    "returns stable errors for invalid input %#",
    async (overrides, path, code) => {
      const result = await generateWifiQrCode(
        input(overrides as Partial<WifiQrGenerationInput>),
        renderer(),
      );
      expect(result).toMatchObject({ ok: false, error: { path, code } });
    },
  );

  it("maps QR capacity failures to the serialized payload", async () => {
    const adapter = renderer();
    adapter.inspect.mockImplementation(() => {
      throw new Error("too large");
    });
    await expect(generateWifiQrCode(input(), adapter)).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "payload" },
    });
  });

  it("preserves renderer failures as output errors", async () => {
    const adapter = renderer();
    adapter.renderSvg.mockRejectedValue(new Error("render failed"));
    await expect(generateWifiQrCode(input(), adapter)).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "output" },
    });
  });
});
