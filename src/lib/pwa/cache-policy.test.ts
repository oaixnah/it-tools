import { describe, expect, it } from "vitest";

import { isCacheableAppRequest, isStaticAppAsset } from "./cache-policy";

describe("PWA cache policy", () => {
  it("accepts only same-origin unauthenticated GET app requests", () => {
    expect(
      isCacheableAppRequest({
        method: "GET",
        sameOrigin: true,
        pathname: "/en/tools/json-formatter",
      }),
    ).toBe(true);
    expect(
      isCacheableAppRequest({
        method: "POST",
        sameOrigin: true,
        pathname: "/en/tools/json-formatter",
      }),
    ).toBe(false);
    expect(
      isCacheableAppRequest({
        method: "GET",
        sameOrigin: false,
        pathname: "/en/tools/json-formatter",
      }),
    ).toBe(false);
    expect(
      isCacheableAppRequest({
        method: "GET",
        sameOrigin: true,
        pathname: "/en/tools/json-formatter",
        hasAuthorization: true,
      }),
    ).toBe(false);
  });

  it("never caches API routes", () => {
    expect(
      isCacheableAppRequest({
        method: "GET",
        sameOrigin: true,
        pathname: "/api",
      }),
    ).toBe(false);
    expect(
      isCacheableAppRequest({
        method: "GET",
        sameOrigin: true,
        pathname: "/api/account/history",
      }),
    ).toBe(false);
  });

  it("recognizes only application-owned static assets", () => {
    expect(isStaticAppAsset("/_next/static/chunks/app.js")).toBe(true);
    expect(isStaticAppAsset("/icons/icon-192.png")).toBe(true);
    expect(isStaticAppAsset("/workers/schema.worker.js")).toBe(true);
    expect(isStaticAppAsset("/en/manifest.webmanifest")).toBe(true);
    expect(isStaticAppAsset("/uploads/user.json")).toBe(false);
  });
});
