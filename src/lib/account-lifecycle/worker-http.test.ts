import { describe, expect, it } from "vitest";

import { hasAccountDeletionWorkerAuthorization } from "./worker-http";

describe("account deletion worker authorization", () => {
  it("requires an exact bearer secret", () => {
    const secret = "regional-worker-secret-value-123456";
    expect(
      hasAccountDeletionWorkerAuthorization(
        new Headers({ Authorization: `Bearer ${secret}` }),
        secret,
      ),
    ).toBe(true);
    expect(
      hasAccountDeletionWorkerAuthorization(
        new Headers({ Authorization: "Bearer wrong" }),
        secret,
      ),
    ).toBe(false);
    expect(hasAccountDeletionWorkerAuthorization(new Headers(), secret)).toBe(
      false,
    );
  });
});
