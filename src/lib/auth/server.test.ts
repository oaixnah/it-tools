import { describe, expect, it } from "vitest";

import { resolveAuthenticationMethod } from "./server";

describe("auth session method resolution", () => {
  it.each([
    ["/magic-link/verify", "email-magic-link"],
    ["/callback/github", "github-oauth"],
    ["/oauth2/callback/github", "github-oauth"],
    ["/passkey/verify-authentication", "passkey"],
  ])("maps %s to %s", (path, expected) => {
    expect(resolveAuthenticationMethod(path)).toBe(expected);
  });

  it("fails closed for an unapproved session creation path", () => {
    expect(resolveAuthenticationMethod("/sign-in/email")).toBeNull();
    expect(resolveAuthenticationMethod(undefined)).toBeNull();
  });
});
