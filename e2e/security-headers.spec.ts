import { expect, test } from "@playwright/test";

test("serves baseline security headers", async ({ request }) => {
  const response = await request.get("/en");
  expect(response.ok()).toBe(true);

  const headers = response.headers();
  expect(headers["x-content-type-options"]).toBe("nosniff");
  expect(headers["referrer-policy"]).toBe("strict-origin-when-cross-origin");
  expect(headers["x-frame-options"]).toBe("DENY");
  expect(headers["permissions-policy"]).toContain("camera=()");
  expect(headers["permissions-policy"]).toContain("clipboard-read=(self)");
  expect(headers["permissions-policy"]).toContain("clipboard-write=(self)");

  const policy =
    headers["content-security-policy"] ??
    headers["content-security-policy-report-only"];
  expect(policy).toBeDefined();
  expect(policy).toContain("default-src 'self'");
  expect(policy).toContain("object-src 'none'");
  expect(policy).toContain("frame-ancestors 'none'");
  expect(policy).toContain("worker-src 'self' blob:");
});
