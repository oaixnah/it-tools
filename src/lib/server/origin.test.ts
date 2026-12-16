import { describe, expect, it } from "vitest";

import { hasTrustedOrigin } from "./origin";

function request(headers: Record<string, string>) {
  return new Request("https://tools.example/api", {
    method: "POST",
    headers,
  });
}

describe("server origin validation", () => {
  it("accepts the exact trusted origin with same-origin or no fetch metadata", () => {
    expect(
      hasTrustedOrigin(
        request({
          Origin: "https://tools.example",
          "Sec-Fetch-Site": "same-origin",
        }),
        "https://tools.example",
      ),
    ).toBe(true);
    expect(
      hasTrustedOrigin(request({ Origin: "https://tools.example" }), {
        origin: "https://tools.example",
      }),
    ).toBe(true);
  });

  it("rejects missing, mismatched, and cross-site requests by default", () => {
    expect(hasTrustedOrigin(request({}), "https://tools.example")).toBe(false);
    expect(
      hasTrustedOrigin(
        request({ Origin: "https://attacker.example" }),
        "https://tools.example",
      ),
    ).toBe(false);
    expect(
      hasTrustedOrigin(
        request({
          Origin: "https://tools.example",
          "Sec-Fetch-Site": "cross-site",
        }),
        "https://tools.example",
      ),
    ).toBe(false);
  });

  it("expresses existing origin policy differences through options", () => {
    expect(
      hasTrustedOrigin(request({}), {
        origin: "https://tools.example",
        requireOrigin: false,
      }),
    ).toBe(true);
    expect(
      hasTrustedOrigin(request({ Origin: "https://tools.example" }), {
        origin: "https://tools.example",
        allowMissingFetchSite: false,
      }),
    ).toBe(false);
  });
});
