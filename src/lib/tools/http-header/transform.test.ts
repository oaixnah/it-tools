import { describe, expect, it } from "vitest";

import { analyzeHttpHeaders } from "./transform";

describe("analyzeHttpHeaders", () => {
  it("parses Cookie and independent Set-Cookie fields and redacts reports", () => {
    const result = analyzeHttpHeaders({
      requestUrl: "https://api.example.com/path",
      headers: [
        "HTTP/1.1 200 OK",
        "Authorization: Bearer secret",
        "Cookie: sid=abc; theme=dark",
        "Set-Cookie: sid=abc; Path=/; Secure; HttpOnly; SameSite=Lax",
        "Set-Cookie: part=x; Path=/; Partitioned; Secure",
      ].join("\r\n"),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.cookies.map((cookie) => cookie.name)).toEqual([
      "sid",
      "theme",
      "sid",
      "part",
    ]);
    expect(result.value.report).not.toContain("Bearer secret");
    expect(result.value.report).not.toContain("sid=abc");
    expect(result.value.report).toContain("Authorization: [REDACTED]");
  });

  it("reports cookie security, date, domain, and duplicate attribute issues", () => {
    const result = analyzeHttpHeaders({
      requestUrl: "http://app.example.com/",
      headers: [
        "Set-Cookie: __Host-session=x; Domain=other.test; Path=/x; SameSite=None; Partitioned; Max-Age=no; Expires=bad",
        "Set-Cookie: id=x; Secure; Secure; Future=value",
      ].join("\n"),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.value.warnings.map((item) => item.code)).toEqual(
      expect.arrayContaining([
        "SAMESITE_NONE_WITHOUT_SECURE",
        "PARTITIONED_WITHOUT_SECURE",
        "HOST_PREFIX_REQUIREMENT",
        "INVALID_MAX_AGE",
        "INVALID_EXPIRES",
        "DOMAIN_MISMATCH",
        "DUPLICATE_COOKIE_ATTRIBUTE",
        "UNKNOWN_COOKIE_ATTRIBUTE",
        "SECURE_OVER_HTTP",
      ]),
    );
  });

  it("validates request URLs and malformed cookie pairs", () => {
    expect(
      analyzeHttpHeaders({ headers: "Cookie: broken", requestUrl: "ftp://x" }),
    ).toEqual({
      ok: false,
      error: expect.objectContaining({ path: "requestUrl" }),
    });
    const result = analyzeHttpHeaders({ headers: "Cookie: broken" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.warnings).toContainEqual(
        expect.objectContaining({ code: "INVALID_COOKIE_PAIR" }),
      );
    }
  });
});
