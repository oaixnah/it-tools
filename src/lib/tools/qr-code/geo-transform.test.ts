import { describe, expect, it, vi } from "vitest";

import type { GeoQrGenerationInput } from "./geo-types";
import {
  generateGeoQrCode,
  maximumGeoCoordinateCharacters,
  maximumGeoLabelBytes,
  normalizeGeoCoordinate,
  serializeGeoUri,
} from "./geo-transform";
import { defaultQrCodeOptions } from "./transform";
import type { QrCodeRenderer } from "./types";

function input(
  overrides: Partial<GeoQrGenerationInput> = {},
): GeoQrGenerationInput {
  return {
    version: 1,
    latitude: "31.230400",
    longitude: "121.473700",
    label: "People's Square 上海",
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
    renderSvg: vi.fn(async () => "<svg>geo</svg>"),
    renderPngDataUrl: vi.fn(async () => "data:image/png;base64,Z2Vv"),
  };
}

describe("Geo QR URI payloads", () => {
  it.each([
    ["31.230400", "latitude", "31.2304"],
    ["+121.473700", "longitude", "121.4737"],
    ["-0.000000", "latitude", "0"],
    ["-90", "latitude", "-90"],
    ["180.000000", "longitude", "180"],
  ] as const)("normalizes %s %s to %s", (source, kind, expected) => {
    expect(normalizeGeoCoordinate(source, kind)).toEqual({
      ok: true,
      value: expected,
    });
  });

  it("serializes unlabeled and encoded labeled geo URIs deterministically", () => {
    expect(serializeGeoUri("31.2304", "121.4737")).toBe("geo:31.2304,121.4737");
    expect(serializeGeoUri("31.2304", "121.4737", "People's Square 上海")).toBe(
      "geo:31.2304,121.4737?q=31.2304%2C121.4737%28People%27s%20Square%20%E4%B8%8A%E6%B5%B7%29",
    );
  });

  it.each([
    ["", "latitude", "EMPTY_INPUT"],
    ["91", "latitude", "INVALID_INPUT"],
    ["-180.000001", "longitude", "INVALID_INPUT"],
    ["1e2", "longitude", "INVALID_INPUT"],
    ["01.5", "latitude", "INVALID_INPUT"],
    [".5", "latitude", "INVALID_INPUT"],
    ["1.", "latitude", "INVALID_INPUT"],
    ["1.1234567", "latitude", "INVALID_INPUT"],
    ["12\n", "latitude", "INVALID_INPUT"],
    [
      "1".repeat(maximumGeoCoordinateCharacters + 1),
      "longitude",
      "LIMIT_EXCEEDED",
    ],
  ] as const)("rejects invalid %s %s", (value, kind, code) => {
    expect(normalizeGeoCoordinate(value, kind)).toMatchObject({
      ok: false,
      error: { code, path: kind },
    });
  });

  it("generates a canonical labeled payload and QR artifact", async () => {
    const adapter = renderer();
    const result = await generateGeoQrCode(input(), adapter);
    expect(result).toMatchObject({
      ok: true,
      value: {
        input: {
          latitude: "31.2304",
          longitude: "121.4737",
          label: "People's Square 上海",
        },
        normalizedLatitude: "31.2304",
        normalizedLongitude: "121.4737",
        qrCode: { qrVersion: 4, moduleCount: 33 },
      },
    });
    expect(adapter.renderSvg).toHaveBeenCalledWith(
      "geo:31.2304,121.4737?q=31.2304%2C121.4737%28People%27s%20Square%20%E4%B8%8A%E6%B5%B7%29",
      expect.objectContaining({ errorCorrectionLevel: "M", scale: 8 }),
    );
  });

  it("accepts a label at the exact UTF-8 byte limit", async () => {
    await expect(
      generateGeoQrCode(
        input({ label: "a".repeat(maximumGeoLabelBytes) }),
        renderer(),
      ),
    ).resolves.toMatchObject({
      ok: true,
      value: { input: { label: "a".repeat(maximumGeoLabelBytes) } },
    });
  });

  it.each([
    [{ version: 2 }, "version", "UNSUPPORTED_VALUE"],
    [{ label: `界`.repeat(maximumGeoLabelBytes) }, "label", "LIMIT_EXCEEDED"],
    [{ label: "unsafe\0label" }, "label", "INVALID_INPUT"],
    [{ margin: 17 }, "margin", "INVALID_INPUT"],
    [{ foreground: "bad" }, "foreground", "INVALID_INPUT"],
  ])(
    "returns stable input and appearance errors %#",
    async (overrides, path, code) => {
      await expect(
        generateGeoQrCode(
          input(overrides as Partial<GeoQrGenerationInput>),
          renderer(),
        ),
      ).resolves.toMatchObject({ ok: false, error: { path, code } });
    },
  );

  it("preserves capacity and renderer errors", async () => {
    const capacity = renderer();
    capacity.inspect.mockImplementation(() => {
      throw new Error("too large");
    });
    await expect(generateGeoQrCode(input(), capacity)).resolves.toMatchObject({
      ok: false,
      error: { code: "LIMIT_EXCEEDED", path: "payload" },
    });
    const failed = renderer();
    failed.renderSvg.mockRejectedValue(new Error("failed"));
    await expect(generateGeoQrCode(input(), failed)).resolves.toMatchObject({
      ok: false,
      error: { code: "INTERNAL_ERROR", path: "output" },
    });
  });
});
