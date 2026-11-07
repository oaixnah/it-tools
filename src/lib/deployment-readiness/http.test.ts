import { describe, expect, it } from "vitest";

import { hasDeploymentReadinessAuthorization } from "./http";

describe("deployment readiness authorization", () => {
  it("accepts only the exact bearer secret", () => {
    const secret = "readiness-secret-value-that-is-at-least-32";
    const keyring = {
      current: secret,
      previous: "previous-readiness-secret-value-that-is-32",
    };
    expect(
      hasDeploymentReadinessAuthorization(
        new Headers({ Authorization: `Bearer ${secret}` }),
        keyring,
      ),
    ).toBe(true);
    expect(
      hasDeploymentReadinessAuthorization(
        new Headers({ Authorization: `Bearer ${keyring.previous}` }),
        keyring,
      ),
    ).toBe(true);
    expect(
      hasDeploymentReadinessAuthorization(
        new Headers({ Authorization: "Bearer wrong" }),
        keyring,
      ),
    ).toBe(false);
    expect(hasDeploymentReadinessAuthorization(new Headers(), keyring)).toBe(
      false,
    );
  });
});
