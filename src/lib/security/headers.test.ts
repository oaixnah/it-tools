import { describe, expect, it } from "vitest";

import {
  buildContentSecurityPolicy,
  createSecurityHeaders,
  readContentSecurityPolicyMode,
} from "./headers";

function headerValue(
  headers: ReturnType<typeof createSecurityHeaders>,
  key: string,
) {
  return headers.find((header) => header.key === key)?.value;
}

describe("security headers", () => {
  it("defaults the content security policy to report-only", () => {
    const headers = createSecurityHeaders();

    expect(readContentSecurityPolicyMode(undefined)).toBe("report-only");
    expect(
      headerValue(headers, "Content-Security-Policy-Report-Only"),
    ).toContain("object-src 'none'");
    expect(headerValue(headers, "Content-Security-Policy")).toBeUndefined();
    expect(headerValue(headers, "X-Content-Type-Options")).toBe("nosniff");
    expect(headerValue(headers, "Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    );
    expect(headerValue(headers, "X-Frame-Options")).toBe("DENY");
    expect(headerValue(headers, "Permissions-Policy")).toContain("camera=()");
    expect(headerValue(headers, "Permissions-Policy")).toContain(
      "clipboard-read=(self)",
    );
    expect(headerValue(headers, "Permissions-Policy")).toContain(
      "clipboard-write=(self)",
    );
    expect(headerValue(headers, "Strict-Transport-Security")).toBeUndefined();
  });

  it("switches between report-only, enforce, and off", () => {
    expect(
      headerValue(
        createSecurityHeaders({ cspMode: "enforce" }),
        "Content-Security-Policy",
      ),
    ).toContain("default-src 'self'");
    expect(
      headerValue(
        createSecurityHeaders({ cspMode: "enforce" }),
        "Content-Security-Policy-Report-Only",
      ),
    ).toBeUndefined();
    expect(
      headerValue(
        createSecurityHeaders({ cspMode: "off" }),
        "Content-Security-Policy",
      ),
    ).toBeUndefined();
    expect(
      headerValue(
        createSecurityHeaders({ cspMode: "off" }),
        "Content-Security-Policy-Report-Only",
      ),
    ).toBeUndefined();
  });

  it("rejects unknown content security policy modes", () => {
    expect(() => readContentSecurityPolicyMode("on")).toThrow(
      /IT_TOOLS_CSP_MODE must be one of/u,
    );
  });

  it("allows Cloudflare Turnstile only when enabled", () => {
    const disabled = buildContentSecurityPolicy(false);
    expect(disabled).not.toContain("challenges.cloudflare.com");
    expect(disabled).toContain("frame-src 'none'");

    const enabled = buildContentSecurityPolicy(true);
    expect(enabled).toContain("script-src");
    expect(enabled).toContain("https://challenges.cloudflare.com");
    expect(enabled).toContain("frame-src https://challenges.cloudflare.com");
    expect(enabled).toContain("connect-src");
  });

  it("adds transport security only for production", () => {
    expect(
      headerValue(
        createSecurityHeaders({ production: true }),
        "Strict-Transport-Security",
      ),
    ).toBe("max-age=31536000");
  });
});
