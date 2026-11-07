import { describe, expect, it } from "vitest";

import { generateWebAppManifest, webAppManifestLimits } from "./transform";
import type { WebAppManifestRequest } from "./types";

function request(
  patch: Partial<WebAppManifestRequest> = {},
): WebAppManifestRequest {
  return {
    version: 1,
    name: "Local Tools",
    shortName: "Tools",
    description: "Private utilities",
    id: "/tools/",
    startUrl: "/tools/?source=installed",
    scope: "/tools/",
    display: "standalone",
    orientation: "any",
    direction: "auto",
    language: "en-US",
    themeColor: "#336699",
    backgroundColor: "#ffffff",
    includeStandardIcons: true,
    ...patch,
  };
}

describe("generateWebAppManifest", () => {
  it("generates stable JSON with standard any and maskable icons", () => {
    const result = generateWebAppManifest(request());
    expect(result.ok).toBe(true);
    if (!result.ok) return;

    expect(result.value).toMatchObject({
      schemaVersion: 1,
      fileName: "manifest.webmanifest",
      iconCount: 3,
      htmlLink: '<link rel="manifest" href="/manifest.webmanifest">',
      manifest: {
        name: "Local Tools",
        short_name: "Tools",
        id: "/tools/",
        start_url: "/tools/?source=installed",
        scope: "/tools/",
        lang: "en-US",
        theme_color: "#336699",
        background_color: "#FFFFFF",
      },
    });
    expect(result.value.manifest.icons).toEqual([
      expect.objectContaining({ sizes: "192x192", purpose: "any" }),
      expect.objectContaining({ sizes: "512x512", purpose: "any" }),
      expect.objectContaining({ sizes: "512x512", purpose: "maskable" }),
    ]);
    expect(JSON.parse(result.value.json)).toEqual(result.value.manifest);
    expect(result.value.json.endsWith("\n")).toBe(true);
  });

  it("omits empty optional fields and icons", () => {
    const result = generateWebAppManifest(
      request({ description: "  ", language: "", includeStandardIcons: false }),
    );
    expect(result.ok && result.value.manifest).toEqual({
      name: "Local Tools",
      short_name: "Tools",
      id: "/tools/",
      start_url: "/tools/?source=installed",
      scope: "/tools/",
      display: "standalone",
      orientation: "any",
      dir: "auto",
      theme_color: "#336699",
      background_color: "#FFFFFF",
    });
    expect(result.ok && result.value.iconCount).toBe(0);
  });

  it.each([
    ["name", { name: "" }],
    ["shortName", { shortName: "\0bad" }],
    ["name", { name: "x".repeat(webAppManifestLimits.nameCharacters + 1) }],
    [
      "shortName",
      { shortName: "x".repeat(webAppManifestLimits.shortNameCharacters + 1) },
    ],
    [
      "description",
      {
        description: "x".repeat(webAppManifestLimits.descriptionCharacters + 1),
      },
    ],
    ["id", { id: "https://example.com/app" }],
    ["id", { id: "//example.com/app" }],
    ["id", { id: "/app?id=1" }],
    ["startUrl", { startUrl: "/outside/" }],
    ["startUrl", { startUrl: "/tools/#fragment" }],
    ["scope", { scope: "/tools" }],
    ["scope", { scope: "/tools/?query=1" }],
    ["language", { language: "en_US" }],
    ["themeColor", { themeColor: "red" }],
    ["backgroundColor", { backgroundColor: "#fff" }],
    ["display", { display: "window-controls-overlay" }],
    ["orientation", { orientation: "portrait-primary" }],
    ["direction", { direction: "sideways" }],
  ] as const)("rejects invalid %s input", (path, patch) => {
    const result = generateWebAppManifest(
      request(patch as Partial<WebAppManifestRequest>),
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: "INVALID_INPUT", path },
    });
  });

  it("supports every constrained display, orientation, and direction value", () => {
    for (const display of [
      "standalone",
      "minimal-ui",
      "fullscreen",
      "browser",
    ] as const) {
      for (const orientation of ["any", "portrait", "landscape"] as const) {
        for (const direction of ["auto", "ltr", "rtl"] as const) {
          expect(
            generateWebAppManifest(request({ display, orientation, direction }))
              .ok,
          ).toBe(true);
        }
      }
    }
  });
});
