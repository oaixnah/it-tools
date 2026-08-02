import { describe, expect, it } from "vitest";

import { isPublicAuthRoute, withPrivateNoStore } from "./public-routes";

describe("public Better Auth route boundary", () => {
  it.each([
    ["POST", "/api/auth/sign-in/magic-link"],
    ["POST", "/api/auth/sign-in/social"],
    ["GET", "/api/auth/magic-link/verify"],
    ["GET", "/api/auth/callback/github"],
    ["POST", "/api/auth/sign-out"],
    ["POST", "/api/auth/revoke-sessions"],
  ])("allows the required %s %s flow", (method, pathname) => {
    expect(isPublicAuthRoute(method, pathname)).toBe(true);
  });

  it.each([
    ["GET", "/api/auth/get-session"],
    ["GET", "/api/auth/list-sessions"],
    ["POST", "/api/auth/revoke-session"],
    ["POST", "/api/auth/update-user"],
    ["POST", "/api/auth/sign-in/email"],
  ])(
    "blocks identity- or token-bearing %s %s endpoints",
    (method, pathname) => {
      expect(isPublicAuthRoute(method, pathname)).toBe(false);
    },
  );

  it("wraps immutable redirects without dropping multiple session cookies", () => {
    const headers = new Headers();
    headers.append("Set-Cookie", "first=1; HttpOnly");
    headers.append("Set-Cookie", "second=2; HttpOnly");
    const response = withPrivateNoStore(
      new Response(null, { status: 302, headers }),
    );
    expect(response.status).toBe(302);
    expect(response.headers.get("cache-control")).toBe(
      "private, no-store, max-age=0",
    );
    expect(response.headers.getSetCookie()).toEqual([
      "first=1; HttpOnly",
      "second=2; HttpOnly",
    ]);
  });
});
